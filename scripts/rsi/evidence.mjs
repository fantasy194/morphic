import path from 'node:path';
import {
  requireCondition,
  hash,
  dateValid,
  shaValid,
  isObject,
  fingerprintValid,
  readJson,
  MAX_STATE_BYTES,
} from './storage.mjs';
import { scopedPaths, verificationStatus } from './verify.mjs';
import { READABLE_VERSIONS, REPOSITORY, isFailure, isSuccess } from './github.mjs';

const STALE_MS = 24 * 60 * 60 * 1000;
const STAGES = new Set([
  'baseline',
  'candidate',
  'validation',
  'approval',
  'observation',
  'recurrence',
  'rollback',
]);
const RESULTS = new Set([
  'confirmed',
  'failed',
  'pending',
  'observed',
  'not_reproduced',
  'approved',
  'rejected',
]);
const STAGE_RESULTS = {
  baseline: ['confirmed', 'failed', 'pending', 'not_reproduced'],
  candidate: ['confirmed', 'failed', 'pending'],
  validation: ['confirmed', 'failed', 'pending', 'not_reproduced'],
  approval: ['approved', 'rejected', 'pending'],
  observation: ['observed', 'confirmed', 'failed', 'pending'],
  recurrence: ['confirmed', 'not_reproduced', 'observed', 'pending'],
  rollback: ['confirmed', 'failed', 'pending', 'observed'],
};

