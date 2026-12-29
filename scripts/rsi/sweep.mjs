import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withProbeSession } from './probe.mjs';
import { saveProbe } from './history.mjs';
import { ProbeError, probeTargets } from './rotation.mjs';
import { ROOT, RsiError, atomicJson, now, readJson, requireCondition, stateDirectory } from './storage.mjs';

function options(argv) {
  let dir;
  let examples = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--examples' && !examples) examples = true;
    else if (argv[i] === '--state-dir' && !dir && argv[i + 1] && !argv[i + 1].startsWith('--'))
      dir = stateDirectory(argv[++i]);
    else
      throw new RsiError(
        'USAGE',
        'Use --examples to include variants and --state-dir for independent history.',
      );
  }
  return { dir: dir ?? stateDirectory(), examples };
}

export async function sweep(argv, services = {}) {
  const report = {
    schemaVersion: '1.0',
    command: 'sweep',
    operationId: randomUUID(),
    scope: 'built-site-only',
    startedAt: now(),
    status: 'error',
    checks: 0,
    failures: 0,
    results: [],
  };
  try {
    const { dir, examples } = options(argv);
    report.selection = examples ? 'examples' : 'families';
    const catalog = services.catalog ?? (await readJson(path.join(ROOT, 'site', 'catalog.json')));
    await (services.session ?? withProbeSession)(async ({ build, families, scan }) => {
      report.build = build;
      const plan = probeTargets(catalog, families).filter((item) => examples || !item.key);
      report.planned = plan.length;
      for (const entry of plan) {
        const result = await scan(entry);
        requireCondition(
          result.build?.sha256 === build.sha256 &&
            result.component === entry.component &&
            result.selection?.route === entry.family + (entry.key ? '/' + entry.key : '') &&
            result.checks?.length &&
            ['ok', 'issues'].includes(result.status),
          'PROBE_MISMATCH',
          'The result did not match the planned build and route.',
        );
        const failed = result.checks.filter((check) => check.status !== 'pass');
        requireCondition(
          (result.status === 'issues') === Boolean(failed.length),
          'PROBE_MISMATCH',
          'The probe status does not agree with its checks.',
        );
        const file = await saveProbe(dir, result);
        report.checks += result.checks.length;
        report.failures += failed.length;
        report.results.push({
          component: entry.component,
          route: result.selection.route,
          report: file,
          checks: result.checks.length,
          failed: [...new Set(failed.map((c) => c.code))],
        });
        services.progress?.(report.results.length, plan.length, entry.component, result.status);
      }
    });
    report.completedAt = now();
    report.status = report.failures ? 'issues' : 'ok';
    const file = 'sweeps/' + report.operationId + '.json';
    await mkdir(path.join(dir, 'sweeps'), { recursive: true });
    await atomicJson(path.join(dir, file), report);
    return { ...report, report: file };
  } catch (error) {
    const safe =
      error instanceof ProbeError || error instanceof RsiError
        ? error
        : new RsiError('SWEEP_FAILED', 'Inspect the build and local reports, then try again.');
    return { ...report, status: 'error', error: { code: safe.code, message: safe.message } };
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await sweep(process.argv.slice(2), {
    progress: (n, total, id, status) => {
      if (process.stderr.isTTY) process.stderr.write(n + '/' + total + ' ' + id + ' ' + status + '\n');
    },
  });
  process.stdout.write(JSON.stringify(result) + '\n');
  if (result.status !== 'ok') process.exitCode = 1;
}
