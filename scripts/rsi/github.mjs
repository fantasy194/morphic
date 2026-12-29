import { randomUUID } from 'node:crypto';
import {
  RsiError,
  bounded,
  requireCondition,
  parseJson,
  now,
  hash,
  dateValid,
  shaValid,
  isObject,
  positiveInteger,
  MAX_RESPONSE_BYTES,
} from './storage.mjs';

export const VERSION = '1.1';
export const READABLE_VERSIONS = new Set(['1.0', VERSION]);
export const REPOSITORY = 'fantasy194/morphic';
const API = 'https://api.github.com/repos/fantasy194/morphic';
const MAX_PAGES = 5;
const CI_PATH = '.github/workflows/verify.yml';
function retryTime(headers, current = Date.now()) {
  const retry = headers.get('retry-after');
  if (retry) {
    const seconds = Number(retry);
    if (Number.isFinite(seconds) && seconds >= 0) return new Date(current + seconds * 1000).toISOString();
    const parsed = Date.parse(retry);
    if (Number.isFinite(parsed)) return new Date(Math.max(current, parsed)).toISOString();
  }
  const reset = Number(headers.get('x-ratelimit-reset'));
  if (headers.get('x-ratelimit-remaining') === '0' && Number.isFinite(reset) && reset > 0)
    return new Date(Math.max(current, reset * 1000)).toISOString();
  return new Date(current + 60_000).toISOString();
}
async function responseText(response) {
  const stated = Number(response.headers.get('content-length'));
  if (Number.isFinite(stated) && stated > MAX_RESPONSE_BYTES)
    throw new RsiError('TOO_LARGE', 'GitHub response exceeds the size limit');
  if (!response.body) return '';
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_RESPONSE_BYTES) throw new RsiError('TOO_LARGE', 'GitHub response exceeds the size limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}
async function getGithub(
  url,
  { fetcher = fetch, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = {},
) {
  for (let index = 0; index < 3; index++) {
    let response;
    try {
      response = await fetcher(url, {
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'morphic-rsi-readonly',
        },
        signal: AbortSignal.timeout(10_000),
        redirect: 'error',
      });
      const body = await responseText(response);
      if (response.ok) return { json: parseJson(body, 'GitHub response'), headers: response.headers };
      const limited =
        response.status === 429 ||
        (response.status === 403 &&
          (response.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(body)));
      if (limited)
        throw new RsiError('RATE_LIMITED', `GitHub rate limited the request (HTTP ${response.status})`, {
          retryAt: retryTime(response.headers),
        });
      if (response.status >= 500 && index < 2 && !response.headers.get('retry-after')) {
        await sleep(250 * 2 ** index);
        continue;
      }
      if (response.status >= 500 && response.headers.get('retry-after'))
        throw new RsiError('RETRY_LATER', `GitHub returned HTTP ${response.status}`, {
          retryAt: retryTime(response.headers),
        });
      throw new RsiError('GITHUB_HTTP', `GitHub returned HTTP ${response.status}`, {
        httpStatus: response.status,
      });
    } catch (error) {
      if (error instanceof RsiError) throw error;
      if (index < 2) {
        await sleep(250 * 2 ** index);
        continue;
      }
      throw new RsiError('NETWORK_ERROR', 'GitHub request failed or timed out after bounded retries');
    }
  }
  throw new RsiError('NETWORK_ERROR', 'GitHub request failed');
}
function hasNext(headers) {
  return /(?:^|,)\s*<[^>]+>\s*;\s*rel="next"/i.test(headers.get('link') || '');
}
export async function fetchGithub(options = {}) {
  const issues = [];
  let issuePages = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const response = await getGithub(
      `${API}/issues?state=all&sort=updated&direction=desc&per_page=100&page=${page}`,
      options,
    );
    requireCondition(
      Array.isArray(response.json),
      'INVALID_SOURCE',
      'GitHub issues response is not an array',
    );
    issues.push(...response.json);
    issuePages = page;
    if (!hasNext(response.headers)) break;
    if (page === MAX_PAGES)
      throw new RsiError(
        'INCOMPLETE',
        `Issue pagination exceeds ${MAX_PAGES} pages; no partial snapshot was saved`,
      );
  }
  // A bounded recent window, deliberately not represented as complete history.
  const response = await getGithub(`${API}/actions/runs?branch=main&per_page=100&page=1`, options);
  requireCondition(
    isObject(response.json) && Array.isArray(response.json.workflow_runs),
    'INVALID_SOURCE',
    'GitHub workflow runs response is invalid',
  );
  // Read HEAD after the run window: if it advanced during collection, an old run cannot be called current.
  const head = await getGithub(`${API}/commits/main`, options);
  const mainHead = typeof head.json?.sha === 'string' ? head.json.sha.toLowerCase() : '';
  requireCondition(shaValid(mainHead), 'INVALID_SOURCE', 'GitHub main HEAD response has no valid commit SHA');
  return {
    schemaVersion: VERSION,
    repository: REPOSITORY,
    observedAt: now(),
    mainHead,
    issues,
    workflowRuns: response.json.workflow_runs,
    coverage: {
      issuePages,
      issuesComplete: true,
      runPages: 1,
      runWindow: 'latest 100 main-branch runs',
      runHasMore: hasNext(response.headers),
    },
  };
}
function canonicalIssue(issue) {
  requireCondition(
    isObject(issue) &&
      positiveInteger(issue.number) &&
      ['open', 'closed'].includes(issue.state) &&
      dateValid(issue.updated_at),
    'INVALID_SOURCE',
    'An issue is missing required identity, state, or timestamp',
  );
  requireCondition(
    typeof issue.title === 'string' && (typeof issue.body === 'string' || issue.body === null),
    'INVALID_SOURCE',
    'An issue has invalid title or body',
  );
  const labels = Array.isArray(issue.labels)
    ? issue.labels
        .map((label) => (typeof label === 'string' ? label : label?.name))
        .filter((value) => typeof value === 'string')
        .map((value) => bounded(value, 100))
        .slice(0, 50)
    : [];
  const lower = labels.map((label) => label.toLowerCase());
  const priority = lower.some((x) => /^(p0|critical|security)$/.test(x))
    ? 'high'
    : lower.some((x) => /bug|accessibility|a11y|regression/.test(x))
      ? 'medium'
      : 'low';
  const revisionFingerprint = hash(
    JSON.stringify({
      number: issue.number,
      state: issue.state,
      title: issue.title,
      body: issue.body,
      labels: [...labels].sort(),
      updatedAt: issue.updated_at,
    }),
  );
  return {
    id: `issue:${issue.number}`,
    fingerprint: hash(`${REPOSITORY}|issue|${issue.number}`),
    revisionFingerprint,
    kind: 'issue',
    title: bounded(issue.title, 500),
    body: bounded(issue.body, 12000),
    labels,
    state: issue.state,
    priority,
    updatedAt: issue.updated_at,
    url: `https://github.com/${REPOSITORY}/issues/${issue.number}`,
  };
}
function canonicalRun(run) {
  requireCondition(
    isObject(run) &&
      positiveInteger(run.id) &&
      positiveInteger(run.workflow_id) &&
      dateValid(run.created_at) &&
      dateValid(run.updated_at) &&
      typeof run.status === 'string' &&
      typeof run.event === 'string' &&
      typeof run.head_branch === 'string',
    'INVALID_SOURCE',
    'A workflow run is missing required identity or status',
  );
  requireCondition(
    run.conclusion === null || typeof run.conclusion === 'string',
    'INVALID_SOURCE',
    'A workflow conclusion is invalid',
  );
  requireCondition(
    typeof run.head_sha === 'string' && shaValid(run.head_sha.toLowerCase()),
    'INVALID_SOURCE',
    'A workflow run has no valid commit SHA',
  );
  const attemptKnown = positiveInteger(run.run_attempt);
  const attempt = attemptKnown ? run.run_attempt : 1;
  const hasStart = run.run_started_at !== undefined && run.run_started_at !== null;
  const start = hasStart && dateValid(run.run_started_at) ? Date.parse(run.run_started_at) : NaN;
  const created = Date.parse(run.created_at);
  const updated = Date.parse(run.updated_at);
  // created_at belongs to the run, not a later attempt. A rerun without a
  // credible latest-attempt start can only be ordered by bounds, not guessed.
  const credibleStart =
    Number.isFinite(start) && start >= created && start <= updated && (attempt === 1 || start > created);
  return {
    id: run.id,
    workflowId: run.workflow_id,
    name: bounded(run.name, 200),
    path: bounded(run.path, 500),
    branch: run.head_branch,
    event: bounded(run.event, 60),
    status: bounded(run.status, 60),
    conclusion: run.conclusion,
    attempt,
    attemptStartedAt: credibleStart ? run.run_started_at : null,
    attemptTimeSource: credibleStart ? 'run_started_at' : created <= updated ? 'bounded' : 'unknown',
    headSha: run.head_sha.toLowerCase(),
    createdAt: run.created_at,
    updatedAt: run.updated_at,
    url: `https://github.com/${REPOSITORY}/actions/runs/${run.id}`,
  };
}
export const isFailure = (run) =>
  run.status === 'completed' &&
  ['failure', 'timed_out', 'action_required', 'startup_failure'].includes(run.conclusion);
