import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RsiError,
  requireCondition,
  now,
  isObject,
  readJson,
  atomicJson,
  withLock,
  stateDirectory,
} from './storage.mjs';
import { checkout } from './verify.mjs';
import { VERSION, fetchGithub, reconcile } from './github.mjs';
import {
  readState,
  readAttempt,
  parseRecord,
  stampRecord,
  view,
  checkEvidenceGate,
  validateState,
} from './evidence.mjs';
export { fetchGithub, reconcile } from './github.mjs';

function parseArgs(argv) {
  const [command, ...args] = argv;
  requireCondition(
    ['discover', 'status', 'record'].includes(command),
    'USAGE',
    'Usage: discover [--fixture file --state-dir dir] | status [--state-dir dir] | record --file file [--state-dir dir]',
  );
  const values = {};
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    requireCondition(
      ['--state-dir', '--fixture', '--file'].includes(key) &&
        args[index + 1] &&
        !args[index + 1].startsWith('--') &&
        values[key] === undefined,
      'USAGE',
      `Invalid or duplicate option: ${key}`,
    );
    values[key] = args[index + 1];
  }
  requireCondition(
    !values['--fixture'] || (command === 'discover' && values['--state-dir']),
    'USAGE',
    '--fixture requires discover and an explicit isolated --state-dir',
  );
  requireCondition(!values['--file'] || command === 'record', 'USAGE', '--file is only valid for record');
  requireCondition(command !== 'record' || values['--file'], 'USAGE', 'record requires --file');
  const dir = stateDirectory(values['--state-dir'], Boolean(values['--fixture']));
  return { command, values, dir };
}
export async function run(argv, transport = {}) {
  let parsed;
  try {
    parsed = parseArgs(argv);
  } catch (error) {
    return output(argv[0] || 'unknown', error);
  }
  const { command, values, dir } = parsed;
  try {
    if (command === 'status') return success(command, view(await readState(dir), await readAttempt(dir)));
    return await withLock(dir, async () => {
      const state = await readState(dir);
      if (command === 'record') {
        const input = await readJson(path.resolve(values['--file']), false, 256 * 1024);
        const record = parseRecord(input, state);
        const existing = state.records.find((entry) => entry.fingerprint === record.fingerprint);
        if (!existing) {
          await checkEvidenceGate(dir, state, await readAttempt(dir), record, transport.checkout ?? checkout);
          state.records.push(stampRecord(record, now()));
          await atomicJson(path.join(dir, 'state.json'), state);
        }
        return success(command, {
          duplicate: Boolean(existing),
          record: existing || state.records.at(-1),
          snapshotId: state.snapshotId,
        });
      }
      const kind = values['--fixture'] ? 'fixture' : 'github';
      requireCondition(
        !state || state.source.kind === kind,
        'SOURCE_MISMATCH',
        'Use separate state directories for fixtures and live GitHub observations',
      );
      const previousAttempt = await readAttempt(dir);
      try {
        if (
          !values['--fixture'] &&
          previousAttempt?.githubRetryAt &&
          Date.parse(previousAttempt.githubRetryAt) > Date.now()
        )
          throw new RsiError('COOLDOWN', 'GitHub cooldown has not elapsed', {
            retryAt: previousAttempt.githubRetryAt,
          });
        const source = values['--fixture']
          ? await readJson(path.resolve(values['--fixture']))
          : await fetchGithub(transport);
        requireCondition(isObject(source), 'INVALID_SOURCE', 'Source must be an object');
        source.kind = kind;
        const next = validateState(reconcile(source, state));
        const attempt = {
          schemaVersion: VERSION,
          at: now(),
          outcome: 'succeeded',
          snapshotId: next.snapshotId,
          ...(values['--fixture'] && previousAttempt?.githubRetryAt
            ? { githubRetryAt: previousAttempt.githubRetryAt }
            : {}),
        };
        await atomicJson(path.join(dir, 'attempt.json'), attempt);
        // Publish the snapshot last. Until both files match, readers report unknown.
        await atomicJson(path.join(dir, 'state.json'), next);
        return success(command, view(next, attempt));
      } catch (error) {
        const safe = normalizeError(error);
        const retryAt = (!values['--fixture'] && safe.details?.retryAt) || previousAttempt?.githubRetryAt;
        const attempt = {
          schemaVersion: VERSION,
          at: now(),
          outcome: 'failed',
          error: safe,
          ...(retryAt ? { githubRetryAt: retryAt } : {}),
        };
        try {
          await atomicJson(path.join(dir, 'attempt.json'), attempt);
        } catch (persist) {
          return output(
            command,
            new RsiError('PERSIST_FAILED', 'Discovery failed and its failure marker could not be saved', {
              cause: safe.code,
              persistence: normalizeError(persist).code,
            }),
          );
        }
        return output(command, error, {
          lastGoodSnapshotId: state?.snapshotId || null,
          lastGoodPreserved: Boolean(state),
        });
      }
    });
  } catch (error) {
    return output(command, error);
  }
}
function normalizeError(error) {
  return error instanceof RsiError
    ? {
        code: error.code,
        message: error.message,
        ...(Object.keys(error.details).length ? { details: error.details } : {}),
      }
    : { code: 'INTERNAL_ERROR', message: 'RSI operation failed; inspect local state and retry' };
}
function output(command, error, data) {
  return {
    schemaVersion: VERSION,
    operationId: randomUUID(),
    command,
    status: 'error',
    generatedAt: now(),
    error: normalizeError(error),
    ...(data ? { data } : {}),
  };
}
function success(command, data) {
  return {
    schemaVersion: VERSION,
    operationId: randomUUID(),
    command,
    status: 'ok',
    generatedAt: now(),
    data,
  };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await run(process.argv.slice(2));
  process.stdout.write(`${JSON.stringify(result)}\n`);
  if (result.status === 'error') process.exitCode = 1;
}
