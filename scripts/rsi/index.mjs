import { createHash, randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '1.1';
const READABLE_VERSIONS = new Set(['1.0', VERSION]);
const REPOSITORY = 'fantasy194/morphic';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const API = 'https://api.github.com/repos/fantasy194/morphic';
const MAX_PAGES = 5;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const MAX_STATE_BYTES = 20 * 1024 * 1024;
const STALE_MS = 24 * 60 * 60 * 1000;
const LOCK_STALE_MS = 15 * 60 * 1000;
const CI_PATH = '.github/workflows/verify.yml';
const STAGES = new Set(['baseline', 'candidate', 'validation', 'approval', 'observation', 'recurrence', 'rollback']);
const RESULTS = new Set(['confirmed', 'failed', 'pending', 'observed', 'not_reproduced', 'approved', 'rejected']);
const STAGE_RESULTS = {
  baseline: ['confirmed', 'failed', 'pending', 'not_reproduced'],
  candidate: ['confirmed', 'failed', 'pending'],
  validation: ['confirmed', 'failed', 'pending', 'not_reproduced'],
  approval: ['approved', 'rejected', 'pending'],
  observation: ['observed', 'confirmed', 'failed', 'pending'],
  recurrence: ['confirmed', 'not_reproduced', 'observed', 'pending'],
  rollback: ['confirmed', 'failed', 'pending', 'observed'],
};

class RsiError extends Error {
  constructor(code, message, details = {}) { super(message); this.code = code; this.details = details; }
}
const now = () => new Date().toISOString();
const hash = value => createHash('sha256').update(value).digest('hex');
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const positiveInteger = value => Number.isSafeInteger(value) && value > 0;
const dateValid = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const shaValid = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const fingerprintValid = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
function bounded(value, max = 4000) { return typeof value === 'string' ? value.slice(0, max) : ''; }
function requireCondition(condition, code, message) { if (!condition) throw new RsiError(code, message); }
function parseJson(text, label) {
  try { return JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw new RsiError('INVALID_JSON', `${label} is not valid JSON`); }
}
async function readJson(file, optional = false, max = MAX_RESPONSE_BYTES) {
  let text;
  try { text = await fs.readFile(file, 'utf8'); }
  catch (error) {
    if (optional && error.code === 'ENOENT') return null;
    throw new RsiError('READ_FAILED', `Cannot read ${path.basename(file)}: ${error.code || 'unknown'}`);
  }
  requireCondition(Buffer.byteLength(text) <= max, 'TOO_LARGE', `${path.basename(file)} exceeds the size limit`);
  return parseJson(text, path.basename(file));
}
function validateState(state) {
  requireCondition(isObject(state) && READABLE_VERSIONS.has(state.schemaVersion) && state.repository === REPOSITORY &&
    typeof state.snapshotId === 'string' && dateValid(state.updatedAt) && isObject(state.source) &&
    Array.isArray(state.candidates) && Array.isArray(state.records), 'INVALID_STATE', 'Saved state has an invalid or unsupported schema');
  requireCondition(['github', 'fixture'].includes(state.source.kind) && dateValid(state.source.observedAt) && isObject(state.source.coverage), 'INVALID_STATE', 'Saved source metadata is invalid');
  requireCondition(state.source.mainHead === undefined || shaValid(state.source.mainHead), 'INVALID_STATE', 'Saved main HEAD is invalid');
  requireCondition(state.candidates.every(candidate => isObject(candidate) && ['issue', 'ci'].includes(candidate.kind) &&
    typeof candidate.id === 'string' && new RegExp(`^${candidate.kind}:[1-9]\\d*$`).test(candidate.id) &&
    fingerprintValid(candidate.fingerprint) && (candidate.revisionFingerprint === undefined || fingerprintValid(candidate.revisionFingerprint)) && ['high', 'medium', 'low'].includes(candidate.priority) &&
    typeof candidate.present === 'boolean' &&
    (candidate.kind === 'issue' ? ['open', 'closed'].includes(candidate.state) :
      isObject(candidate.latest) && ['passing', 'recovered', 'failing', 'pending', 'unknown'].includes(candidate.state) &&
      (!['passing', 'recovered'].includes(candidate.state) || isSuccess(candidate.latest)) &&
      (candidate.state !== 'recovered' || (isObject(candidate.priorFailure) && isFailure(candidate.priorFailure))) &&
      (candidate.state !== 'failing' || isFailure(candidate.latest)) &&
      (candidate.state !== 'pending' || candidate.latest.status !== 'completed'))), 'INVALID_STATE', 'Saved candidates are invalid');
  requireCondition(state.records.every(record => isObject(record) && typeof record.candidateId === 'string' &&
    STAGES.has(record.stage) && RESULTS.has(record.result) && /^[a-f0-9]{64}$/.test(record.fingerprint) && dateValid(record.recordedAt)),
    'INVALID_STATE', 'Saved records are invalid');
  return state;
}
function validateAttempt(attempt) {
  requireCondition(isObject(attempt) && READABLE_VERSIONS.has(attempt.schemaVersion) && dateValid(attempt.at) &&
    ['succeeded', 'failed'].includes(attempt.outcome), 'INVALID_STATE', 'Saved attempt has an invalid or unsupported schema');
  return attempt;
}
async function atomicJson(file, value) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  const content = `${JSON.stringify(value, null, 2)}\n`;
  requireCondition(Buffer.byteLength(content) <= MAX_STATE_BYTES, 'STATE_TOO_LARGE', 'Local state exceeds the 20 MiB limit; preserve and review it before continuing');
  let handle;
  try {
    handle = await fs.open(temporary, 'wx', 0o600);
    await handle.writeFile(content, 'utf8');
    await handle.sync();
    await handle.close(); handle = null;
    await fs.rename(temporary, file);
  } catch (error) {
    if (handle) await handle.close().catch(() => {});
    await fs.unlink(temporary).catch(() => {});
    throw new RsiError('PERSIST_FAILED', `Cannot atomically write ${path.basename(file)}: ${error.code || 'unknown'}`);
  }
}
async function readState(dir) {
  const state = await readJson(path.join(dir, 'state.json'), true, MAX_STATE_BYTES);
  return state === null ? null : validateState(state);
}
async function readAttempt(dir) {
  const attempt = await readJson(path.join(dir, 'attempt.json'), true);
  return attempt === null ? null : validateAttempt(attempt);
}
function processExists(pid) {
  try { process.kill(pid, 0); return true; }
  catch (error) { return error.code !== 'ESRCH'; }
}
async function withLock(dir, action) {
  await fs.mkdir(dir, { recursive: true });
  const lock = path.join(dir, '.lock');
  const token = randomUUID();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await fs.mkdir(lock);
      try { await fs.writeFile(path.join(lock, 'owner.json'), JSON.stringify({ token, pid: process.pid, host: os.hostname(), createdAt: now() }), { flag: 'wx' }); }
      catch (error) { await fs.rm(lock, { recursive: true, force: true }); throw error; }
      try { return await action(); }
      finally {
        const owner = await readJson(path.join(lock, 'owner.json'), true).catch(() => null);
        if (owner?.token === token) await fs.rm(lock, { recursive: true, force: true });
      }
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      let stat, owner;
      try { stat = await fs.stat(lock); owner = await readJson(path.join(lock, 'owner.json'), true); }
      catch { throw new RsiError('LOCKED', 'Another RSI process owns the lock; retry later'); }
      const old = Date.now() - stat.mtimeMs > LOCK_STALE_MS;
      if (!old || !owner || owner.host !== os.hostname() || !positiveInteger(owner.pid) || processExists(owner.pid)) {
        throw new RsiError('LOCKED', 'RSI state is locked; retry later. Remove a stale lock only after verifying its owner is no longer running.');
      }
      // Rename first: a newly acquired lock can never be removed by this recovery.
      const abandoned = path.join(dir, `.lock-abandoned-${token}`);
      try { await fs.rename(lock, abandoned); await fs.rm(abandoned, { recursive: true, force: true }); }
      catch { throw new RsiError('LOCKED', 'Could not recover the abandoned RSI lock'); }
    }
  }
  throw new RsiError('LOCKED', 'Could not acquire the RSI lock');
}