export const isSuccess = (run) => run.status === 'completed' && run.conclusion === 'success';

function attemptRange(run) {
  if (dateValid(run.attemptStartedAt)) {
    const start = Date.parse(run.attemptStartedAt);
    return { earliest: start, latest: start };
  }
  // A run can wait in the queue, so even a first attempt does not necessarily
  // start at createdAt. With no start time, use only the proven time bounds.
  if (!dateValid(run.createdAt) || !dateValid(run.updatedAt)) return null;
  const earliest = Date.parse(run.createdAt);
  const latest = Date.parse(run.updatedAt);
  return earliest <= latest ? { earliest, latest } : null;
}

function latestAttempt(runs) {
  if (!runs.length) return { latest: null, certain: false };
  const known = runs
    .filter((run) => attemptRange(run) !== null)
    .sort((a, b) => attemptRange(b).earliest - attemptRange(a).earliest || b.id - a.id);
  const latest =
    known[0] ?? [...runs].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || b.id - a.id)[0];
  if (runs.length === 1) return { latest, certain: attemptRange(latest) !== null };
  if (!known.length) return { latest, certain: false };
  const target = attemptRange(latest).earliest;
  const certain = runs.every((run) => {
    if (run === latest) return true;
    const range = attemptRange(run);
    // Equal or overlapping bounds cannot establish which attempt is newer.
    return range !== null && range.latest < target;
  });
  return { latest, certain };
}

