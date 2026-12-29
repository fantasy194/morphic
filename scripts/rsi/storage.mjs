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
  return atomicText(file, JSON.stringify(value, null, 2) + '\n');
}
export async function atomicText(file, content) {
  const temporary = `${file}.${randomUUID()}.tmp`;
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
async function recoverLock(dir, lock, owner) {
  // Hold a separate, exclusive recovery claim *before* inspecting the old
  // owner. A competing reaper must not act on an owner it saw before a new
  // writer acquired .lock. Crashed recovery claims require manual inspection.
  const guard = path.join(dir, '.lock-recovery');
  try {
    await fs.writeFile(guard, JSON.stringify(owner), { flag: 'wx', mode: 0o600 });
  } catch {
    throw new RsiError('LOCKED', 'Another process may be recovering the RSI lock');
  }
  try {
    const stat = await fs.lstat(lock);
    if (!stat.isDirectory() || Date.now() - stat.mtimeMs <= LOCK_STALE_MS)
      throw new RsiError('LOCKED', 'Another RSI process owns the lock');
    const previous = await readJson(path.join(lock, 'owner.json'), true);
    requireCondition(
      previous?.host === os.hostname() && positiveInteger(previous.pid) && !processExists(previous.pid),
      'LOCKED',
      'Check the RSI lock owner before attempting manual recovery',
    );
    const abandoned = path.join(dir, '.lock-abandoned-' + owner.token);
    await fs.rename(lock, abandoned);
    await fs.rm(abandoned, { recursive: true, force: true });
  } catch {
    throw new RsiError('LOCKED', 'Cannot confirm and recover the abandoned RSI lock');
  } finally {
    await fs.unlink(guard);
  }
}

async function withLock(dir, action) {
  await fs.mkdir(dir, { recursive: true });
  const lock = path.join(dir, '.lock');
  const owner = { token: randomUUID(), pid: process.pid, host: os.hostname(), createdAt: now() };
  try {
    await fs.mkdir(lock);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    await recoverLock(dir, lock, owner);
    try {
      await fs.mkdir(lock);
    } catch (retry) {
      if (retry.code !== 'EEXIST') throw retry;
      throw new RsiError('LOCKED', 'Another writer acquired the recovered RSI lock');
    }
  }
  const file = path.join(lock, 'owner.json');
  try {
    await fs.writeFile(file, JSON.stringify(owner), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    await fs.rm(lock, { recursive: true, force: true });
    throw error;
  }
  try {
    return await action();
  } finally {
    const current = await readJson(file, true).catch(() => null);
    if (current?.token === owner.token) await fs.rm(lock, { recursive: true, force: true });
  }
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
