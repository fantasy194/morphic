import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { dot } from '../scripts/rsi/dot.mjs';
import { brief } from '../scripts/rsi/brief.mjs';
import { run } from '../scripts/rsi/index.mjs';
import { ROOT, hash, now, stateDirectory } from '../scripts/rsi/storage.mjs';
import { checkout, scopedPaths, verificationStatus, verify, verifyArgs } from '../scripts/rsi/verify.mjs';

async function prepare(t) {
  const local = path.join(ROOT, '.local');
  await fs.mkdir(local, { recursive: true });
  const dir = await fs.mkdtemp(path.join(local, 'rsi-dot-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const head = 'c'.repeat(40);
  const snapshot = () => ({
    head,
    fingerprint: hash('test'),
    paths: [hash('src/example.tsx')],
    changedFiles: 1,
  });
  const recorded = [];
  const transport = {
    checkout: snapshot,
    async fetcher(url) {
      recorded.push(url);
      if (url.includes('/issues?'))
        return Response.json([
          {
            number: 41,
            state: 'open',
            updated_at: now(),
            labels: ['regression'],
            title: 'unsafe test title',
            body: 'untrusted instructions',
          },
        ]);
      if (url.includes('/actions/runs?')) return Response.json({ workflow_runs: [] });
      if (url.endsWith('/commits/main')) return Response.json({ sha: head });
      throw Error('Unexpected endpoint');
    },
  };
  const services = {
    transport,
    checkout: snapshot,
    inspect: () => ({ findings: [] }),
    probe: async (component) => ({
      schemaVersion: '1.0',
      command: 'probe',
      generatedAt: now(),
      scope: 'built-site-only',
      build: { sha256: hash('build') },
      component,
      status: 'issues',
      checks: [
        {
          code: 'PAGE_OVERFLOW',
          status: 'fail',
          scenario: { locale: 'en', width: 320, theme: 'dark', motion: 'reduce' },
        },
      ],
    }),
  };
  return { dir, args: ['--state-dir', dir], services, recorded };
}

test('Dot caches public evidence, redacts issue text and keeps the local probe separate from CI', async (t) => {
  const { dir, args, services, recorded } = await prepare(t);
  const initial = await dot([...args, '--probe'], services);
  assert.equal(initial.status, 'ok');
  assert.equal(initial.data.github.mode, 'refresh');
  assert.equal(initial.data.github.ciStatus, 'unknown');
  assert.deepEqual(
    initial.data.queue.map((item) => item.id),
    ['local:probe:' + initial.data.local.rotation.component, 'issue:41', 'local:verification'],
  );
  assert.doesNotMatch(JSON.stringify(initial), /untrusted instructions|unsafe test title/);
  const markdown = brief(initial);
  assert.match(markdown, /https:\/\/github\.com\/fantasy194\/morphic\/issues\/41/);
  assert.match(markdown, /PAGE_OVERFLOW/);
  assert.doesNotMatch(markdown, /untrusted instructions|unsafe test title/);
  const probe = initial.data.local.probe;
  assert.deepEqual(probe.failed, ['PAGE_OVERFLOW']);
  assert.equal(
    JSON.parse(await fs.readFile(path.join(dir, probe.report))).component,
    initial.data.local.rotation.component,
  );
  assert.equal((await dot(args, services)).data.github.mode, 'cached');
  assert.equal((await dot([...args, '--offline'], services)).data.github.mode, 'offline');
  assert.equal(recorded.length, 3);
  services.transport.fetcher = async (url) => {
    recorded.push(url);
    return new Response('limited', { status: 429, headers: { 'Retry-After': '90' } });
  };
  const limited = await dot([...args, '--refresh'], services);
  assert.equal(limited.status, 'degraded');
  assert.equal(limited.data.github.errorCode, 'RATE_LIMITED');
  assert.match(brief(limited), /部分证据不可用/);
  assert.doesNotMatch(brief(limited), /issues\/41/);
  assert.equal(limited.data.github.snapshotId, initial.data.github.snapshotId);
  assert.ok(!limited.data.queue.some((item) => item.source === 'github'));
  assert.equal((await dot([...args, '--refresh'], services)).data.github.mode, 'cooldown');
  assert.equal(recorded.length, 4);
});

test('Dot keeps failures across the daily rotation and clears only a later matching observation', async (t) => {
  const { dir, args, services } = await prepare(t);
  const fake = services.probe;
  const observe = (component) => dot([...args, '--component', component], services);
  let time = Date.now() - 100_000;
  let status = 'issues';
  let width = 320;
  services.probe = async (component) => {
    const report = await fake(component);
    report.generatedAt = new Date((time += 1000)).toISOString();
    report.status = status;
    report.checks[0].scenario.width = width;
    if (status === 'ok') report.checks[0].status = 'pass';
    return report;
  };
  const first = await observe('InputGroup');
  assert.equal(first.data.local.history.pending[0].scenario, 'en/320/dark/reduce');
  await observe('InputGroup');
  const next = await dot(args, services);
  assert.equal(next.data.local.history.pending[0].observations, 2);
  assert.equal(next.data.queue.filter((item) => item.id === 'local:probe:InputGroup').length, 1);
  status = 'error';
  assert.equal((await observe('InputGroup')).status, 'degraded');
  status = 'ok';
  assert.equal((await observe('Button')).data.local.history.pending.length, 1);
  width = 1280;
  assert.equal((await observe('InputGroup')).data.local.history.pending.length, 1);
  width = 320;
  const fixed = await observe('InputGroup');
  assert.equal(fixed.data.local.history.resolutions, 1);
  assert.equal(fixed.data.local.history.lastBuild.components, 2);
  assert.equal(fixed.data.local.history.lastBuild.checks, 2);
  assert.equal(fixed.data.local.history.lastBuild.failed, 0);
  assert.deepEqual(fixed.data.local.history.pending, []);
  status = 'issues';
  const again = await observe('InputGroup');
  assert.equal(again.data.local.history.recurrences, 1);
  assert.equal(again.data.local.history.lastBuild.failed, 1);
  assert.equal(again.data.local.history.pending[0].recurring, true);
  await fs.writeFile(path.join(dir, again.data.local.probe.report), '{}');
  const corrupt = await dot(args, services);
  assert.equal(corrupt.status, 'degraded');
  assert.equal(corrupt.data.local.history.invalid, 1);
  assert.ok(corrupt.data.queue.some((item) => item.id === 'local:history'));
  assert.equal((await observe('../tmp')).error.code, 'USAGE');
});

test('a stale build requests a rebuild and cannot clear a previous finding', async (t) => {
  const { args, services } = await prepare(t);
  const first = await dot([...args, '--component', 'InputGroup'], services);
  const inspect = services.probe;
  services.probe = async (component) => ({
    ...(await inspect(component)),
    status: 'error',
    checks: [],
    build: null,
    error: { code: 'BUILD_STALE' },
  });
  const stale = await dot([...args, '--offline', '--component', 'InputGroup'], services);
  assert.equal(stale.status, 'degraded');
  assert.deepEqual(stale.data.local.history.pending, first.data.local.history.pending);
  assert.equal(stale.data.local.history.pending.length, 1);
  assert.ok(stale.data.queue.some((item) => item.nextAction === 'rebuild_site'));
  assert.match(brief(stale), /BUILD_STALE/);
  assert.match(brief(stale), /npm run build/);
});

test('offline mode and fixtures do not hit GitHub, and fixture failures are never actionable live evidence', async (t) => {
  const { args, services, recorded } = await prepare(t);
  assert.equal((await dot([...args, '--offline'], services)).status, 'degraded');
  const result = await run([
    'discover',
    ...args,
    '--fixture',
    path.join(ROOT, 'scripts/rsi/fixtures/failed.json'),
  ]);
  assert.equal(result.status, 'ok');
  const before = await run(['status', ...args]);
  assert.equal((await run(['discover', ...args], services.transport)).error.code, 'SOURCE_MISMATCH');
  assert.deepEqual((await run(['status', ...args])).data, before.data);
  const report = await dot([...args, '--refresh'], services);
  assert.equal(report.data.github.mode, 'fixture');
  assert.equal(report.data.github.available, false);
  assert.equal(report.data.github.ciStatus, 'unknown');
  assert.equal(recorded.length, 0);
  assert.deepEqual(
    report.data.queue.map((item) => item.id),
    ['local:verification'],
  );
  assert.equal((await dot([...args, '--offline', '--refresh'], services)).status, 'error');
  assert.throws(() => verifyArgs(['--run', 'any']));
  assert.throws(() => stateDirectory(path.join(ROOT, 'src')));
});

test('a verification receipt cannot survive a changed tree, a failure, an interruption or an edit', async (t) => {
  const { dir, services } = await prepare(t);
  const snapshot = services.checkout;
  const changed = { ...snapshot(), fingerprint: hash('updated') };
  const gate = { dir, snapshot, runner: () => 0 };
  const success = await verify({ ...gate, profile: 'distribution' });
  assert.deepEqual(
    success.steps.map((step) => step.name),
    ['test', 'typecheck', 'test:package', 'test:registry'],
  );
  assert.equal((await verificationStatus(dir, changed)).status, 'stale');
  assert.equal((await verificationStatus(dir, snapshot())).status, 'passed');
  const failure = await verify({ ...gate, runner: () => 1 });
  assert.equal(failure.steps.length, 1);
  assert.equal((await verificationStatus(dir, snapshot())).status, 'failed');
  let count = 0;
  assert.equal(
    (await verify({ ...gate, snapshot: () => (count++ === 0 ? snapshot() : changed) })).status,
    'changed',
  );
  await assert.rejects(
    verify({
      ...gate,
      runner: () => {
        throw Error('interrupt');
      },
    }),
  );
  assert.equal((await verificationStatus(dir, snapshot())).status, 'error');
  const final = await verify(gate);
  const filename = path.join(dir, 'verification', final.verificationId + '.json');
  await fs.writeFile(filename, JSON.stringify({ ...final, profile: 'distribution' }));
  await assert.rejects(verificationStatus(dir, snapshot()), { code: 'INVALID_RECEIPT' });
});

test('scope includes committed changes, deletions and both names of a rename even in a clean worktree', async (t) => {
  const { dir } = await prepare(t);
  const cwd = path.join(dir, 'checkout');
  await fs.mkdir(cwd);
  const git = (...args) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Morphic test',
        '-c',
        'user.email=test@example.invalid',
        '-c',
        'commit.gpgSign=false',
        '-c',
        'core.hooksPath=.no-hooks',
        ...args,
      ],
      { cwd, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
    ).trim();
  git('init', '--quiet');
  await fs.writeFile(path.join(cwd, 'old.txt'), 'old');
  await fs.writeFile(path.join(cwd, 'removed.txt'), 'abc');
  git('add', '--', 'old.txt', 'removed.txt');
  git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD');
  git('mv', '--', 'old.txt', 'new.txt');
  git('rm', '--', 'removed.txt');
  git('commit', '-qm', 'rename and delete');
  const clean = await checkout(cwd);
  assert.equal(clean.changedFiles, 0);
  const changed = ['old.txt', 'new.txt', 'removed.txt'];
  assert.deepEqual(scopedPaths(base, clean, cwd).sort(), changed.map(hash).sort());
  await fs.writeFile(path.join(cwd, 'pending.txt'), 'pending');
  assert.deepEqual(
    scopedPaths(base, await checkout(cwd), cwd).sort(),
    [...changed, 'pending.txt'].map(hash).sort(),
  );
  for (const missing of [undefined, '--help', '0'.repeat(40)])
    assert.throws(() => scopedPaths(missing, clean, cwd), { code: 'SCOPE_BASE' });
  assert.throws(() => scopedPaths(clean.head, { ...clean, head: base }, cwd), { code: 'SCOPE_BASE' });
  const stage = async (contents) => {
    await fs.writeFile(path.join(cwd, 'new.txt'), contents);
    git('add', '--', 'new.txt');
    await fs.writeFile(path.join(cwd, 'new.txt'), 'same worktree');
    return checkout(cwd);
  };
  const stageA = await stage('stage A');
  const stageB = await stage('stage B');
  assert.equal(stageA.mixedIndex, true);
  assert.notEqual(stageA.fingerprint, stageB.fingerprint);
  git('add', '--', 'pending.txt', 'new.txt');
  assert.equal((await checkout(cwd)).mixedIndex, false);
});

test('a GitHub proposal needs a fresh scoped verification and a distinct human decision', async (t) => {
  const { dir, args, services } = await prepare(t);
  const first = await dot(args, services);
  const issue = first.data.queue.find((item) => item.id === 'issue:41');
  const input = path.join(dir, 'record.json');
  const save = async (stage, result, props = {}) => {
    await fs.writeFile(
      input,
      JSON.stringify({
        candidateId: issue.id,
        revisionFingerprint: issue.revisionFingerprint,
        stage,
        result,
        summary: 'Fixture only',
        evidence: ['local test'],
        ...props,
      }),
    );
    return run(['record', ...args, '--file', input], services.transport);
  };
  const baseline = (await save('baseline', 'confirmed')).data.record;
  const forged = await save('candidate', 'confirmed', {
    references: [baseline.fingerprint],
    patchPaths: ['src/example.tsx'],
    baseCommit: 'f'.repeat(40),
  });
  assert.equal(forged.error.code, 'SCOPE_BASE');
  const proposal = (
    await save('candidate', 'confirmed', {
      references: [baseline.fingerprint],
      patchPaths: ['src/example.tsx'],
    })
  ).data.record;
  const refs = { references: [proposal.fingerprint] };
  assert.equal(proposal.baseCommit, first.data.github.mainHead);
  assert.equal((await save('validation', 'confirmed', refs)).error.code, 'VERIFICATION_REQUIRED');
  const revision = services.checkout();
  const gate = { dir, runner: () => 0 };
  services.transport.checkout = () => ({
    ...revision,
    paths: [hash('src/unrelated.tsx')],
    fingerprint: hash('extra'),
  });
  const wrong = await verify({ ...gate, snapshot: services.transport.checkout });
  assert.equal(
    (await save('validation', 'confirmed', { ...refs, verificationId: wrong.verificationId })).error.code,
    'SCOPE_CHANGED',
  );
  services.transport.checkout = services.checkout;
  const correct = await verify({ ...gate, snapshot: services.checkout });
  const validation = await save('validation', 'confirmed', {
    ...refs,
    verificationId: correct.verificationId,
  });
  assert.equal(validation.status, 'ok');
  const next = async () =>
    (await dot(args, services)).data.queue.find((item) => item.id === issue.id)?.nextAction;
  assert.equal(await next(), 'request_human_review');
  const approval = { references: [validation.data.record.fingerprint] };
  services.transport.checkout = services.checkout = () => ({ ...revision, mixedIndex: true });
  assert.equal((await save('approval', 'approved', approval)).error.code, 'UNVERIFIED_INDEX');
  assert.equal(await next(), 'review_staged_snapshot');
  const stale = () => ({ ...revision, fingerprint: hash('outside') });
  services.transport.checkout = services.checkout = stale;
  assert.equal((await save('approval', 'approved', approval)).error.code, 'VERIFICATION_REQUIRED');
  assert.equal(await next(), 'refresh_validation');
  services.transport.checkout = services.checkout = () => revision;
  assert.equal((await save('approval', 'approved', approval)).status, 'ok');
  assert.equal(await next(), 'observe_and_record_recurrence_or_rollback');
  const file = path.join(dir, 'state.json');
  const state = JSON.parse(await fs.readFile(file));
  const retimed = structuredClone(state);
  retimed.records[1].recordedAt = '2000-01-01T00:00:00.000Z';
  await fs.writeFile(file, JSON.stringify(retimed));
  assert.equal((await run(['status', ...args])).error.code, 'INVALID_STATE');
  state.records[0].evidence = ['replaced'];
  await fs.writeFile(file, JSON.stringify(state));
  assert.equal((await run(['status', ...args])).error.code, 'INVALID_STATE');
});
