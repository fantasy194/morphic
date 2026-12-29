import test from 'node:test';
import assert from 'node:assert/strict';
import { fillet, threshold, proximity, stepSpring, createSpring, onFrame } from '../dist/core/index.js';

const close = (actual, expected, tolerance = 1e-8) => {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);
};
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('fillet keeps circular tangency at arbitrary positions and rotations', () => {
  for (const angle of [0, 0.4, 1.7, 3.1, 5.6]) {
    for (const [r1, r2, radius] of [
      [52, 43, 16],
      [12, 30, 8],
      [4, 4, 2],
    ]) {
      const a = { x: -17, y: 24 };
      const d = (Math.abs(r1 - r2) + 0.01 + threshold(r1, r2, radius)) / 2;
      const b = { x: a.x + Math.cos(angle) * d, y: a.y + Math.sin(angle) * d };
      const bridge = fillet(a.x, a.y, r1, b.x, b.y, r2, radius);
      assert.ok(bridge);
      assert.match(bridge.d, / A.+ A/);
      assert.ok(bridge.neck > 0);
      const [p1, p2, p3, p4] = bridge.points;
      for (const point of [p1, p4]) close(distance(point, a), r1);
      for (const point of [p2, p3]) close(distance(point, b), r2);
      const centerFrom = (center, point, r) => ({
        x: center.x + ((point.x - center.x) * (r + radius)) / r,
        y: center.y + ((point.y - center.y) * (r + radius)) / r,
      });
      close(distance(centerFrom(a, p1, r1), centerFrom(b, p2, r2)), 0);
      close(distance(centerFrom(a, p4, r1), centerFrom(b, p3, r2)), 0);
    }
  }
});

test('fillet detaches at its threshold and handles invalid or contained disks', () => {
  const cutoff = threshold(52, 43, 16);
  const justInside = fillet(0, 0, 52, cutoff - 0.01, 0, 43, 16);
  assert.ok(justInside && justInside.neck > 0 && justInside.neck < 1);
  assert.equal(fillet(0, 0, 52, cutoff + 0.01, 0, 43, 16), null);
  assert.equal(fillet(0, 0, 52, 5, 0, 43, 16), null);
  assert.equal(fillet(0, 0, 0, 5, 0, 43, 16), null);
  assert.equal(fillet(0, 0, 10, 5, 0, 10, 0), null);
  assert.equal(fillet(NaN, 0, 10, 5, 0, 10, 3), null);
  assert.equal(threshold(-1, 2, 3), 0);
});

test('proximity is bounded and falls to zero at its range', () => {
  close(proximity(0, 10), 1);
  close(proximity(5, 10), 0.5);
  close(proximity(10, 10), 0);
  close(proximity(20, 10), 0);
  close(proximity(-2, 10), 1);
  close(proximity(1, 0), 0);
  close(proximity(NaN, 2), 0);
});

test('damped spring stepping is stable across damping regimes and time partitions', () => {
  for (const damping of [0, 0.35, 0.76, 1, 1.8, 10]) {
    const opts = { stiffness: 320, damping, precision: 1e-12 };
    const initial = { value: -2, velocity: 3 };
    const whole = stepSpring(initial, 5, 0.23, opts);
    const first = stepSpring(initial, 5, 0.07, opts);
    const partial = stepSpring(first, 5, 0.16, opts);
    close(whole.value, partial.value, 1e-9);
    close(whole.velocity, partial.velocity, 1e-9);
    assert.ok(Number.isFinite(whole.value) && Number.isFinite(whole.velocity));
  }
  assert.throws(() => stepSpring({ value: 0, velocity: 0 }, 1, -1), RangeError);
  assert.throws(() => stepSpring({ value: NaN, velocity: 0 }, 1, 1), RangeError);
});

test('a damped spring settles exactly on the target', () => {
  let state = { value: 0, velocity: 0 };
  for (let i = 0; i < 300; i++) state = stepSpring(state, 1, 1 / 60);
  assert.equal(state.value, 1);
  assert.equal(state.velocity, 0);
  assert.equal(state.settled, true);
});

test('interactive springs reject zero damping while pure stepping allows it', () => {
  assert.ok(Number.isFinite(stepSpring({ value: 0, velocity: 0 }, 1, 0.1, { damping: 0 }).value));
  assert.throws(() => createSpring(0, { damping: 0 }), RangeError);
  const spring = createSpring(0);
  assert.throws(() => spring.configure({ damping: 0 }), RangeError);
  spring.destroy();
});

