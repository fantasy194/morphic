import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { atomicJson, dateValid, fingerprintValid, hash, readJson, requireCondition } from './storage.mjs';
import { validComponent } from './rotation.mjs';

// Immutable files allow concurrent discoveries to finish in either order.
// A follow-up is a new observation, never a rewrite of the failure.
export async function saveProbe(dir, report) {
  const file = 'probes/probe-' + hash(JSON.stringify(report)) + '.json';
  await mkdir(path.join(dir, 'probes'), { recursive: true });
  await atomicJson(path.join(dir, file), report);
  return file;
}

function scenarioKey(scenario) {
  if (scenario === null) return 'directory';
  requireCondition(
    ['zh', 'en'].includes(scenario?.locale) &&
      ['light', 'dark'].includes(scenario.theme) &&
      ['no-preference', 'reduce'].includes(scenario.motion) &&
      Number.isSafeInteger(scenario.width) &&
      scenario.width > 0,
    'INVALID_PROBE',
    'Invalid probe scenario',
  );
  return [scenario.locale, scenario.width, scenario.theme, scenario.motion].join('/');
}

function observation(report, file) {
  requireCondition(
    report?.schemaVersion === '1.0' &&
      report.command === 'probe' &&
      report.scope === 'built-site-only' &&
      dateValid(report.generatedAt) &&
      Date.parse(report.generatedAt) <= Date.now() + 300_000,
    'INVALID_PROBE',
    'Invalid probe metadata',
  );
  if (report.status === 'error') return null;
  requireCondition(
    validComponent(report.component) &&
      fingerprintValid(report.build?.sha256) &&
      Array.isArray(report.checks) &&
      report.checks.length > 0,
    'INVALID_PROBE',
    'Invalid probe result',
  );
  const checks = report.checks.map(({ code, status, scenario }) => {
    requireCondition(
      typeof code === 'string' && /^[A-Z][A-Z_]{1,63}$/.test(code) && ['pass', 'fail'].includes(status),
      'INVALID_PROBE',
      'Invalid probe check',
    );
    const view = scenarioKey(scenario);
    // A missing page or axe engine is recovered only by a real check
    // on that exact scenario. Unavailable measurements cannot clear a finding.
    const key =
      code === 'PAGE_UNAVAILABLE' ? 'TITLE_PRESENT' : code === 'AXE_UNAVAILABLE' ? 'AXE_SERIOUS' : code;
    return { code, key: report.component + ':' + key + ':' + view, view, status };
  });
  const failed = checks.some(({ status }) => status === 'fail');
  requireCondition(
    report.status === (failed ? 'issues' : 'ok'),
    'INVALID_PROBE',
    'Inconsistent probe status',
  );
  return {
    component: report.component,
    at: new Date(report.generatedAt).toISOString(),
    build: report.build.sha256,
    file,
    checks,
  };
}

export async function probeHistory(dir) {
  const folder = path.join(dir, 'probes');
  const files = await readdir(folder, { withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const observations = [];
  let invalid = 0;
  let errors = 0;
  for (const file of files) {
    const match = /^probe-([a-f0-9]{64}|[a-f0-9-]{36})\.json$/.exec(file.name);
    if (!match) continue;
    try {
      requireCondition(file.isFile(), 'INVALID_PROBE', 'Expected a regular report file');
      const report = await readJson(path.join(folder, file.name));
      // Earlier reports have a UUID filename. They remain readable.
      if (match[1].length === 64)
        requireCondition(hash(JSON.stringify(report)) === match[1], 'INVALID_PROBE', 'Edited report');
      const result = observation(report, 'probes/' + file.name);
      if (result) observations.push(result);
      else errors++;
    } catch {
      invalid++;
    }
  }
  const open = new Map();
  const recovered = new Set();
  const latest = new Map();
  let recurrences = 0;
  let resolutions = 0;
  observations.sort((a, b) => a.at.localeCompare(b.at));
  const last = observations.at(-1);
  for (const item of observations) {
    if (item.build === last.build) latest.set(item.component, item);
    for (const check of item.checks) {
      const prior = open.get(check.key);
      if (check.status === 'fail') {
        if (!prior && recovered.has(check.key)) recurrences++;
        open.set(check.key, {
          component: item.component,
          code: check.code,
          scenario: check.view,
          report: item.file,
          firstSeenAt: prior?.firstSeenAt ?? item.at,
          lastSeenAt: item.at,
          observations: (prior?.observations ?? 0) + 1,
          lastBuild: item.build,
          recurring: recovered.has(check.key),
        });
      } else if (prior && prior.lastSeenAt < item.at) {
        recovered.add(check.key);
        open.delete(check.key);
        resolutions++;
      }
    }
  }
  return {
    reports: observations.length,
    lastBuild: last && {
      sha256: last.build,
      observedAt: last.at,
      components: latest.size,
      checks: [...latest.values()].reduce((total, item) => total + item.checks.length, 0),
      failed: [...latest.values()].reduce(
        (total, item) => total + item.checks.filter((check) => check.status === 'fail').length,
        0,
      ),
    },
    errors,
    invalid,
    resolutions,
    recurrences,
    pending: [...open.values()].sort(
      (a, b) =>
        a.component.localeCompare(b.component) ||
        a.code.localeCompare(b.code) ||
        a.scenario.localeCompare(b.scenario),
    ),
  };
}
