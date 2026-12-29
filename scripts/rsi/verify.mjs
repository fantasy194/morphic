import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ROOT,
  RsiError,
  atomicJson,
  dateValid,
  fingerprintValid,
  hash,
  now,
  readJson,
  requireCondition,
  shaValid,
  stateDirectory,
  withLock,
} from './storage.mjs';

const SCHEMA = '1.0';
const day = 86_400_000;
const gates = {
  local: ['test', 'typecheck'],
  distribution: ['test', 'typecheck', 'test:package', 'test:registry'],
};
const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0' };

function gitAt(cwd) {
  return (...args) =>
    execFileSync('git', args, {
      cwd,
      env,
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 8 * 1024 * 1024,
    });
}

// Include both sides of a rename. Committing a file, even if the working tree
// is subsequently clean, must not let it bypass the candidate's allowlist.
export function scopedPaths(base, revision, cwd = ROOT) {
  requireCondition(
    shaValid(base) && shaValid(revision.head),
    'SCOPE_BASE',
    'Record a candidate against a known GitHub main commit',
  );
  if (base === revision.head) return revision.paths;
  const git = gitAt(cwd);
  try {
    git('merge-base', '--is-ancestor', base, revision.head);
    const committed = git(
      'diff',
      '--no-ext-diff',
      '--no-textconv',
      '--no-renames',
      '--name-only',
      '-z',
      base,
      revision.head,
      '--',
    );
    return [...new Set([...revision.paths, ...committed.split('\0').filter(Boolean).map(hash)])];
  } catch {
    throw new RsiError(
      'SCOPE_BASE',
      'Cannot verify this branch against the candidate base. Check the local history and recorded GitHub main.',
    );
  }
}

// HEAD alone cannot identify the file contents while iterating in a worktree.
// Hash only pending changes. Never follow a changed symlink into another app.
export async function checkout(cwd = ROOT) {
  const git = gitAt(cwd);
  const head = git('rev-parse', '--verify', 'HEAD').trim();
  requireCondition(shaValid(head), 'GIT_HEAD', 'A checked out commit is required');
  const changes = git('status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all')
    .split('\0')
    .filter(Boolean)
    .sort();
  const digest = createHash('sha256').update(head);
  // A partial stage can change while both the worktree and porcelain status
  // remain identical. Include index object IDs as well as the bytes we test.
  const staged = changes.some(([x]) => x !== ' ' && x !== '?');
  const mixedIndex = staged && changes.some(([, y]) => y !== ' ');
  if (staged)
    digest.update(
      git('diff', '--cached', '--raw', '--no-abbrev', '--no-renames', '--no-ext-diff', '-z', head, '--'),
    );
  const paths = [];
  for (const change of changes) {
    const file = change.slice(3);
    const target = path.resolve(cwd, file);
    const relative = path.relative(cwd, target);
    requireCondition(
      relative && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative),
      'UNSAFE_PATH',
      'Unexpected checkout path',
    );
    const stat = await fs.lstat(target).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    let content = 'absent';
    if (stat?.isSymbolicLink()) content = 'link:' + hash(await fs.readlink(target));
    else if (stat?.isFile()) {
      const bytes = createHash('sha256');
      for await (const buffer of createReadStream(target)) bytes.update(buffer);
      content = 'file:' + bytes.digest('hex');
    } else if (stat) {
      throw new RsiError('UNSUPPORTED_PATH', 'Review pending submodules or special files before verifying');
    }
    digest.update(JSON.stringify([change, content]));
    paths.push(hash(file));
  }
  return { head, fingerprint: digest.digest('hex'), changedFiles: changes.length, paths, mixedIndex };
}

const directory = (dir) => path.join(dir, 'verification');

async function execute(name, log) {
  // site/generated is ignored. Generate only the API JSON needed by tsc on
  // a fresh checkout. Do not regenerate any tracked CDN or guide file.
  if (name === 'typecheck') {
    const { prepareDocs } = await import('../docs.mjs');
    const api = 'site/generated/api.json';
    const docs = await prepareDocs(ROOT);
    await fs.mkdir(path.dirname(path.join(ROOT, api)), { recursive: true });
    await fs.writeFile(path.join(ROOT, api), docs.outputs.get(api));
  }
  const npm = process.env.npm_execpath;
  requireCondition(npm, 'USE_NPM', 'Run npm run rsi:verify from the repository');
  const handle = await fs.open(log, 'a', 0o600);
  try {
    const args = name === 'test' ? ['test'] : ['run', name];
    await handle.writeFile('\n--- npm ' + args.join(' ') + ' ---\n');
    const result = spawnSync(process.execPath, [npm, ...args], {
      cwd: ROOT,
      env: process.env,
      stdio: ['ignore', handle.fd, handle.fd],
      windowsHide: true,
    });
    return result.status ?? -1;
  } finally {
    await handle.close();
  }
}

