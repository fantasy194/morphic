import { createHash, randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const MAX_STATE_BYTES = 20 * 1024 * 1024;
const LOCK_STALE_MS = 15 * 60 * 1000;
class RsiError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.code = code;
    this.details = details;
  }
}
const now = () => new Date().toISOString();
const hash = (value) => createHash('sha256').update(value).digest('hex');
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const positiveInteger = (value) => Number.isSafeInteger(value) && value > 0;
const dateValid = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const shaValid = (value) => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const fingerprintValid = (value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
function bounded(value, max = 4000) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}
function requireCondition(condition, code, message) {
  if (!condition) throw new RsiError(code, message);
}
function parseJson(text, label) {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new RsiError('INVALID_JSON', `${label} is not valid JSON`);
  }
}
async function readJson(file, optional = false, max = MAX_RESPONSE_BYTES) {
  let text;
  try {
    text = await fs.readFile(file, 'utf8');
  } catch (error) {
    if (optional && error.code === 'ENOENT') return null;
    throw new RsiError('READ_FAILED', `Cannot read ${path.basename(file)}: ${error.code || 'unknown'}`);
  }
  requireCondition(
    Buffer.byteLength(text) <= max,
    'TOO_LARGE',
    `${path.basename(file)} exceeds the size limit`,
  );
  return parseJson(text, path.basename(file));
}
async function atomicJson(file, value) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  const content = `${JSON.stringify(value, null, 2)}\n`;
  requireCondition(
    Buffer.byteLength(content) <= MAX_STATE_BYTES,
    'STATE_TOO_LARGE',
    'Local state exceeds the 20 MiB limit; preserve and review it before continuing',
  );
  let handle;
  try {
    handle = await fs.open(temporary, 'wx', 0o600);
    await handle.writeFile(content, 'utf8');
    await handle.sync();
    await handle.close();
    handle = null;
    await fs.rename(temporary, file);
  } catch (error) {
    if (handle) await handle.close().catch(() => {});
    await fs.unlink(temporary).catch(() => {});
    throw new RsiError(
      'PERSIST_FAILED',
      `Cannot atomically write ${path.basename(file)}: ${error.code || 'unknown'}`,
    );
  }
}
function processExists(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code !== 'ESRCH';
  }
}
async function withLock(dir, action) {
  await fs.mkdir(dir, { recursive: true });
  const lock = path.join(dir, '.lock');
  const token = randomUUID();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await fs.mkdir(lock);
      try {
        await fs.writeFile(
          path.join(lock, 'owner.json'),
          JSON.stringify({ token, pid: process.pid, host: os.hostname(), createdAt: now() }),
          { flag: 'wx' },
        );
      } catch (error) {
        await fs.rm(lock, { recursive: true, force: true });
        throw error;
      }
      try {
        return await action();
      } finally {
        const owner = await readJson(path.join(lock, 'owner.json'), true).catch(() => null);
        if (owner?.token === token) await fs.rm(lock, { recursive: true, force: true });
      }
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      let stat, owner;
      try {
        stat = await fs.stat(lock);
        owner = await readJson(path.join(lock, 'owner.json'), true);
      } catch {
        throw new RsiError('LOCKED', 'Another RSI process owns the lock; retry later');
      }
      const old = Date.now() - stat.mtimeMs > LOCK_STALE_MS;
      if (
        !old ||
        !owner ||
        owner.host !== os.hostname() ||
        !positiveInteger(owner.pid) ||
        processExists(owner.pid)
      ) {
        throw new RsiError(
          'LOCKED',
          'RSI state is locked; retry later. Remove a stale lock only after verifying its owner is no longer running.',
        );
      }
      // Rename first: a newly acquired lock can never be removed by this recovery.
      const abandoned = path.join(dir, `.lock-abandoned-${token}`);
      try {
        await fs.rename(lock, abandoned);
        await fs.rm(abandoned, { recursive: true, force: true });
      } catch {
        throw new RsiError('LOCKED', 'Could not recover the abandoned RSI lock');
      }
    }
  }
  throw new RsiError('LOCKED', 'Could not acquire the RSI lock');
}

export function stateDirectory(directory, fixture = false) {
  const dir = path.resolve(directory || path.join(ROOT, '.local', 'rsi'));
  const relative = path.relative(path.join(ROOT, '.local'), dir);
  requireCondition(
    relative && !relative.startsWith('..') && !path.isAbsolute(relative) && /^rsi(?:[-/\\]|$)/.test(relative),
    'USAGE',
    '--state-dir must be a directory named rsi or rsi-* inside this repository’s .local directory',
  );
  requireCondition(
    !fixture || /^rsi-[^/\\]+$/i.test(relative),
    'USAGE',
    'Fixtures require a separate .local/rsi-* directory',
  );
  return dir;
}

export {
  ROOT,
  RsiError,
  bounded,
  requireCondition,
  parseJson,
  now,
  hash,
  dateValid,
  shaValid,
  isObject,
  fingerprintValid,
  positiveInteger,
  readJson,
  atomicJson,
  withLock,
  MAX_RESPONSE_BYTES,
  MAX_STATE_BYTES,
};