export function validateState(state) {
  requireCondition(
    isObject(state) &&
      READABLE_VERSIONS.has(state.schemaVersion) &&
      state.repository === REPOSITORY &&
      typeof state.snapshotId === 'string' &&
      dateValid(state.updatedAt) &&
      isObject(state.source) &&
      Array.isArray(state.candidates) &&
      Array.isArray(state.records),
    'INVALID_STATE',
    'Saved state has an invalid or unsupported schema',
  );
  requireCondition(
    ['github', 'fixture'].includes(state.source.kind) &&
      dateValid(state.source.observedAt) &&
      isObject(state.source.coverage),
    'INVALID_STATE',
    'Saved source metadata is invalid',
  );
  requireCondition(
    state.source.mainHead === undefined || shaValid(state.source.mainHead),
    'INVALID_STATE',
    'Saved main HEAD is invalid',
  );
  requireCondition(
    state.candidates.every(
      (candidate) =>
        isObject(candidate) &&
        ['issue', 'ci'].includes(candidate.kind) &&
        typeof candidate.id === 'string' &&
        new RegExp(`^${candidate.kind}:[1-9]\\d*$`).test(candidate.id) &&
        fingerprintValid(candidate.fingerprint) &&
        (candidate.revisionFingerprint === undefined || fingerprintValid(candidate.revisionFingerprint)) &&
        ['high', 'medium', 'low'].includes(candidate.priority) &&
        typeof candidate.present === 'boolean' &&
        (candidate.kind === 'issue'
          ? ['open', 'closed'].includes(candidate.state)
          : isObject(candidate.latest) &&
            ['passing', 'recovered', 'failing', 'pending', 'unknown'].includes(candidate.state) &&
            (!['passing', 'recovered'].includes(candidate.state) || isSuccess(candidate.latest)) &&
            (candidate.state !== 'recovered' ||
              (isObject(candidate.priorFailure) && isFailure(candidate.priorFailure))) &&
            (candidate.state !== 'failing' || isFailure(candidate.latest)) &&
            (candidate.state !== 'pending' || candidate.latest.status !== 'completed')),
    ),
    'INVALID_STATE',
    'Saved candidates are invalid',
  );
  requireCondition(
    state.records.every(
      (record) =>
        isObject(record) &&
        typeof record.candidateId === 'string' &&
        STAGES.has(record.stage) &&
        RESULTS.has(record.result) &&
        /^[a-f0-9]{64}$/.test(record.fingerprint) &&
        dateValid(record.recordedAt),
    ),
    'INVALID_STATE',
    'Saved records are invalid',
  );
  const ids = new Set();
  for (const { recordedAt, fingerprint, timeDigest, ...record } of state.records) {
    if (record.revisionFingerprint !== undefined) {
      requireCondition(
        fingerprintValid(record.revisionFingerprint) &&
          ((timeDigest === undefined && record.baseCommit === undefined) ||
            timeDigest === hash(JSON.stringify([fingerprint, recordedAt]))) &&
          (record.baseCommit === undefined ||
            (record.stage === 'candidate' && shaValid(record.baseCommit))) &&
          hash(JSON.stringify(record)) === fingerprint &&
          STAGE_RESULTS[record.stage].includes(record.result) &&
          Array.isArray(record.references) &&
          record.references.every((reference) => ids.has(reference)),
        'INVALID_STATE',
        'Stored evidence changed or has an invalid reference',
      );
    }
    requireCondition(!ids.has(fingerprint), 'INVALID_STATE', 'Duplicate evidence fingerprint');
    ids.add(fingerprint);
  }
  return state;
}
function validateAttempt(attempt) {
  requireCondition(
    isObject(attempt) &&
      READABLE_VERSIONS.has(attempt.schemaVersion) &&
      dateValid(attempt.at) &&
      ['succeeded', 'failed'].includes(attempt.outcome),
    'INVALID_STATE',
    'Saved attempt has an invalid or unsupported schema',
  );
  return attempt;
}
export async function readState(dir) {
  const state = await readJson(path.join(dir, 'state.json'), true, MAX_STATE_BYTES);
  return state === null ? null : validateState(state);
}
export async function readAttempt(dir) {
  const attempt = await readJson(path.join(dir, 'attempt.json'), true);
  return attempt === null ? null : validateAttempt(attempt);
}
function currentRecords(candidate, records) {
  return records.filter(
    (record) =>
      record.candidateId === candidate.id &&
      record.revisionFingerprint === candidate.revisionFingerprint &&
      fingerprintValid(record.revisionFingerprint),
  );
}
function nextAction(candidate, records, freshness, ciStatus) {
  if (
    freshness !== 'fresh' ||
    !candidate.present ||
    !fingerprintValid(candidate.revisionFingerprint) ||
    (candidate.kind === 'issue' && candidate.state !== 'open') ||
    (candidate.kind === 'ci' && ciStatus !== 'failing')
  )
    return null;
  const current = currentRecords(candidate, records);
  const latest = (stage) => current.filter((record) => record.stage === stage).at(-1);
  const baseline = latest('baseline');
  const reset = current.findLastIndex(
    (record) =>
      ['recurrence', 'rollback'].includes(record.stage) && ['confirmed', 'observed'].includes(record.result),
  );
  if (reset >= 0 && (!baseline || current.indexOf(baseline) < reset)) return 'reproduce_and_record_baseline';
  if (!baseline) return 'reproduce_and_record_baseline';
  if (baseline.result !== 'confirmed') return 'investigate_baseline';
  const patch = latest('candidate');
  if (!patch || patch.result !== 'confirmed' || !patch.references?.includes(baseline.fingerprint))
    return 'prepare_scoped_candidate';
  const validation = latest('validation');
  if (!validation || validation.result !== 'confirmed' || !validation.references?.includes(patch.fingerprint))
    return 'record_validation';
  const approval = latest('approval');
  if (approval?.result === 'rejected' && approval.references?.includes(validation.fingerprint))
    return 'review_rejected_candidate';
  if (!approval || approval.result !== 'approved' || !approval.references?.includes(validation.fingerprint))
    return 'request_human_review';
  return 'observe_and_record_recurrence_or_rollback';
}
export function view(state, attempt) {
  if (!state)
    return { freshness: 'never', ciStatus: 'unknown', lastAttempt: attempt, candidates: [], records: [] };
  let freshness = 'fresh';
  if (!attempt || attempt.outcome !== 'succeeded' || attempt.snapshotId !== state.snapshotId)
    freshness = 'error';
  else if (
    Date.now() - Date.parse(state.source.observedAt) > STALE_MS ||
    Date.parse(state.source.observedAt) > Date.now() + 5 * 60_000
  )
    freshness = 'stale';
  const ci = state.candidates.find((candidate) => candidate.kind === 'ci' && candidate.present);
  const ciCurrent =
    ci &&
    shaValid(state.source.mainHead) &&
    ci.currentHeadMatch === true &&
    ci.latest.headSha === state.source.mainHead;
  const ciStatus = freshness === 'fresh' && ciCurrent ? ci.state : 'unknown';
  return {
    snapshotId: state.snapshotId,
    updatedAt: state.updatedAt,
    source: state.source,
    freshness,
    ciStatus,
    lastAttempt: attempt,
    candidates: state.candidates.map((candidate) => ({
      ...candidate,
      nextAction: nextAction(candidate, state.records, freshness, ciStatus),
      currentRevisionRecordCount: currentRecords(candidate, state.records).length,
      historyRecordCount: state.records.filter((record) => record.candidateId === candidate.id).length,
    })),
    records: state.records,
  };
}
export function parseRecord(input, state) {
  requireCondition(
    isObject(input) &&
      typeof input.candidateId === 'string' &&
      STAGES.has(input.stage) &&
      RESULTS.has(input.result),
    'INVALID_RECORD',
    'Record requires candidateId, a supported stage and result',
  );
  requireCondition(
    STAGE_RESULTS[input.stage].includes(input.result),
    'INVALID_RECORD',
    'Result is not valid for this stage',
  );
  const candidate = state?.candidates.find((item) => item.id === input.candidateId);
  requireCondition(
    candidate,
    'UNKNOWN_CANDIDATE',
    'Record candidateId must exist in the last saved snapshot',
  );
  requireCondition(
    fingerprintValid(candidate.revisionFingerprint) &&
      input.revisionFingerprint === candidate.revisionFingerprint,
    'STALE_REVISION',
    'Use the current candidate revisionFingerprint from status; refresh legacy snapshots first',
  );
  requireCondition(
    typeof input.summary === 'string' && input.summary.trim().length > 0 && input.summary.length <= 4000,
    'INVALID_RECORD',
    'Record summary must contain 1–4000 characters',
  );
  requireCondition(
    Array.isArray(input.evidence) &&
      input.evidence.length > 0 &&
      input.evidence.length <= 20 &&
      input.evidence.every((item) => typeof item === 'string' && item.trim() && item.length <= 2000),
    'INVALID_RECORD',
    'Record evidence must contain 1–20 nonempty text references',
  );
  const patchPaths = input.patchPaths === undefined ? [] : input.patchPaths;
  requireCondition(
    Array.isArray(patchPaths) &&
      patchPaths.length <= 50 &&
      patchPaths.every(
        (item) =>
          typeof item === 'string' &&
          item.length > 0 &&
          item.length <= 500 &&
          !path.posix.isAbsolute(item.replaceAll('\\', '/')) &&
          !/^[a-z]:/i.test(item) &&
          !item
            .replaceAll('\\', '/')
            .split('/')
            .some((part) => part === '..' || part === ''),
      ),
    'INVALID_RECORD',
    'patchPaths must be repository-relative text paths',
  );
  requireCondition(
    input.stage !== 'candidate' || patchPaths.length > 0,
    'INVALID_RECORD',
    'A candidate record requires at least one patch path',
  );
  const references = input.references === undefined ? [] : input.references;
  requireCondition(
    Array.isArray(references) &&
      references.length <= 20 &&
      references.every(fingerprintValid) &&
      new Set(references).size === references.length,
    'INVALID_RECORD',
    'references must be unique record fingerprints',
  );
  const linked = references.map((reference) =>
    state.records.find((record) => record.fingerprint === reference),
  );
  requireCondition(
    linked.every((record) => record && record.candidateId === candidate.id),
    'INVALID_REFERENCE',
    'Each reference must identify a previous record for this candidate',
  );
  const normalized = {
    candidateId: input.candidateId,
    revisionFingerprint: input.revisionFingerprint,
    stage: input.stage,
    result: input.result,
    summary: input.summary.trim(),
    evidence: input.evidence,
    patchPaths,
    references,
  };
  if (input.stage === 'candidate' && state.source.kind === 'github') {
    requireCondition(
      shaValid(state.source.mainHead) &&
        (input.baseCommit === undefined || input.baseCommit === state.source.mainHead),
      'SCOPE_BASE',
      'Use the GitHub main commit from the latest discovery',
    );
    normalized.baseCommit = state.source.mainHead;
  }
  if (input.verificationId !== undefined) {
    requireCondition(
      input.stage === 'validation' && fingerprintValid(input.verificationId),
      'INVALID_RECORD',
      'Use verificationId only on a validation record',
    );
    normalized.verificationId = input.verificationId;
  }
  const record = { ...normalized, fingerprint: hash(JSON.stringify(normalized)) };
  if (state.records.some((entry) => entry.fingerprint === record.fingerprint)) return record;
  const current = currentRecords(candidate, state.records);
  const latest = (stage) => current.filter((entry) => entry.stage === stage).at(-1);
  const baseline = latest('baseline');
  const patch = latest('candidate');
  const validation = latest('validation');
  const reset = current.findLastIndex(
    (entry) =>
      ['recurrence', 'rollback'].includes(entry.stage) && ['confirmed', 'observed'].includes(entry.result),
  );
  const validBaseline = baseline && baseline.result === 'confirmed' && current.indexOf(baseline) > reset;
  const validPatch =
    validBaseline && patch?.result === 'confirmed' && patch.references?.includes(baseline.fingerprint);
  const validValidation = validPatch && validation?.references?.includes(patch.fingerprint);
  if (input.stage === 'candidate')
    requireCondition(
      validBaseline && references.includes(baseline.fingerprint),
      'INVALID_CHAIN',
      'Candidate must reference the current confirmed baseline',
    );
  if (input.stage === 'validation')
    requireCondition(
      validPatch && references.includes(patch.fingerprint),
      'INVALID_CHAIN',
      'Validation must reference the current candidate',
    );
  if (input.stage === 'approval')
    requireCondition(
      validValidation &&
        references.includes(validation.fingerprint) &&
        (input.result !== 'approved' || validation.result === 'confirmed'),
      'INVALID_CHAIN',
      'Approval must reference the current validation; approval requires confirmed validation',
    );
  if (input.stage === 'rollback')
    requireCondition(
      linked.some((entry) => ['candidate', 'approval', 'observation', 'rollback'].includes(entry.stage)),
      'INVALID_CHAIN',
      'Rollback must reference relevant existing evidence',
    );
  return record;
}

