import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ProbeError } from './rsi/rotation.mjs';
import { ROOT, atomicJson, now, readJson, withLock } from './rsi/storage.mjs';

const inputs = new Set([
  'src',
  'site',
  'scripts',
  'docs',
  'package.json',
  'package-lock.json',
  'vite.config.mjs',
  'tsconfig.json',
  'tsconfig.lib.json',
  'index.html',
  'LICENSE',
]);
const MAX_FILES = 5000;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_TREE_BYTES = 150 * 1024 * 1024;

// Only the site output can be served. Both fingerprints include relative paths
// and byte lengths, with stable ordering and no dependency on timestamps or Git.
async function snapshot(root, source = false) {
  const files = new Map();
  let total = 0;
  const tooLarge = () => {
    throw new ProbeError('BUILD_TOO_LARGE', 'The site exceeds the probe limits.');
  };
  async function visit(folder, prefix = '') {
    for (const entry of await fs.readdir(folder, { withFileTypes: true })) {
      const key = prefix + '/' + entry.name;
      if (
        source &&
        ((!prefix && !inputs.has(entry.name)) ||
          key === '/site/public' ||
          key === '/site/generated' ||
          entry.name.startsWith('.') ||
          entry.name === 'node_modules')
      )
        continue;
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) await visit(file, key);
      else if (entry.isFile()) {
        const { size } = await fs.stat(file);
        if (size > MAX_FILE_BYTES || files.size >= MAX_FILES || total + size > MAX_TREE_BYTES) tooLarge();
        const bytes = await fs.readFile(file);
        total += bytes.length;
        if (bytes.length > MAX_FILE_BYTES || total > MAX_TREE_BYTES) tooLarge();
        files.set(key, bytes);
      } else throw new ProbeError('BUILD_UNVERIFIED', 'Site inputs and outputs must be ordinary files.');
    }
  }
  try {
    const folder = source ? root : path.join(root, 'site-dist');
    if (!(await fs.lstat(folder)).isDirectory()) throw new Error();
    await visit(folder);
  } catch (error) {
    if (error instanceof ProbeError) throw error;
    throw new ProbeError('BUILD_UNAVAILABLE', 'The local site or its inputs could not be read.');
  }
  if (!files.has('/index.html')) throw new ProbeError('BUILD_UNAVAILABLE', 'Missing site entry point.');
  const hash = createHash('sha256');
  for (const [name, content] of [...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    hash.update(Buffer.byteLength(name) + ':' + name + ':' + content.length + ':');
    hash.update(content);
  }
  return { files, sha256: hash.digest('hex'), fileCount: files.size };
}

const folder = (root) => path.join(root, '.local', 'site-build');
const receipt = (root) => path.join(folder(root), 'latest.json');
const stale = () => new ProbeError('BUILD_STALE', 'Site inputs or outputs changed. Run npm run build again.');

// Record a local receipt only after all release artifacts and the site succeed.
// A killed process leaves "running", so a previous pass cannot be mistaken for it.
export async function buildSite(run, root = ROOT, custom = false) {
  return withLock(folder(root), async () => {
    const attempt = { schemaVersion: '1.0', operationId: randomUUID(), startedAt: now() };
    const record = (status, details = {}) => atomicJson(receipt(root), { ...attempt, status, ...details });
    await record('running');
    try {
      const before = (await snapshot(root, true)).sha256;
      const status = await run();
      if (status !== 0) {
        await record('failed');
        return status;
      }
      // An alternate mode or output directory might leave site-dist untouched.
      if (custom) {
        await record('custom');
        return 0;
      }
      const { sha256, fileCount } = await snapshot(root);
      if (before !== (await snapshot(root, true)).sha256) throw stale();
      await record('passed', { sourceSha256: before, sha256, fileCount, finishedAt: now() });
      return 0;
    } catch (error) {
      await record('failed');
      throw error;
    }
  });
}

async function readBuild(root) {
  const value = await readJson(receipt(root), true, 4096).catch(() => null);
  if (value?.schemaVersion !== '1.0' || value.status !== 'passed' || typeof value.operationId !== 'string')
    throw new ProbeError('BUILD_UNVERIFIED', 'No complete build receipt. Run npm run build first.');
  return value;
}

// Probes serve the verified bytes from memory. Detect a rebuild before each
// report is committed and check for concurrent edits before finishing a sweep.
export async function verifiedSite(root = ROOT) {
  const recorded = await readBuild(root);
  const site = await snapshot(root);
  if (site.sha256 !== recorded.sha256 || site.fileCount !== recorded.fileCount) throw stale();
  const check = async (source = false) => {
    if (source && (await snapshot(root, true)).sha256 !== recorded.sourceSha256) throw stale();
    const latest = await readBuild(root);
    if (
      latest.operationId !== recorded.operationId ||
      latest.sha256 !== recorded.sha256 ||
      latest.sourceSha256 !== recorded.sourceSha256
    )
      throw stale();
  };
  await check(true);
  return { ...site, sourceSha256: recorded.sourceSha256, check };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error('Use npm run build.');
  const args = process.argv.slice(2);
  process.exitCode = await buildSite(
    () =>
      spawnSync(process.execPath, [npm, 'run', 'build:artifacts', '--', ...args], {
        cwd: ROOT,
        stdio: 'inherit',
        windowsHide: true,
      }).status ?? 1,
    ROOT,
    args.length > 0,
  );
}
