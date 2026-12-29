import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcile } from '../scripts/rsi/github.mjs';
import { view } from '../scripts/rsi/evidence.mjs';

const head = 'a'.repeat(40);
const otherHead = 'b'.repeat(40);
const run = (overrides) => ({
  workflow_id: 11,
  name: 'Verify',
  path: '.github/workflows/verify.yml',
  head_branch: 'main',
  event: 'push',
  status: 'completed',
  conclusion: 'success',
  run_attempt: 1,
  head_sha: head,
  ...overrides,
});
const source = (workflowRuns, mainHead = head) => ({
  schemaVersion: '1.1',
  repository: 'fantasy194/morphic',
  kind: 'github',
  observedAt: new Date().toISOString(),
  mainHead,
  issues: [],
  workflowRuns,
});
const signal = (runs, mainHead = head, previous = null) => {
  const state = reconcile(source(runs, mainHead), previous);
  const candidate = state.candidates.find((item) => item.kind === 'ci' && item.present);
  const status = view(state, { outcome: 'succeeded', snapshotId: state.snapshotId }).ciStatus;
  return { state, candidate, status };
};
const successfulNewRun = run({
  id: 101,
  created_at: '2026-01-01T10:00:00Z',
  run_started_at: '2026-01-01T10:00:00Z',
  updated_at: '2026-01-01T10:05:00Z',
});
const rerunFailure = run({
  id: 100,
  run_attempt: 2,
  conclusion: 'failure',
  created_at: '2026-01-01T09:00:00Z',
  run_started_at: '2026-01-01T11:00:00Z',
  updated_at: '2026-01-01T11:05:00Z',
});

test('a later failed or running attempt outranks a newer run created earlier', () => {
  const failed = signal([successfulNewRun, rerunFailure]);
  assert.equal(failed.candidate.latest.id, 100);
  assert.equal(failed.status, 'failing');
  assert.equal(failed.candidate.priorFailure, null);
  const pending = signal([
    successfulNewRun,
    { ...rerunFailure, status: 'in_progress', conclusion: null, updated_at: '2026-01-01T11:01:00Z' },
  ]);
  assert.equal(pending.candidate.latest.id, 100);
  assert.equal(pending.status, 'pending');
});

test('an unordered rerun cannot turn a previously green result into passing or recovered', () => {
  const { run_started_at: _, ...withoutStart } = rerunFailure;
  const uncertain = signal([successfulNewRun, withoutStart]);
  assert.equal(uncertain.candidate.currentHeadMatch, true);
  assert.equal(uncertain.status, 'unknown');
  assert.equal(uncertain.candidate.priorFailure, null);
  assert.notEqual(
    uncertain.candidate.revisionFingerprint,
    signal([successfulNewRun]).candidate.revisionFingerprint,
  );
});

test('a rerun proven completed before a subsequent success can be a recovery', () => {
  const { run_started_at: _, ...withoutStart } = rerunFailure;
  const earlier = { ...withoutStart, updated_at: '2026-01-01T09:45:00Z' };
  const result = signal([successfulNewRun, earlier]);
  assert.equal(result.status, 'recovered');
  assert.equal(result.candidate.priorFailure.id, 100);
});

test('unrelated newer HEAD failures never precede an older matching success', () => {
  const unrelated = { ...rerunFailure, head_sha: otherHead };
  const result = signal([successfulNewRun, unrelated]);
  assert.equal(result.candidate.latest.id, 101);
  assert.equal(result.status, 'passing');
  assert.equal(result.candidate.priorFailure, null);
});

test('different HEADs can recover when the failure completed before the new attempt', () => {
  const first = run({
    id: 100,
    head_sha: otherHead,
    conclusion: 'failure',
    created_at: '2026-01-01T09:00:00Z',
    updated_at: '2026-01-01T09:05:00Z',
  });
  const result = signal([successfulNewRun, first]);
  assert.equal(result.status, 'recovered');
  assert.equal(result.candidate.priorFailure.id, 100);
});

test('equal attempt start times leave the current-head result unknown', () => {
  const sameTime = { ...rerunFailure, run_started_at: successfulNewRun.run_started_at };
  const result = signal([successfulNewRun, sameTime]);
  assert.equal(result.status, 'unknown');
  assert.equal(result.candidate.priorFailure, null);
});

test('missing or inconsistent attempt timestamps cannot establish a latest matching run', () => {
  const { run_attempt: _attempt, run_started_at: _start, ...missingAttempt } = rerunFailure;
  assert.equal(signal([successfulNewRun, missingAttempt]).status, 'unknown');
  const invalidStart = { ...rerunFailure, run_started_at: '2026-01-01T12:00:00Z' };
  assert.equal(signal([successfulNewRun, invalidStart]).status, 'unknown');
});

test('a queued first attempt with no start timestamp is not ordered by creation alone', () => {
  const uncertainFirstAttempt = run({
    id: 100,
    conclusion: 'failure',
    created_at: '2026-01-01T09:00:00Z',
    updated_at: '2026-01-01T11:05:00Z',
  });
  const result = signal([successfulNewRun, uncertainFirstAttempt]);
  assert.equal(result.status, 'unknown');
  assert.equal(result.candidate.priorFailure, null);
});

test('a run with a completion earlier than its creation does not report success', () => {
  const invalid = { ...successfulNewRun, updated_at: '2026-01-01T09:00:00Z' };
  assert.equal(signal([invalid]).status, 'unknown');
});

test('an intervening unfinished run cannot be skipped when claiming a recovery', () => {
  const earlierFailure = run({
    id: 99,
    head_sha: otherHead,
    conclusion: 'failure',
    created_at: '2026-01-01T08:00:00Z',
    updated_at: '2026-01-01T08:05:00Z',
  });
  const inProgress = run({
    id: 100,
    head_sha: otherHead,
    status: 'in_progress',
    conclusion: null,
    created_at: '2026-01-01T09:00:00Z',
    updated_at: '2026-01-01T09:10:00Z',
  });
  const result = signal([successfulNewRun, earlierFailure, inProgress]);
  assert.equal(result.status, 'passing');
  assert.equal(result.candidate.priorFailure, null);
});

test('observed consecutive attempts recover, but a skipped attempt is not reconstructed', () => {
  const failure = run({
    id: 100,
    conclusion: 'failure',
    created_at: '2026-01-01T09:00:00Z',
    updated_at: '2026-01-01T09:05:00Z',
  });
  const previous = signal([failure]).state;
  const second = { ...failure, run_attempt: 2, conclusion: 'success' };
  assert.equal(signal([second], head, previous).status, 'recovered');
  const third = { ...second, run_attempt: 3 };
  const skipped = signal([third], head, previous);
  assert.equal(skipped.status, 'passing');
  assert.equal(skipped.candidate.priorFailure, null);
  const inconsistentPrevious = {
    ...previous,
    candidates: previous.candidates.map((item) =>
      item.kind === 'ci' ? { ...item, latest: { ...item.latest, updatedAt: '2026-01-01T10:01:00Z' } } : item,
    ),
  };
  const startedBeforeFailure = {
    ...second,
    run_started_at: '2026-01-01T10:00:00Z',
    updated_at: '2026-01-01T10:05:00Z',
  };
  const inconsistent = signal([startedBeforeFailure], head, inconsistentPrevious);
  assert.equal(inconsistent.status, 'passing');
  assert.equal(inconsistent.candidate.priorFailure, null);
  const beforeRecordedFailure = signal([second], head, inconsistentPrevious);
  assert.equal(beforeRecordedFailure.status, 'passing');
  assert.equal(beforeRecordedFailure.candidate.priorFailure, null);
});