function retryTime(headers, current = Date.now()) {
  const retry = headers.get('retry-after');
  if (retry) {
    const seconds = Number(retry);
    if (Number.isFinite(seconds) && seconds >= 0) return new Date(current + seconds * 1000).toISOString();
    const parsed = Date.parse(retry);
    if (Number.isFinite(parsed)) return new Date(Math.max(current, parsed)).toISOString();
  }
  const reset = Number(headers.get('x-ratelimit-reset'));
  if (headers.get('x-ratelimit-remaining') === '0' && Number.isFinite(reset) && reset > 0) return new Date(Math.max(current, reset * 1000)).toISOString();
  return new Date(current + 60_000).toISOString();
}
async function responseText(response) {
  const stated = Number(response.headers.get('content-length'));
  if (Number.isFinite(stated) && stated > MAX_RESPONSE_BYTES) throw new RsiError('TOO_LARGE', 'GitHub response exceeds the size limit');
  if (!response.body) return '';
  const chunks = []; let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_RESPONSE_BYTES) throw new RsiError('TOO_LARGE', 'GitHub response exceeds the size limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}
async function getGithub(url, { fetcher = fetch, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  for (let index = 0; index < 3; index++) {
    let response;
    try {
      response = await fetcher(url, { headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'morphic-rsi-readonly' }, signal: AbortSignal.timeout(10_000), redirect: 'error' });
      const body = await responseText(response);
      if (response.ok) return { json: parseJson(body, 'GitHub response'), headers: response.headers };
      const limited = response.status === 429 || (response.status === 403 && (response.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(body)));
      if (limited) throw new RsiError('RATE_LIMITED', `GitHub rate limited the request (HTTP ${response.status})`, { retryAt: retryTime(response.headers) });
      if (response.status >= 500 && index < 2 && !response.headers.get('retry-after')) { await sleep(250 * 2 ** index); continue; }
      if (response.status >= 500 && response.headers.get('retry-after')) throw new RsiError('RETRY_LATER', `GitHub returned HTTP ${response.status}`, { retryAt: retryTime(response.headers) });
      throw new RsiError('GITHUB_HTTP', `GitHub returned HTTP ${response.status}`, { httpStatus: response.status });
    } catch (error) {
      if (error instanceof RsiError) throw error;
      if (index < 2) { await sleep(250 * 2 ** index); continue; }
      throw new RsiError('NETWORK_ERROR', 'GitHub request failed or timed out after bounded retries');
    }
  }
  throw new RsiError('NETWORK_ERROR', 'GitHub request failed');
}
function hasNext(headers) { return /(?:^|,)\s*<[^>]+>\s*;\s*rel="next"/i.test(headers.get('link') || ''); }
export async function fetchGithub(options = {}) {
  const issues = [];
  let issuePages = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const response = await getGithub(`${API}/issues?state=all&sort=updated&direction=desc&per_page=100&page=${page}`, options);
    requireCondition(Array.isArray(response.json), 'INVALID_SOURCE', 'GitHub issues response is not an array');
    issues.push(...response.json); issuePages = page;
    if (!hasNext(response.headers)) break;
    if (page === MAX_PAGES) throw new RsiError('INCOMPLETE', `Issue pagination exceeds ${MAX_PAGES} pages; no partial snapshot was saved`);
  }
  // A bounded recent window, deliberately not represented as complete history.
  const response = await getGithub(`${API}/actions/runs?branch=main&per_page=100&page=1`, options);
  requireCondition(isObject(response.json) && Array.isArray(response.json.workflow_runs), 'INVALID_SOURCE', 'GitHub workflow runs response is invalid');
  // Read HEAD after the run window: if it advanced during collection, an old run cannot be called current.
  const head = await getGithub(`${API}/commits/main`, options);
  const mainHead = typeof head.json?.sha === 'string' ? head.json.sha.toLowerCase() : '';
  requireCondition(shaValid(mainHead), 'INVALID_SOURCE', 'GitHub main HEAD response has no valid commit SHA');
  return { schemaVersion: VERSION, repository: REPOSITORY, observedAt: now(), mainHead, issues, workflowRuns: response.json.workflow_runs,
    coverage: { issuePages, issuesComplete: true, runPages: 1, runWindow: 'latest 100 main-branch runs', runHasMore: hasNext(response.headers) } };
}
function canonicalIssue(issue) {
  requireCondition(isObject(issue) && positiveInteger(issue.number) && ['open', 'closed'].includes(issue.state) && dateValid(issue.updated_at), 'INVALID_SOURCE', 'An issue is missing required identity, state, or timestamp');
  requireCondition(typeof issue.title === 'string' && (typeof issue.body === 'string' || issue.body === null), 'INVALID_SOURCE', 'An issue has invalid title or body');
  const labels = Array.isArray(issue.labels) ? issue.labels.map(label => typeof label === 'string' ? label : label?.name).filter(value => typeof value === 'string').map(value => bounded(value, 100)).slice(0, 50) : [];
  const lower = labels.map(label => label.toLowerCase());
  const priority = lower.some(x => /^(p0|critical|security)$/.test(x)) ? 'high' : lower.some(x => /bug|accessibility|a11y|regression/.test(x)) ? 'medium' : 'low';
  const revisionFingerprint = hash(JSON.stringify({ number: issue.number, state: issue.state, title: issue.title,
    body: issue.body, labels: [...labels].sort(), updatedAt: issue.updated_at }));
  return { id: `issue:${issue.number}`, fingerprint: hash(`${REPOSITORY}|issue|${issue.number}`), revisionFingerprint, kind: 'issue',
    title: bounded(issue.title, 500), body: bounded(issue.body, 12000), labels, state: issue.state, priority,
    updatedAt: issue.updated_at, url: `https://github.com/${REPOSITORY}/issues/${issue.number}` };
}
function canonicalRun(run) {
  requireCondition(isObject(run) && positiveInteger(run.id) && positiveInteger(run.workflow_id) && dateValid(run.created_at) && dateValid(run.updated_at) && typeof run.status === 'string' && typeof run.event === 'string' && typeof run.head_branch === 'string', 'INVALID_SOURCE', 'A workflow run is missing required identity or status');
  requireCondition(run.conclusion === null || typeof run.conclusion === 'string', 'INVALID_SOURCE', 'A workflow conclusion is invalid');
  requireCondition(typeof run.head_sha === 'string' && shaValid(run.head_sha.toLowerCase()), 'INVALID_SOURCE', 'A workflow run has no valid commit SHA');
  return { id: run.id, workflowId: run.workflow_id, name: bounded(run.name, 200), path: bounded(run.path, 500),
    branch: run.head_branch, event: bounded(run.event, 60), status: bounded(run.status, 60), conclusion: run.conclusion,
    attempt: positiveInteger(run.run_attempt) ? run.run_attempt : 1, headSha: run.head_sha.toLowerCase(),
    createdAt: run.created_at, updatedAt: run.updated_at, url: `https://github.com/${REPOSITORY}/actions/runs/${run.id}` };
}
const isFailure = run => run.status === 'completed' && ['failure', 'timed_out', 'action_required', 'startup_failure'].includes(run.conclusion);
const isSuccess = run => run.status === 'completed' && run.conclusion === 'success';
function ciSignal(runs, previous, mainHead) {
  const valid = runs.map(canonicalRun).filter(run => run.branch === 'main' && ['push', 'workflow_dispatch'].includes(run.event) && run.path.split('@')[0] === CI_PATH);
  valid.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id - a.id);
  const matching = valid.find(run => run.headSha === mainHead);
  const latest = matching || valid[0];
  if (!latest) return null;
  const currentHeadMatch = Boolean(matching);
  const latestCompleted = valid.find(run => run.headSha === mainHead && run.status === 'completed') || null;
  const precedesLatest = run => run.workflowId === latest.workflowId &&
    ((run.id === latest.id && run.attempt < latest.attempt) ||
      (run.id !== latest.id && Date.parse(run.createdAt) < Date.parse(latest.createdAt)));
  const previousCompleted = valid.find(run => run.status === 'completed' && precedesLatest(run));
  const previousObservation = previous?.latest && isFailure(previous.latest) && precedesLatest(previous.latest) ? previous.latest : null;
  const priorFailure = (previousObservation?.id === latest.id ? previousObservation : null) ||
    (previousCompleted && isFailure(previousCompleted) ? previousCompleted : null) ||
    (!previousCompleted ? previousObservation : null);
  let state = 'unknown';
  if (currentHeadMatch && latest.status !== 'completed') state = 'pending';
  else if (currentHeadMatch && isFailure(latest)) state = 'failing';
  else if (currentHeadMatch && isSuccess(latest)) state = priorFailure ? 'recovered' : 'passing';
  // Cancelled, neutral, skipped and stale are not successes.
  const revisionFingerprint = hash(JSON.stringify({ mainHead, workflowId: latest.workflowId, runId: latest.id,
    attempt: latest.attempt, status: latest.status, conclusion: latest.conclusion, headSha: latest.headSha }));
  return { id: `ci:${latest.workflowId}`, fingerprint: hash(`${REPOSITORY}|ci|${latest.workflowId}`), revisionFingerprint, kind: 'ci',
    title: `Main workflow: ${latest.name || CI_PATH}`, priority: state === 'failing' ? 'high' : state === 'pending' ? 'medium' : 'low',
    state, currentHeadMatch, latest, latestCompleted, priorFailure: priorFailure || null, updatedAt: latest.updatedAt, url: latest.url };
}
function sortCandidates(a, b) {
  const priority = { high: 0, medium: 1, low: 2 };
  return priority[a.priority] - priority[b.priority] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
export function reconcile(source, previous = null) {
  requireCondition(isObject(source) && READABLE_VERSIONS.has(source.schemaVersion) && source.repository === REPOSITORY && dateValid(source.observedAt) && Array.isArray(source.issues) && Array.isArray(source.workflowRuns), 'INVALID_SOURCE', 'Source must contain a supported schemaVersion, repository, observedAt, issues and workflowRuns');
  requireCondition(shaValid(source.mainHead), 'INVALID_SOURCE', 'Source must contain the observed main HEAD commit SHA');
  requireCondition(source.coverage === undefined || isObject(source.coverage), 'INVALID_SOURCE', 'Source coverage must be an object');
  const old = new Map((previous?.candidates || []).map(candidate => [candidate.id, candidate]));
  const issues = source.issues.filter(issue => !issue?.pull_request).map(canonicalIssue);
  requireCondition(new Set(issues.map(issue => issue.id)).size === issues.length, 'INVALID_SOURCE', 'Source contains duplicate issue numbers');
  const ci = ciSignal(source.workflowRuns, (previous?.candidates || []).find(candidate => candidate.kind === 'ci'), source.mainHead);
  const current = [...issues, ...(ci ? [ci] : [])].map(item => ({ ...item, firstSeenAt: old.get(item.id)?.firstSeenAt || source.observedAt, lastSeenAt: source.observedAt, present: true }));
  const found = new Set(current.map(item => item.id));
  // Missing is not proof of closure or resolution, especially for the bounded CI window.
  for (const candidate of previous?.candidates || []) if (!found.has(candidate.id)) current.push({ ...candidate, present: false });
  current.sort(sortCandidates);
  return { schemaVersion: VERSION, repository: REPOSITORY, snapshotId: randomUUID(), updatedAt: now(),
    source: { kind: source.kind || 'fixture', observedAt: source.observedAt, mainHead: source.mainHead, coverage: source.coverage || { issuesComplete: 'fixture', runWindow: 'fixture' } },
    candidates: current, records: previous?.records || [] };
}
function currentRecords(candidate, records) {
  return records.filter(record => record.candidateId === candidate.id && record.revisionFingerprint === candidate.revisionFingerprint && fingerprintValid(record.revisionFingerprint));
}
function nextAction(candidate, records, freshness, ciStatus) {
  if (freshness !== 'fresh' || !candidate.present || !fingerprintValid(candidate.revisionFingerprint) ||
      (candidate.kind === 'issue' && candidate.state !== 'open') ||
      (candidate.kind === 'ci' && ciStatus !== 'failing')) return null;
  const current = currentRecords(candidate, records);
  const latest = stage => current.filter(record => record.stage === stage).at(-1);
  const baseline = latest('baseline');
  const reset = current.findLastIndex(record => ['recurrence', 'rollback'].includes(record.stage) && ['confirmed', 'observed'].includes(record.result));
  if (reset >= 0 && (!baseline || current.indexOf(baseline) < reset)) return 'reproduce_and_record_baseline';
  if (!baseline) return 'reproduce_and_record_baseline';
  if (baseline.result !== 'confirmed') return 'investigate_baseline';
  const patch = latest('candidate');
  if (!patch || patch.result !== 'confirmed' || !patch.references?.includes(baseline.fingerprint)) return 'prepare_scoped_candidate';
  const validation = latest('validation');
  if (!validation || validation.result !== 'confirmed' || !validation.references?.includes(patch.fingerprint)) return 'record_validation';
  const approval = latest('approval');
  if (approval?.result === 'rejected' && approval.references?.includes(validation.fingerprint)) return 'review_rejected_candidate';
  if (!approval || approval.result !== 'approved' || !approval.references?.includes(validation.fingerprint)) return 'request_human_review';
  return 'observe_and_record_recurrence_or_rollback';
}
function view(state, attempt) {
  if (!state) return { freshness: 'never', ciStatus: 'unknown', lastAttempt: attempt, candidates: [], records: [] };
  let freshness = 'fresh';
  if (!attempt || attempt.outcome !== 'succeeded' || attempt.snapshotId !== state.snapshotId) freshness = 'error';
  else if (Date.now() - Date.parse(state.source.observedAt) > STALE_MS || Date.parse(state.source.observedAt) > Date.now() + 5 * 60_000) freshness = 'stale';
  const ci = state.candidates.find(candidate => candidate.kind === 'ci' && candidate.present);
  const ciCurrent = ci && shaValid(state.source.mainHead) && ci.currentHeadMatch === true && ci.latest.headSha === state.source.mainHead;
  const ciStatus = freshness === 'fresh' && ciCurrent ? ci.state : 'unknown';
  return { snapshotId: state.snapshotId, updatedAt: state.updatedAt, source: state.source, freshness,
    ciStatus, lastAttempt: attempt,
    candidates: state.candidates.map(candidate => ({ ...candidate,
      nextAction: nextAction(candidate, state.records, freshness, ciStatus),
      currentRevisionRecordCount: currentRecords(candidate, state.records).length,
      historyRecordCount: state.records.filter(record => record.candidateId === candidate.id).length })), records: state.records };
}
function parseRecord(input, state) {
  requireCondition(isObject(input) && typeof input.candidateId === 'string' && STAGES.has(input.stage) && RESULTS.has(input.result), 'INVALID_RECORD', 'Record requires candidateId, a supported stage and result');
  requireCondition(STAGE_RESULTS[input.stage].includes(input.result), 'INVALID_RECORD', 'Result is not valid for this stage');
  const candidate = state?.candidates.find(item => item.id === input.candidateId);
  requireCondition(candidate, 'UNKNOWN_CANDIDATE', 'Record candidateId must exist in the last saved snapshot');
  requireCondition(fingerprintValid(candidate.revisionFingerprint) && input.revisionFingerprint === candidate.revisionFingerprint, 'STALE_REVISION', 'Use the current candidate revisionFingerprint from status; refresh legacy snapshots first');
  requireCondition(typeof input.summary === 'string' && input.summary.trim().length > 0 && input.summary.length <= 4000, 'INVALID_RECORD', 'Record summary must contain 1–4000 characters');
  requireCondition(Array.isArray(input.evidence) && input.evidence.length > 0 && input.evidence.length <= 20 && input.evidence.every(item => typeof item === 'string' && item.trim() && item.length <= 2000), 'INVALID_RECORD', 'Record evidence must contain 1–20 nonempty text references');
  const patchPaths = input.patchPaths === undefined ? [] : input.patchPaths;
  requireCondition(Array.isArray(patchPaths) && patchPaths.length <= 50 && patchPaths.every(item => typeof item === 'string' && item.length > 0 && item.length <= 500 && !path.posix.isAbsolute(item.replaceAll('\\', '/')) && !/^[a-z]:/i.test(item) && !item.replaceAll('\\', '/').split('/').some(part => part === '..' || part === '')), 'INVALID_RECORD', 'patchPaths must be repository-relative text paths');
  requireCondition(input.stage !== 'candidate' || patchPaths.length > 0, 'INVALID_RECORD', 'A candidate record requires at least one patch path');
  const references = input.references === undefined ? [] : input.references;
  requireCondition(Array.isArray(references) && references.length <= 20 && references.every(fingerprintValid) && new Set(references).size === references.length, 'INVALID_RECORD', 'references must be unique record fingerprints');
  const linked = references.map(reference => state.records.find(record => record.fingerprint === reference));
  requireCondition(linked.every(record => record && record.candidateId === candidate.id), 'INVALID_REFERENCE', 'Each reference must identify a previous record for this candidate');
  const normalized = { candidateId: input.candidateId, revisionFingerprint: input.revisionFingerprint, stage: input.stage, result: input.result,
    summary: input.summary.trim(), evidence: input.evidence, patchPaths, references };
  const record = { ...normalized, fingerprint: hash(JSON.stringify(normalized)) };
  if (state.records.some(entry => entry.fingerprint === record.fingerprint)) return record;
  const current = currentRecords(candidate, state.records);
  const latest = stage => current.filter(entry => entry.stage === stage).at(-1);
  const baseline = latest('baseline');
  const patch = latest('candidate');
  const validation = latest('validation');
  const reset = current.findLastIndex(entry => ['recurrence', 'rollback'].includes(entry.stage) && ['confirmed', 'observed'].includes(entry.result));
  const validBaseline = baseline && baseline.result === 'confirmed' && current.indexOf(baseline) > reset;
  const validPatch = validBaseline && patch?.result === 'confirmed' && patch.references?.includes(baseline.fingerprint);
  const validValidation = validPatch && validation?.references?.includes(patch.fingerprint);
  if (input.stage === 'candidate') requireCondition(validBaseline && references.includes(baseline.fingerprint), 'INVALID_CHAIN', 'Candidate must reference the current confirmed baseline');
  if (input.stage === 'validation') requireCondition(validPatch && references.includes(patch.fingerprint), 'INVALID_CHAIN', 'Validation must reference the current candidate');
  if (input.stage === 'approval') requireCondition(validValidation && references.includes(validation.fingerprint) && (input.result !== 'approved' || validation.result === 'confirmed'), 'INVALID_CHAIN', 'Approval must reference the current validation; approval requires confirmed validation');
  if (input.stage === 'rollback') requireCondition(linked.some(entry => ['candidate', 'approval', 'observation', 'rollback'].includes(entry.stage)), 'INVALID_CHAIN', 'Rollback must reference relevant existing evidence');
  return record;
}
function parseArgs(argv) {
  const [command, ...args] = argv;
  requireCondition(['discover', 'status', 'record'].includes(command), 'USAGE', 'Usage: discover [--fixture file --state-dir dir] | status [--state-dir dir] | record --file file [--state-dir dir]');
  const values = {};
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    requireCondition(['--state-dir', '--fixture', '--file'].includes(key) && args[index + 1] && !args[index + 1].startsWith('--') && values[key] === undefined, 'USAGE', `Invalid or duplicate option: ${key}`);
    values[key] = args[index + 1];
  }
  requireCondition(!values['--fixture'] || (command === 'discover' && values['--state-dir']), 'USAGE', '--fixture requires discover and an explicit isolated --state-dir');
  requireCondition(!values['--file'] || command === 'record', 'USAGE', '--file is only valid for record');
  requireCondition(command !== 'record' || values['--file'], 'USAGE', 'record requires --file');
  const dir = path.resolve(values['--state-dir'] || path.join(ROOT, '.local', 'rsi'));
  const relative = path.relative(path.join(ROOT, '.local'), dir);
  requireCondition(relative && !relative.startsWith('..') && !path.isAbsolute(relative) && /^rsi(?:[-/\\]|$)/.test(relative), 'USAGE', '--state-dir must be a directory named rsi or rsi-* inside this repository’s .local directory');
  requireCondition(!values['--fixture'] || relative !== 'rsi', 'USAGE', 'Fixtures require a separate .local/rsi-* directory');
  return { command, values, dir };
}
export async function run(argv, transport = {}) {
  let parsed;
  try { parsed = parseArgs(argv); }
  catch (error) { return output(argv[0] || 'unknown', error); }
  const { command, values, dir } = parsed;
  try {
    if (command === 'status') return success(command, view(await readState(dir), await readAttempt(dir)));
    return await withLock(dir, async () => {
      const state = await readState(dir);
      if (command === 'record') {
        const input = await readJson(path.resolve(values['--file']), false, 256 * 1024);
        const record = parseRecord(input, state);
        const existing = state.records.find(entry => entry.fingerprint === record.fingerprint);
        if (!existing) { state.records.push({ ...record, recordedAt: now() }); await atomicJson(path.join(dir, 'state.json'), state); }
        return success(command, { duplicate: Boolean(existing), record: existing || state.records.at(-1), snapshotId: state.snapshotId });
      }
      const previousAttempt = await readAttempt(dir);
      try {
        if (!values['--fixture'] && previousAttempt?.githubRetryAt && Date.parse(previousAttempt.githubRetryAt) > Date.now()) throw new RsiError('COOLDOWN', 'GitHub cooldown has not elapsed', { retryAt: previousAttempt.githubRetryAt });
        const source = values['--fixture'] ? await readJson(path.resolve(values['--fixture'])) : await fetchGithub(transport);
        requireCondition(isObject(source), 'INVALID_SOURCE', 'Source must be an object');
        source.kind = values['--fixture'] ? 'fixture' : 'github';
        const next = validateState(reconcile(source, state));
        const attempt = { schemaVersion: VERSION, at: now(), outcome: 'succeeded', snapshotId: next.snapshotId,
          ...(values['--fixture'] && previousAttempt?.githubRetryAt ? { githubRetryAt: previousAttempt.githubRetryAt } : {}) };
        await atomicJson(path.join(dir, 'attempt.json'), attempt);
        // Publish the snapshot last. Until both files match, readers report unknown.
        await atomicJson(path.join(dir, 'state.json'), next);
        return success(command, view(next, attempt));
      } catch (error) {
        const safe = normalizeError(error);
        const retryAt = (!values['--fixture'] && safe.details?.retryAt) || previousAttempt?.githubRetryAt;
        const attempt = { schemaVersion: VERSION, at: now(), outcome: 'failed', error: safe, ...(retryAt ? { githubRetryAt: retryAt } : {}) };
        try { await atomicJson(path.join(dir, 'attempt.json'), attempt); }
        catch (persist) { return output(command, new RsiError('PERSIST_FAILED', 'Discovery failed and its failure marker could not be saved', { cause: safe.code, persistence: normalizeError(persist).code })); }
        return output(command, error, { lastGoodSnapshotId: state?.snapshotId || null, lastGoodPreserved: Boolean(state) });
      }
    });
  } catch (error) { return output(command, error); }
}
function normalizeError(error) {
  return error instanceof RsiError ? { code: error.code, message: error.message, ...(Object.keys(error.details).length ? { details: error.details } : {}) } : { code: 'INTERNAL_ERROR', message: 'RSI operation failed; inspect local state and retry' };
}
function output(command, error, data) { return { schemaVersion: VERSION, operationId: randomUUID(), command, status: 'error', generatedAt: now(), error: normalizeError(error), ...(data ? { data } : {}) }; }
function success(command, data) { return { schemaVersion: VERSION, operationId: randomUUID(), command, status: 'ok', generatedAt: now(), data }; }
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await run(process.argv.slice(2));
  process.stdout.write(`${JSON.stringify(result)}\n`);
  if (result.status === 'error') process.exitCode = 1;
}