// Keep idempotent content IDs separate from the timestamp used by the gate.
export function stampRecord(record, recordedAt) {
  return { ...record, recordedAt, timeDigest: hash(JSON.stringify([record.fingerprint, recordedAt])) };
}
// For live evidence, a confirmed validation and its approval must point to
// a fresh successful receipt for this checkout and to the scoped proposal.
export async function checkEvidenceGate(dir, state, attempt, record, snapshot) {
  const live = state.source.kind === 'github';
  const approval = record.stage === 'approval' && record.result === 'approved';
  const validation = record.stage === 'validation' && record.result === 'confirmed';
  if (!approval && !validation) return;
  const data = view(state, attempt);
  const item = data.candidates.find((candidate) => candidate.id === record.candidateId);
  const records = currentRecords(item, state.records);
  const proposal = records.findLast((entry) => entry.stage === 'candidate');
  const proof = approval ? records.findLast((entry) => entry.stage === 'validation') : record;
  if (!live && !proof.verificationId) return;
  requireCondition(
    item.nextAction && data.freshness === 'fresh',
    'INACTIVE_CANDIDATE',
    'Refresh active GitHub evidence before confirming validation',
  );
  requireCondition(
    fingerprintValid(proof.verificationId),
    'VERIFICATION_REQUIRED',
    'Attach verificationId from npm run rsi:verify',
  );
  const revision = await snapshot();
  requireCondition(
    !approval || !revision.mixedIndex,
    'UNVERIFIED_INDEX',
    'The verification tested the worktree, but the staged snapshot differs. Align the change set and verify again.',
  );
  const gate = await verificationStatus(dir, revision);
  requireCondition(
    gate.status === 'passed' &&
      gate.verificationId === proof.verificationId &&
      Date.parse(gate.startedAt) >= Date.parse(proposal.recordedAt),
    'VERIFICATION_REQUIRED',
    'Re-run verification after recording the current candidate',
  );
  const allowed = new Set(proposal.patchPaths.map((file) => hash(file.replaceAll('\\', '/'))));
  requireCondition(
    (live ? scopedPaths(proposal.baseCommit, revision) : revision.paths).every((file) => allowed.has(file)),
    'SCOPE_CHANGED',
    'The checkout contains unrecorded changes. Isolate the candidate or revise its scope.',
  );
}
