import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { buildSite, verifiedSite } from '../scripts/site-build.mjs';
import { ROOT } from '../scripts/rsi/storage.mjs';

async function fixture(t) {
  const local = path.join(ROOT, '.local');
  await fs.mkdir(local, { recursive: true });
  const root = await fs.mkdtemp(path.join(local, 'rsi-build-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const set = async (file, value) => {
    const target = path.join(root, file);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, value);
  };
  await set('index.html', 'demo');
  await set('site/index.html', 'site');
  await set('src/control.tsx', 'control');
  await set('package-lock.json', '{}');
  const build = () =>
    buildSite(async () => {
      await set('site-dist/index.html', 'built');
      await set('site-dist/r/button.json', 'button');
      await set('site/public/r/button.json', 'generated');
      await set('site/generated/api.json', 'generated');
      return 0;
    }, root);
  return { root, set, build };
}

test('browser evidence requires matching inputs and the exact site snapshot', async (t) => {
  const { root, set, build } = await fixture(t);
  await assert.rejects(verifiedSite(root), { code: 'BUILD_UNVERIFIED' });
  assert.equal(await build(), 0);
  const site = await verifiedSite(root);
  assert.equal(site.fileCount, 2);
  assert.match(site.sourceSha256, /^[0-9a-f]{64}$/);
  assert.equal(site.files.get('/index.html').toString(), 'built');
  await set('site/generated/api.json', 'generated again');
  await set('site/public/r/button.json', 'regenerated');
  await set('.local/notes.txt', 'not a build input');
  await site.check(true);
  for (const [file, original] of [
    ['src/control.tsx', 'control'],
    ['site/index.html', 'site'],
    ['package-lock.json', '{}'],
  ]) {
    await set(file, 'changed');
    await assert.rejects(verifiedSite(root), { code: 'BUILD_STALE' });
    await assert.rejects(site.check(true), { code: 'BUILD_STALE' });
    await set(file, original);
  }
  await set('site-dist/r/button.json', 'different entry');
  await assert.rejects(verifiedSite(root), { code: 'BUILD_STALE' });
  assert.equal(site.files.get('/r/button.json').toString(), 'button');
  await build();
  await assert.rejects(site.check(), { code: 'BUILD_STALE' });
  assert.equal((await verifiedSite(root)).sha256, site.sha256);
  await set('site/extra.ts', 'new module');
  await assert.rejects(verifiedSite(root), { code: 'BUILD_STALE' });
});

test('changed sources and failed or custom builds invalidate the previous pass', async (t) => {
  const { root, set, build } = await fixture(t);
  await build();
  await assert.rejects(
    buildSite(async () => {
      await set('src/control.tsx', 'edit while building');
      return 0;
    }, root),
    { code: 'BUILD_STALE' },
  );
  await assert.rejects(verifiedSite(root), { code: 'BUILD_UNVERIFIED' });
  await build();
  assert.equal(await buildSite(() => 7, root), 7);
  await assert.rejects(verifiedSite(root), { code: 'BUILD_UNVERIFIED' });
  await build();
  assert.equal(await buildSite(() => 0, root, true), 0);
  await assert.rejects(verifiedSite(root), { code: 'BUILD_UNVERIFIED' });
  await build();
  await set('.local/site-build/latest.json', '{');
  await assert.rejects(verifiedSite(root), { code: 'BUILD_UNVERIFIED' });
  await build();
  assert.equal((await verifiedSite(root)).fileCount, 2);
});

test('a second build cannot replace a running receipt or bless an incomplete site', async (t) => {
  const { root, build } = await fixture(t);
  await build();
  const original = await verifiedSite(root);
  await buildSite(async () => {
    await assert.rejects(build(), { code: 'LOCKED' });
    await assert.rejects(original.check(), { code: 'BUILD_UNVERIFIED' });
    await assert.rejects(verifiedSite(root), { code: 'BUILD_UNVERIFIED' });
    return 0;
  }, root);
  assert.equal((await verifiedSite(root)).sha256, original.sha256);
  await fs.unlink(path.join(root, 'site-dist/index.html'));
  await assert.rejects(
    buildSite(() => 0, root),
    { code: 'BUILD_UNAVAILABLE' },
  );
  await assert.rejects(verifiedSite(root), { code: 'BUILD_UNVERIFIED' });
});