/** Fake a browser clock while preserving any preexisting test environment. */
function withFrames(run) {
  const oldRequest = globalThis.requestAnimationFrame;
  const oldCancel = globalThis.cancelAnimationFrame;
  const pending = new Map();
  let nextId = 0;
  globalThis.requestAnimationFrame = (callback) => {
    pending.set(++nextId, callback);
    return nextId;
  };
  globalThis.cancelAnimationFrame = (id) => {
    pending.delete(id);
  };
  const clock = {
    pending,
    frame(time) {
      const callbacks = [...pending.values()];
      pending.clear();
      for (const callback of callbacks) callback(time);
    },
  };
  try {
    run(clock);
  } finally {
    if (oldRequest === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = oldRequest;
    if (oldCancel === undefined) delete globalThis.cancelAnimationFrame;
    else globalThis.cancelAnimationFrame = oldCancel;
  }
}

test('shared frame loop runs once for multiple subscribers and stops when idle', () =>
  withFrames(({ pending, frame }) => {
    const a = [];
    const b = [];
    const stopA = onFrame((dt) => a.push(dt));
    const stopB = onFrame((dt) => b.push(dt));
    assert.equal(pending.size, 1);
    frame(0);
    frame(20);
    frame(1020);
    assert.deepEqual(a, [0, 0.02, 0.05]);
    assert.deepEqual(b, a);
    stopA();
    assert.equal(pending.size, 1);
    stopB();
    assert.equal(pending.size, 0);
  }));

test('frame listeners can be replaced during a frame without duplicate scheduling', () =>
  withFrames(({ pending, frame }) => {
    let afterReplacement = 0;
    let stopReplacement = () => {};
    const stopInitial = onFrame(() => {
      stopInitial();
      stopReplacement = onFrame(() => {
        afterReplacement++;
      });
    });
    frame(0);
    assert.equal(pending.size, 1);
    frame(16);
    assert.equal(afterReplacement, 1);
    assert.equal(pending.size, 1);
    stopReplacement();
    assert.equal(pending.size, 0);
  }));

test('spring retargeting preserves velocity, replaces a delay and cleans up', () =>
  withFrames(({ pending, frame }) => {
    const spring = createSpring(0);
    const values = [];
    const off = spring.subscribe((value) => values.push(value));
    spring.set(1, { delay: 100 });
    frame(0);
    frame(50);
    assert.equal(spring.value, 0);
    // An interrupted delay must not later restore its old target.
    spring.set(2, { delay: 50 });
    frame(100);
    frame(150);
    assert.ok(spring.value > 0 && spring.target === 2);
    const velocity = spring.velocity;
    spring.set(3);
    assert.equal(spring.velocity, velocity);
    frame(200);
    assert.ok(spring.value > 0 && spring.target === 3);
    spring.set(-2, { immediate: true });
    assert.equal(spring.value, -2);
    assert.equal(spring.velocity, 0);
    assert.equal(values.at(-1), -2);
    assert.equal(pending.size, 0);
    spring.set(1);
    assert.equal(pending.size, 1);
    off();
    spring.destroy();
    assert.equal(pending.size, 0);
  }));

test('a settled spring releases its frame subscription', () =>
  withFrames(({ pending, frame }) => {
    const spring = createSpring(0);
    spring.set(1);
    for (let i = 0; i < 300 && pending.size; i++) frame(i * 16.667);
    assert.equal(spring.value, 1);
    assert.equal(spring.velocity, 0);
    assert.equal(pending.size, 0);
    spring.destroy();
  }));

test('a listener can retarget a spring as it settles', () =>
  withFrames(({ pending, frame }) => {
    const spring = createSpring(0);
    spring.subscribe((value) => {
      if (value === 1) spring.set(2);
    });
    spring.set(1);
    for (let i = 0; i < 500 && pending.size; i++) frame(i * 16.667);
    assert.equal(spring.value, 2);
    assert.equal(spring.target, 2);
    assert.equal(pending.size, 0);
    spring.destroy();
  }));

test('motion context and spring render safely on the server', async () => {
  const React = await import('react');
  const { renderToString } = await import('react-dom/server');
  const { MotionProvider, useMotion, useSpring } = await import('../dist/motion/provider.js');
  function Example() {
    const motion = useMotion();
    const value = useSpring(5, { from: 0 });
    return React.createElement(
      'output',
      {
        'data-reduced': String(motion.reducedMotion),
        'data-stiffness': motion.stiffness,
        'data-attraction': motion.attraction,
      },
      value,
    );
  }
  const html = renderToString(
    React.createElement(MotionProvider, { stiffness: 400, attraction: 4 }, React.createElement(Example)),
  );
  assert.match(html, /data-reduced="true"/);
  assert.match(html, /data-stiffness="400"/);
  assert.match(html, /data-attraction="1"/);
  assert.match(html, />5<\/output>/);
  assert.throws(
    () => renderToString(React.createElement(MotionProvider, { damping: 0 }, React.createElement(Example))),
    RangeError,
  );
});
