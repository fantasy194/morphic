import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from './index.mjs';
import { selectFamily, validComponent } from './rotation.mjs';
import { probeHistory, saveProbe } from './history.mjs';
import { ROOT, RsiError, now, readJson, requireCondition, stateDirectory } from './storage.mjs';
import { checkout, verificationStatus } from './verify.mjs';

const CACHE_MS = 15 * 60_000;
const RETRY_MS = 60_000;
const priority = { high: 0, medium: 1, low: 2 };

function parseArgs(args) {
  const flags = new Set();
  let dir;
  let component;
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    requireCondition(
      !flags.has(key) && ['--offline', '--refresh', '--probe', '--component', '--state-dir'].includes(key),
      'USAGE',
      'Use --offline or --refresh, optionally --probe, --component and --state-dir',
    );
    if (key === '--state-dir') {
      const name = args[++i];
      requireCondition(name && !name.startsWith('--'), 'USAGE', 'Missing --state-dir value');
      dir = stateDirectory(name);
    }
    if (key === '--component') {
      component = args[++i];
      requireCondition(validComponent(component), 'USAGE', 'Expected a catalog identifier');
    }
    flags.add(key);
  }
  requireCondition(!flags.has('--offline') || !flags.has('--refresh'), 'USAGE', 'Choose one discovery mode');
  return {
    dir: dir ?? stateDirectory(),
    offline: flags.has('--offline'),
    refresh: flags.has('--refresh'),
    component,
    probe: flags.has('--probe') || Boolean(component),
  };
}

async function githubSignals({ dir, offline, refresh }, transport) {
  const args = ['--state-dir', dir];
  let result = await run(['status', ...args]);
  const at = Date.now();
  const before = result.data;
  const attempt = before?.lastAttempt;
  const replay = before?.source?.kind === 'fixture';
  const rateLimited = Date.parse(attempt?.githubRetryAt) > at;
  const backingOff = attempt?.outcome === 'failed' && Date.parse(attempt.at) + RETRY_MS > at;
  const expired = before?.freshness !== 'fresh' || Date.parse(before.source.observedAt) + CACHE_MS <= at;
  let mode = replay ? 'fixture' : offline ? 'offline' : rateLimited ? 'cooldown' : 'cached';
  let failure = result.error;
  if (!offline && !replay && !failure && !rateLimited && (refresh || (expired && !backingOff))) {
    mode = 'refresh';
    result = await run(['discover', ...args], transport);
    if (result.status !== 'ok') {
      failure = result.error;
      result = await run(['status', ...args]);
    }
  }
  const data = result.data;
  const available =
    !failure &&
    !replay &&
    data?.freshness === 'fresh' &&
    data?.source?.kind === 'github' &&
    data.source.coverage.issuesComplete === true;
  const errorCode = failure?.code ?? data?.lastAttempt?.error?.code;
  const summary = {
    mode,
    available,
    freshness: data?.freshness ?? 'error',
    observedAt: data?.source?.observedAt,
    mainHead: data?.source?.mainHead,
    ciStatus: available ? data.ciStatus : 'unknown',
    snapshotId: data?.snapshotId,
    errorCode,
    retryAt: data?.lastAttempt?.githubRetryAt,
  };
  // Project only typed identifiers, never the title, body, labels, or
  // user-provided evidence. An agent can request a separate, untrusted view.
  const queue = available
    ? data.candidates
        .filter((item) => item.nextAction)
        .map((item) => ({
          source: 'github',
          id: item.id,
          priority: item.priority,
          revisionFingerprint: item.revisionFingerprint,
          nextAction: item.nextAction,
          ...(item.nextAction === 'request_human_review'
            ? {
                verificationId: data.records.findLast(
                  (record) =>
                    record.candidateId === item.id &&
                    record.revisionFingerprint === item.revisionFingerprint &&
                    record.stage === 'validation',
                )?.verificationId,
              }
            : {}),
          url:
            'https://github.com/fantasy194/morphic/' +
            (item.kind === 'ci' ? 'actions/runs/' + item.latest.id : 'issues/' + item.id.split(':')[1]),
        }))
    : [];
  return { summary, queue };
}

async function inspect() {
  const { inspectArchitecture } = await import('../architecture.mjs');
  return inspectArchitecture();
}

async function probeFamily(component) {
  const { probe } = await import('./probe.mjs');
  return probe({ component });
}

