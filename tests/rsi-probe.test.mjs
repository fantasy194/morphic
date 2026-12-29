import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { parseProbeArgs, probe, selectFamily } from '../scripts/rsi/probe.mjs';
import { selectFamily as selectFamilyWithoutBrowser } from '../scripts/rsi/rotation.mjs';

const root = path.resolve(import.meta.dirname, '..');
const families = Array.from({ length: 49 }, (_, index) => `Family${String(index).padStart(2, '0')}`);

test('UTC rotation is stable within a day, independent of directory order, and covers every family', () => {
  assert.equal(selectFamily, selectFamilyWithoutBrowser);
  const morning = new Date('2026-12-29T00:00:00.000Z');
  const evening = new Date('2026-12-29T23:59:59.999Z');
  const expected = selectFamily(families, morning);
  assert.equal(selectFamily([...families].reverse(), evening), expected);
  assert.equal(selectFamily(families, '2026-12-29'), expected);
  const covered = new Set(
    Array.from({ length: 49 }, (_, index) =>
      selectFamily(families, new Date(morning.getTime() + index * 86_400_000)),
    ),
  );
  assert.equal(covered.size, 49);
  assert.equal(selectFamily(families, new Date(morning.getTime() + 49 * 86_400_000)), expected);
});

test('selection rejects ambiguous catalogs and invalid UTC dates', () => {
  for (const bad of [[], ['Button', 'Button'], ['Button', '../Input'], ['Button', '']]) {
    assert.throws(() => selectFamily(bad, '2026-12-29'), { code: 'INVALID_FAMILIES' });
  }
  for (const bad of ['2026-02-30', 'tomorrow', '2026-12-29T01:00:00Z', new Date(NaN), 0]) {
    assert.throws(() => selectFamily(families, bad), { code: 'INVALID_DATE' });
  }
  assert.ok(families.includes(selectFamily(families, '1969-12-31')));
});

test('CLI accepts only one constrained component identifier', () => {
  assert.deepEqual(parseProbeArgs([]), {});
  assert.deepEqual(parseProbeArgs(['--component', 'InputGroup']), { component: 'InputGroup' });
  for (const args of [
    ['--component'],
    ['--component', '../Button'],
    ['--component', 'https://example.com'],
    ['--component', 'Button', '--component', 'Input'],
    ['--port', '3000'],
    ['--component=Button'],
    ['Button'],
    ['--component', 'A'.repeat(65)],
  ])
    assert.throws(() => parseProbeArgs(args), { code: 'INVALID_ARGUMENT' });
});

test('invalid programmatic and CLI options fail before starting a browser without echoing input', async () => {
  const result = await probe({ component: '../private-input' });
  assert.equal(result.status, 'error');
  assert.equal(result.error.code, 'INVALID_ARGUMENT');
  assert.equal(result.component, null);
  assert.equal(result.build, null);
  assert.doesNotMatch(JSON.stringify(result), /private-input/);
  assert.equal((await probe({ port: 8080 })).error.code, 'INVALID_ARGUMENT');
  assert.equal((await probe(new Date())).error.code, 'INVALID_ARGUMENT');
  assert.equal((await probe({ component: 42 })).error.code, 'INVALID_ARGUMENT');

  const cli = spawnSync(
    process.execPath,
    [path.join(root, 'scripts/rsi/probe.mjs'), '--component', '../private-input'],
    { cwd: root, encoding: 'utf8', timeout: 15_000 },
  );
  assert.ifError(cli.error);
  assert.equal(cli.status, 1);
  const output = JSON.parse(cli.stdout);
  assert.equal(output.error.code, 'INVALID_ARGUMENT');
  assert.doesNotMatch(cli.stdout, /private-input/);
});