export async function verify({
  dir = stateDirectory(),
  profile = 'local',
  snapshot = checkout,
  runner = execute,
} = {}) {
  requireCondition(
    Object.hasOwn(gates, profile),
    'USAGE',
    'Only local and distribution profiles are supported',
  );
  const folder = directory(dir);
  return withLock(folder, async () => {
    const operationId = randomUUID();
    const log = operationId + '.log';
    const latest = path.join(folder, 'latest.json');
    const startedAt = now();
    await atomicJson(latest, { schemaVersion: SCHEMA, status: 'running', operationId, startedAt });
    const steps = [];
    try {
      const before = await snapshot();
      for (const name of gates[profile]) {
        const start = Date.now();
        const exitCode = await runner(name, path.join(folder, log));
        steps.push({ name, exitCode, elapsedMs: Math.max(0, Date.now() - start) });
        if (exitCode !== 0) break;
      }
      const after = await snapshot();
      const status =
        before.fingerprint !== after.fingerprint
          ? 'changed'
          : steps.some((step) => step.exitCode !== 0)
            ? 'failed'
            : 'passed';
      const receipt = {
        schemaVersion: SCHEMA,
        operationId,
        profile,
        status,
        startedAt,
        finishedAt: now(),
        node: process.version,
        platform: process.platform,
        before,
        after,
        steps,
        log,
      };
      const verificationId = hash(JSON.stringify(receipt));
      await atomicJson(path.join(folder, verificationId + '.json'), receipt);
      await atomicJson(latest, { schemaVersion: SCHEMA, status, operationId, verificationId });
      return { ...receipt, verificationId };
    } catch (error) {
      await atomicJson(latest, { schemaVersion: SCHEMA, status: 'error', operationId, startedAt });
      throw error;
    }
  });
}

// A later failed or interrupted run supersedes an earlier pass. A record is
// evidence for exactly one checkout and does not confer review permission.
export async function verificationStatus(dir, revision) {
  const folder = directory(dir);
  const latest = await readJson(path.join(folder, 'latest.json'), true);
  if (!latest) return { status: 'never' };
  requireCondition(latest.schemaVersion === SCHEMA, 'INVALID_RECEIPT', 'Unknown verification schema');
  if (['running', 'error'].includes(latest.status)) {
    const locked = await fs.stat(path.join(folder, '.lock')).then(
      (stat) => stat.isDirectory(),
      () => false,
    );
    return {
      status: latest.status === 'running' && !locked ? 'interrupted' : latest.status,
      startedAt: latest.startedAt,
    };
  }
  const { verificationId } = latest;
  requireCondition(fingerprintValid(verificationId), 'INVALID_RECEIPT', 'Invalid verification reference');
  const receipt = await readJson(path.join(folder, verificationId + '.json'));
  requireCondition(
    hash(JSON.stringify(receipt)) === verificationId &&
      receipt.schemaVersion === SCHEMA &&
      latest.operationId === receipt.operationId &&
      latest.status === receipt.status &&
      dateValid(receipt.startedAt) &&
      dateValid(receipt.finishedAt) &&
      Object.hasOwn(gates, receipt.profile) &&
      Array.isArray(receipt.steps) &&
      ['passed', 'changed', 'failed'].includes(receipt.status),
    'INVALID_RECEIPT',
    'The verification record is incomplete or has changed',
  );
  if (receipt.status === 'passed') {
    const expected = gates[receipt.profile];
    requireCondition(
      receipt.steps.length === expected.length &&
        expected.every((name, i) => receipt.steps[i].name === name && receipt.steps[i].exitCode === 0) &&
        receipt.before.fingerprint === receipt.after.fingerprint,
      'INVALID_RECEIPT',
      'A passed gate is missing',
    );
  }
  const age = Date.now() - Date.parse(receipt.finishedAt);
  const current = revision.fingerprint === receipt.after.fingerprint && revision.head === receipt.after.head;
  const status = !current || age < -300_000 || age > day ? 'stale' : receipt.status;
  return {
    status,
    verificationId,
    profile: receipt.profile,
    startedAt: receipt.startedAt,
    finishedAt: receipt.finishedAt,
    steps: receipt.steps,
    log: receipt.log,
  };
}

export function verifyArgs(args) {
  const index = args.indexOf('--state-dir');
  const options = [...args];
  let dir;
  if (index !== -1) {
    const [, name] = options.splice(index, 2);
    requireCondition(name && !name.startsWith('--'), 'USAGE', 'Missing --state-dir value');
    dir = stateDirectory(name);
  }
  requireCondition(
    !options.length || (options.length === 1 && options[0] === '--distribution'),
    'USAGE',
    'Use npm run rsi:verify [-- --distribution]',
  );
  return { dir, profile: options.length ? 'distribution' : 'local' };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await verify(verifyArgs(process.argv.slice(2)));
    console.log(JSON.stringify(result));
    if (result.status !== 'passed') process.exitCode = 1;
  } catch (error) {
    console.log(
      JSON.stringify({
        schemaVersion: SCHEMA,
        status: 'error',
        code: error instanceof RsiError ? error.code : 'VERIFY_FAILED',
      }),
    );
    process.exitCode = 1;
  }
}