async function localSignals(options, services) {
  const queue = [];
  const summary = {};
  const add = (id, nextAction, level = 'medium') =>
    queue.push({ id: 'local:' + id, source: 'local', priority: level, nextAction });
  try {
    const revision = await (services.checkout || checkout)();
    summary.checkout = {
      head: revision.head,
      fingerprint: revision.fingerprint,
      changedFiles: revision.changedFiles,
      mixedIndex: Boolean(revision.mixedIndex),
    };
    summary.verification = await verificationStatus(options.dir, revision);
    switch (summary.verification.status) {
      case 'passed':
      case 'running':
        break;
      case 'failed':
      case 'error':
      case 'interrupted':
        add('verification', 'investigate_verification', 'high');
        break;
      default:
        add('verification', 'verify_checkout', 'low');
    }
  } catch {
    summary.verification = { status: 'unavailable' };
    add('checkout', 'inspect_checkout_and_verification', 'high');
  }
  try {
    summary.architecture = await (services.inspect || inspect)();
    if (summary.architecture.findings.length) add('architecture', 'review_architecture_findings', 'high');
  } catch {
    summary.architecture = { status: 'unavailable' };
    add('architecture', 'check_source_and_dev_dependencies');
  }
  const catalog = await readJson(path.join(ROOT, 'site', 'catalog.json'));
  const scheduled = selectFamily(
    catalog.filter((item) => !item.family).map((item) => item.component ?? item.name),
  );
  summary.rotation = { component: scheduled, route: '#/components/' + scheduled };
  if (options.probe) {
    const component = options.component ?? scheduled;
    const report = await (services.probe || probeFamily)(component);
    const file = await saveProbe(options.dir, report);
    summary.probe = {
      scope: 'built-site-only',
      component: report.component ?? component,
      route: report.selection?.route,
      report: file,
      status: report.status,
      build: report.build,
      checks: report.checks.length,
      failed: [
        ...new Set(report.checks.filter((check) => check.status !== 'pass').map((check) => check.code)),
      ],
      errorCode: report.error?.code,
    };
    if (report.status === 'error') {
      const stale = ['BUILD_STALE', 'BUILD_UNVERIFIED', 'BUILD_UNAVAILABLE'].includes(report.error?.code);
      add('probe', stale ? 'rebuild_site' : 'check_build_and_browser');
    }
  }
  try {
    summary.history = await probeHistory(options.dir);
    if (summary.history.invalid) add('history', 'inspect_probe_history', 'high');
    for (const component of new Set(summary.history.pending.map((finding) => finding.component))) {
      add('probe:' + component, 'reproduce_built_site_finding', 'high');
    }
  } catch {
    summary.history = { status: 'unavailable' };
    add('history', 'inspect_probe_history', 'high');
  }
  return { summary, queue };
}

export async function dot(args, services = {}) {
  const base = { schemaVersion: '1.0', command: 'dot', operationId: randomUUID() };
  try {
    const options = parseArgs(args);
    const [github, local] = await Promise.all([
      githubSignals(options, services.transport),
      localSignals(options, services),
    ]);
    for (const item of github.queue) {
      if (item.nextAction === 'request_human_review' && local.summary.checkout?.mixedIndex) {
        item.nextAction = 'review_staged_snapshot';
        continue;
      }
      if (
        item.nextAction === 'request_human_review' &&
        (local.summary.verification.status !== 'passed' ||
          local.summary.verification.verificationId !== item.verificationId)
      )
        item.nextAction = 'refresh_validation';
    }
    const queue = [...github.queue, ...local.queue].sort(
      (a, b) => priority[a.priority] - priority[b.priority] || a.id.localeCompare(b.id),
    );
    const degraded =
      !github.summary.available ||
      local.summary.architecture.status === 'unavailable' ||
      local.summary.verification.status === 'unavailable' ||
      local.summary.history.status === 'unavailable' ||
      local.summary.history.invalid > 0 ||
      local.summary.probe?.status === 'error';
    return {
      ...base,
      status: degraded ? 'degraded' : 'ok',
      generatedAt: now(),
      data: { github: github.summary, local: local.summary, queue, reviewRequired: true },
    };
  } catch (error) {
    return {
      ...base,
      status: 'error',
      generatedAt: now(),
      error: { code: error instanceof RsiError ? error.code : 'DISCOVERY_FAILED' },
    };
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = await dot(process.argv.slice(2));
  console.log(JSON.stringify(report));
  if (report.status === 'error') process.exitCode = 1;
  if (report.status === 'degraded') process.exitCode = 2;
}
