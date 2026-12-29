import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { sweep } from '../scripts/rsi/sweep.mjs';
import { probeTargets } from '../scripts/rsi/rotation.mjs';
import { probeHistory } from '../scripts/rsi/history.mjs';
import { ROOT, hash, now, readJson } from '../scripts/rsi/storage.mjs';

const catalog = [
  { name: 'LiquidMenu', component: 'Menu' },
  { name: 'InputGroup', family: 'Input', exampleKey: 'group' },
  { name: 'Input' },
];
const families = ['Menu', 'Input'];
const build = { sha256: hash('single build') };
async function setup(t) {
  const local = path.join(ROOT, '.local');
  await mkdir(local, { recursive: true });
  const dir = await mkdtemp(path.join(local, 'rsi-sweep-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return { args: ['--state-dir', dir], dir };
}
function sample(entry, broken = false) {
  return {
    schemaVersion: '1.0',
    command: 'probe',
    scope: 'built-site-only',
    generatedAt: now(),
    component: entry.component,
    status: broken ? 'issues' : 'ok',
    build,
    selection: { route: entry.family + (entry.key ? '/' + entry.key : '') },
    checks: [{ code: 'TITLE_PRESENT', status: broken ? 'fail' : 'pass', scenario: null }],
  };
}
const services = (scan) => ({ catalog, session: async (run) => run({ build, families, scan }) });

test('the source catalog maps one public route per example and rejects ambiguous or out-of-date builds', async () => {
  assert.deepEqual(
    probeTargets(catalog, families).map((t) => [t.family, t.key, t.component, t.example]),
    [
      ['Input', undefined, 'Input', 'Input'],
      ['Input', 'group', 'InputGroup', 'InputGroup'],
      ['Menu', undefined, 'Menu', 'LiquidMenu'],
    ],
  );
  for (const [data, ids] of [
    [catalog, ['Input']],
    [catalog, ['Menu', 'Menu']],
    [[...catalog, { name: 'Extra', family: 'Input', exampleKey: 'group' }], families],
    [[...catalog, { name: 'Other', family: 'Missing', exampleKey: 'x' }], families],
    [[...catalog, { name: 'Bad', family: 'Input', exampleKey: '../' }], families],
    [[...catalog, catalog[1]], families],
  ]) {
    assert.throws(() => probeTargets(data, ids), { code: 'CATALOG_MISMATCH' });
  }
});

test('a single sweep persists each completed probe and a summary of the same build, including non-default examples', async (t) => {
  const { dir, args } = await setup(t);
  let sessions = 0;
  const service = {
    catalog,
    session: async (run) => {
      sessions++;
      return run({ build, families, scan: (entry) => sample(entry, entry.key === 'group') });
    },
  };
  const roots = await sweep(args, service);
  assert.equal(roots.status, 'ok');
  assert.equal(roots.planned, 2);
  const all = await sweep([...args, '--examples'], service);
  assert.equal(sessions, 2);
  assert.equal(all.status, 'issues');
  assert.equal(all.planned, 3);
  assert.equal(all.checks, 3);
  assert.equal(all.failures, 1);
  assert.deepEqual(
    all.results.map((r) => r.route),
    ['Input', 'Input/group', 'Menu'],
  );
  const stored = await readJson(path.join(dir, all.report));
  assert.equal(stored.operationId, all.operationId);
  for (const result of stored.results)
    assert.equal((await readJson(path.join(dir, result.report))).build.sha256, stored.build.sha256);
  const history = await probeHistory(dir);
  assert.equal(history.lastBuild.components, 3);
  assert.equal(history.pending[0].component, 'InputGroup');
});

test('a mismatched build, route or interrupted browser leaves evidence but cannot produce a completed sweep', async (t) => {
  const { dir, args } = await setup(t);
  for (const fault of [
    { build: { sha256: hash('different') } },
    { selection: { route: 'wrong' } },
    { status: 'issues' },
    null,
  ]) {
    const result = await sweep(
      args,
      services((entry) => {
        if (entry.component === 'Input') return sample(entry);
        if (!fault) throw Error('private');
        return { ...sample(entry), ...fault };
      }),
    );
    assert.equal(result.status, 'error');
    assert.equal(result.error.code, fault ? 'PROBE_MISMATCH' : 'SWEEP_FAILED');
    assert.doesNotMatch(JSON.stringify(result), /private/);
    assert.equal(result.report, undefined);
    assert.equal(result.results.length, 1);
  }
  assert.equal((await probeHistory(dir)).lastBuild.components, 1);
  for (const bad of [
    ['--state-dir'],
    ['--examples', '--examples'],
    ['--url', 'http://invalid.local'],
    ['--state-dir', 'src'],
  ]) {
    assert.equal((await sweep(bad, services(sample))).error.code, 'USAGE');
  }
});