function precedingFailure(runs, previous, latest) {
  if (!isSuccess(latest)) return null;
  const observation = previous?.latest;
  const adjacentAttempt =
    observation &&
    isFailure(observation) &&
    observation.workflowId === latest.workflowId &&
    observation.id === latest.id &&
    observation.headSha === latest.headSha &&
    positiveInteger(observation.attempt) &&
    observation.attempt + 1 === latest.attempt
      ? observation
      : null;
  const range = attemptRange(latest);
  const start = range?.earliest ?? null;
  const otherRuns = runs.filter((run) => run.id !== latest.id && run.workflowId === latest.workflowId);
  // Consecutive attempts of one run establish their own ordering. With other
  // runs and no start time, however, the immediately preceding result is unknown.
  if (adjacentAttempt && !otherRuns.length) {
    const contradictsStart =
      dateValid(latest.attemptStartedAt) &&
      dateValid(adjacentAttempt.updatedAt) &&
      Date.parse(adjacentAttempt.updatedAt) > Date.parse(latest.attemptStartedAt);
    const contradictsUpdate =
      dateValid(adjacentAttempt.updatedAt) &&
      dateValid(latest.updatedAt) &&
      Date.parse(adjacentAttempt.updatedAt) > Date.parse(latest.updatedAt);
    return contradictsStart || contradictsUpdate ? null : adjacentAttempt;
  }
  if (start === null) return null;
  const overlapping = otherRuns.some((run) => {
    const other = attemptRange(run);
    if (run.status !== 'completed') return other === null || other.earliest <= start;
    return (other === null || other.earliest <= start) && Date.parse(run.updatedAt) >= start;
  });
  if (overlapping) return null;
  const completed = otherRuns.filter(
    (run) => run.status === 'completed' && Date.parse(run.updatedAt) < start,
  );
  if (
    observation &&
    isFailure(observation) &&
    observation.workflowId === latest.workflowId &&
    dateValid(observation.updatedAt) &&
    (observation.id !== latest.id || adjacentAttempt) &&
    Date.parse(observation.updatedAt) <= start &&
    !completed.some((run) => run.id === observation.id && run.attempt === observation.attempt)
  )
    completed.push(observation);
  completed.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || b.id - a.id);
  if (!completed.length) return null;
  // Equal completion timestamps do not prove which result was immediately prior.
  if (
    completed.length > 1 &&
    Date.parse(completed[0].updatedAt) === Date.parse(completed[1].updatedAt) &&
    isFailure(completed[0]) !== isFailure(completed[1])
  )
    return null;
  return isFailure(completed[0]) ? completed[0] : null;
}

