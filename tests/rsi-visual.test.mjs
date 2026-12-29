import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ROOT, hash, atomicJson } from '../scripts/rsi/storage.mjs';
import { dimensions, readBaseline, templateText, visual, visualArgs } from '../scripts/rsi/visual.mjs';

test('visual comparisons select known identifiers and local capture keys, never arbitrary paths', async () => {
  const digest = hash('capture');
  const { port, selection, baseline } = visualArgs([
    '--component',
    'InputGroup',
    '--baseline',
    digest,
    '--preview-port',
    '4184',
  ]);
  assert.deepEqual([port, selection, baseline], [4184, 'InputGroup', digest]);
  assert.equal(visualArgs(['--examples']).selection, '*');
  for (const args of [
    [],
    ['--component', '../private'],
    ['--examples', '--component', 'Button'],
    ['--component', 'Input', '--examples'],
    ['--examples', '--examples'],
    ['--component', 'Button', '--preview-port', '65536'],
    ['--examples', '--state-dir', '../other'],
    ['--examples', '--baseline', 'https://example.invalid'],
    ['--examples', '--baseline', '..'],
    ['--baseline', digest],
  ]) {
    const result = await visual(args);
    assert.equal(result.error.code, 'USAGE');
    assert.doesNotMatch(JSON.stringify(result), /private|example\.invalid/);
  }
});

test('visual reference must match its content ID, selection and both expected views', async (t) => {
  const local = path.join(ROOT, '.local');
  await fs.mkdir(local, { recursive: true });
  const folder = await fs.mkdtemp(path.join(local, 'rsi-visual-'));
  t.after(() => fs.rm(folder, { recursive: true, force: true }));
  const selection = 'Button';
  const view = { id: selection, controls: [], png: 'fixture' };
  const record = {
    schemaVersion: '1.0',
    command: 'visual',
    selection,
    build: { sha256: hash('site'), sourceSha256: hash('source') },
    examples: [{ id: selection, views: [view, view] }],
  };
  const install = async (value) => {
    const baseline = hash(JSON.stringify(value));
    const file = path.join(folder, baseline + '.json');
    await atomicJson(file, value);
    return { folder, selection, baseline, file };
  };
  const first = await install(record);
  assert.deepEqual(await readBaseline(first), record);
  await assert.rejects(readBaseline({ ...first, selection: '*' }), { code: 'SELECTION_MISMATCH' });
  await atomicJson(first.file, { ...record, selection: 'other' });
  await assert.rejects(readBaseline(first), { code: 'INVALID_CAPTURE' });
  await assert.rejects(readBaseline({ ...first, baseline: hash('missing') }), { code: 'INVALID_CAPTURE' });
  const partial = await install({ ...record, examples: [{ id: selection, views: [view] }] });
  await assert.rejects(readBaseline(partial), { code: 'INVALID_CAPTURE' });
});

test('a layout-only change and a replaced interactive element have separate measurements', () => {
  const control = { k: 'BUTTON', w: 70, h: 32, x: 30, y: 17.4 };
  const before = { h: 300, controls: [control] };
  const after = { h: 295.3, controls: [{ ...control, w: 78.6, y: 18 }] };
  assert.deepEqual(dimensions(before, after), { height: -4.7, equalControls: true, maxMove: 8.6 });
  assert.deepEqual(dimensions(before, { ...before, controls: [{ ...control, k: 'A' }] }), {
    height: 0,
    equalControls: false,
    maxMove: null,
  });
  assert.equal(dimensions({ h: 1, controls: [] }, { h: 1, controls: [] }).maxMove, 0);
});

test('visual reports embed text as inert JSON and use self-contained assets', async () => {
  const template = await fs.readFile(path.join(ROOT, 'scripts/rsi/visual.html'), 'utf8');
  const body = { label: '<script> & </script> $& <b>' };
  const html = templateText(template, Buffer.from('icon'), body);
  const data = html.match(/<script id="records"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  assert.deepEqual(JSON.parse(data), body);
  assert.ok(!html.includes(body.label));
  assert.match(html, /data:image\/svg\+xml;base64,/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href=/);
});
