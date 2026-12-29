import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createToastStore, useToastItems } from '../dist/index.js';

test('stores isolate IDs, retain a stable immutable snapshot, and ignore missing dismissals', () => {
  const first = createToastStore({ limit: 2, duration: 500 });
  const second = createToastStore();
  const empty = first.getSnapshot();
  assert.strictEqual(first.getSnapshot(), empty);
  let changes = 0;
  const listener = () => changes++;
  const unsubscribeOne = first.subscribe(listener);
  const unsubscribeTwo = first.subscribe(listener);
  const input = { title: 'First', action: { label: 'Open', onClick() {} } };
  const firstId = first.push(input);
  const otherId = second.push({ title: 'Other' });
  assert.notEqual(firstId, otherId);
  assert.equal(changes, 2);
  assert.equal(first.getSnapshot()[0].duration, 500);
  assert.equal(second.getSnapshot()[0].duration, 0);
  input.title = 'Changed outside';
  input.action.label = 'Changed outside';
  assert.equal(first.getSnapshot()[0].title, 'First');
  assert.equal(first.getSnapshot()[0].action.label, 'Open');
  assert.ok(Object.isFrozen(first.getSnapshot()));
  assert.ok(Object.isFrozen(first.getSnapshot()[0]));
  assert.ok(Object.isFrozen(first.getSnapshot()[0].action));
  const before = first.getSnapshot();
  first.dismiss(otherId);
  assert.strictEqual(first.getSnapshot(), before);
  assert.equal(changes, 2);
  unsubscribeOne();
  unsubscribeOne();
  first.dismiss(firstId);
  assert.equal(changes, 3);
  assert.equal(second.getSnapshot().length, 1);
  unsubscribeTwo();
  first.dismiss();
  assert.equal(changes, 3);
});

test('validated limits retain the newest items, and per-item duration can override the default', () => {
  for (const limit of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => createToastStore({ limit }), RangeError);
  }
  for (const duration of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => createToastStore({ duration }), RangeError);
  }
  const defaults = createToastStore();
  for (let i = 0; i < 5; i++) defaults.push({ title: `Default ${i}` });
  assert.deepEqual(
    defaults.getSnapshot().map((item) => item.title),
    ['Default 1', 'Default 2', 'Default 3', 'Default 4'],
  );
  const larger = createToastStore({ limit: 21 });
  for (let i = 0; i < 21; i++) larger.push({ title: `Entry ${i}` });
  assert.equal(larger.getSnapshot().length, 21);
  const store = createToastStore({ limit: 2, duration: 1200 });
  const first = store.push({ title: 'One' });
  const second = store.push({ title: 'Two', duration: 0 });
  const third = store.push({ id: 'caller-id', title: 'Three' });
  assert.deepEqual(
    store.getSnapshot().map((item) => item.id),
    [second, third],
  );
  assert.notEqual(third, 'caller-id');
  assert.equal(store.getSnapshot()[0].duration, 0);
  const before = store.getSnapshot();
  store.dismiss(first);
  assert.strictEqual(store.getSnapshot(), before);
  assert.throws(() => store.push({ title: ' ' }), TypeError);
  assert.throws(() => store.push({ title: 'Invalid duration', duration: -1 }), RangeError);
  assert.strictEqual(store.getSnapshot(), before);
  store.dismiss();
  assert.equal(store.getSnapshot().length, 0);
  const cleared = store.getSnapshot();
  store.dismiss();
  assert.strictEqual(store.getSnapshot(), cleared);
});

test('a dismissing action runs once and stale actions cannot repeat after eviction', () => {
  const store = createToastStore({ limit: 1 });
  let undoCount = 0;
  store.push({
    title: 'Changed',
    action: { label: 'Undo', onClick: () => undoCount++, dismissOnAction: true },
  });
  const undo = store.getSnapshot()[0].action.onClick;
  undo();
  undo();
  assert.equal(undoCount, 1);
  store.push({ title: 'Replacement' });
  undo();
  assert.equal(undoCount, 1);

  let attempts = 0;
  store.push({
    title: 'Retry',
    action: {
      label: 'Try again',
      dismissOnAction: true,
      onClick() {
        attempts++;
        if (attempts === 1) throw new Error('not accepted');
      },
    },
  });
  const retry = store.getSnapshot()[0].action.onClick;
  assert.throws(retry, /not accepted/);
  retry();
  assert.equal(attempts, 2);
});

test('repeatable actions stay repeatable and no store timers are created', () => {
  const originalTimer = globalThis.setTimeout;
  let timers = 0;
  globalThis.setTimeout = (...args) => {
    timers++;
    return originalTimer(...args);
  };
  try {
    const store = createToastStore({ duration: 1 });
    let attempts = 0;
    store.push({ title: 'Attempt', action: { label: 'Retry', onClick: () => attempts++ } });
    const retry = store.getSnapshot()[0].action.onClick;
    retry();
    retry();
    assert.equal(attempts, 2);
    assert.equal(store.getSnapshot().length, 1);
    store.dismiss();
    assert.equal(timers, 0);
  } finally {
    globalThis.setTimeout = originalTimer;
  }
});

test('server rendering starts with the same empty snapshot even when a request-local store has items', () => {
  const store = createToastStore();
  store.push({ title: 'Client event' });
  function Reader() {
    return createElement('output', null, useToastItems(store).length);
  }
  assert.equal(renderToStaticMarkup(createElement(Reader)), '<output>0</output>');
  assert.equal(store.getSnapshot().length, 1);
});