function ciSignal(runs, previous, mainHead) {
  const valid = runs
    .map(canonicalRun)
    .filter(
      (run) =>
        run.branch === 'main' &&
        ['push', 'workflow_dispatch'].includes(run.event) &&
        run.path.split('@')[0] === CI_PATH,
    );
  const matches = valid.filter((run) => run.headSha === mainHead);
  const selected = latestAttempt(matches.length ? matches : valid);
  const latest = selected.latest;
  if (!latest) return null;
  const currentHeadMatch = matches.length > 0;
  const completed = latestAttempt(matches.filter((run) => run.status === 'completed'));
  const latestCompleted = completed.certain ? completed.latest : null;
  const priorFailure =
    currentHeadMatch && selected.certain ? precedingFailure(valid, previous, latest) : null;
  let state = 'unknown';
  if (currentHeadMatch && selected.certain && latest.status !== 'completed') state = 'pending';
  else if (currentHeadMatch && selected.certain && isFailure(latest)) state = 'failing';
  else if (currentHeadMatch && selected.certain && isSuccess(latest))
    state = priorFailure ? 'recovered' : 'passing';
  // Cancelled, neutral, skipped and stale are not successes.
  const revisionFingerprint = hash(
    JSON.stringify({
      mainHead,
      workflowId: latest.workflowId,
      runId: latest.id,
      attempt: latest.attempt,
      status: latest.status,
      conclusion: latest.conclusion,
      headSha: latest.headSha,
      attemptStartedAt: latest.attemptStartedAt,
      state,
      priorFailure: priorFailure && { id: priorFailure.id, attempt: priorFailure.attempt },
    }),
  );
  return {
    id: `ci:${latest.workflowId}`,
    fingerprint: hash(`${REPOSITORY}|ci|${latest.workflowId}`),
    revisionFingerprint,
    kind: 'ci',
    title: `Main workflow: ${latest.name || CI_PATH}`,
    priority: state === 'failing' ? 'high' : state === 'pending' ? 'medium' : 'low',
    state,
    currentHeadMatch,
    latest,
    latestCompleted,
    priorFailure: priorFailure || null,
    updatedAt: latest.updatedAt,
    url: latest.url,
  };
}
function sortCandidates(a, b) {
  const priority = { high: 0, medium: 1, low: 2 };
  return priority[a.priority] - priority[b.priority] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
export function reconcile(source, previous = null) {
  requireCondition(
    isObject(source) &&
      READABLE_VERSIONS.has(source.schemaVersion) &&
      source.repository === REPOSITORY &&
      dateValid(source.observedAt) &&
      Array.isArray(source.issues) &&
      Array.isArray(source.workflowRuns),
    'INVALID_SOURCE',
    'Source must contain a supported schemaVersion, repository, observedAt, issues and workflowRuns',
  );
  requireCondition(
    shaValid(source.mainHead),
    'INVALID_SOURCE',
    'Source must contain the observed main HEAD commit SHA',
  );
  requireCondition(
    source.coverage === undefined || isObject(source.coverage),
    'INVALID_SOURCE',
    'Source coverage must be an object',
  );
  const old = new Map((previous?.candidates || []).map((candidate) => [candidate.id, candidate]));
  const issues = source.issues.filter((issue) => !issue?.pull_request).map(canonicalIssue);
  requireCondition(
    new Set(issues.map((issue) => issue.id)).size === issues.length,
    'INVALID_SOURCE',
    'Source contains duplicate issue numbers',
  );
  const ci = ciSignal(
    source.workflowRuns,
    (previous?.candidates || []).find((candidate) => candidate.kind === 'ci'),
    source.mainHead,
  );
  const current = [...issues, ...(ci ? [ci] : [])].map((item) => ({
    ...item,
    firstSeenAt: old.get(item.id)?.firstSeenAt || source.observedAt,
    lastSeenAt: source.observedAt,
    present: true,
  }));
  const found = new Set(current.map((item) => item.id));
  // Missing is not proof of closure or resolution, especially for the bounded CI window.
  for (const candidate of previous?.candidates || [])
    if (!found.has(candidate.id)) current.push({ ...candidate, present: false });
  current.sort(sortCandidates);
  return {
    schemaVersion: VERSION,
    repository: REPOSITORY,
    snapshotId: randomUUID(),
    updatedAt: now(),
    source: {
      kind: source.kind || 'fixture',
      observedAt: source.observedAt,
      mainHead: source.mainHead,
      coverage: source.coverage || { issuesComplete: 'fixture', runWindow: 'fixture' },
    },
    candidates: current,
    records: previous?.records || [],
  };
}
