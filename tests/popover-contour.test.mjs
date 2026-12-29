import assert from 'node:assert/strict';
import test from 'node:test';
import { popoverFrame } from '../dist/lib/geometry/popover-contour.js';

const target = { x: 0, y: 0, width: 268, height: 144, rx: 18, ry: 11, exponent: 3 };
const anchor = { x: 0, y: 0, width: 34, height: 26, rx: 12, ry: 8, exponent: 4 };

for (const side of ['left', 'right', 'top', 'bottom']) {
  test(`popover keeps the ${side} contact edge fixed through reversal and spring overshoot`, () => {
    const trigger = {
      ...anchor,
      x: side === 'right' ? -anchor.width : side === 'left' ? target.width : 47.25,
      y: side === 'bottom' ? -anchor.height : side === 'top' ? target.height : 54.5,
    };
    for (const progress of [0, 0.2, 0.7, 1.02, 1, 0.45, 0.01]) {
      const { surface, path, cutout } = popoverFrame(trigger, target, side, progress, false);
      const seam = {
        left: surface.x + surface.width - trigger.x,
        right: trigger.x + trigger.width - surface.x,
        top: surface.y + surface.height - trigger.y,
        bottom: trigger.y + trigger.height - surface.y,
      }[side];
      assert.ok(Math.abs(seam) < 1e-6);
      assert.equal(path.match(/M /g).length, 1);
      assert.doesNotMatch(path + cutout, /NaN|Infinity/);
      if (progress === 1) assert.deepEqual(surface, target);
    }
  });
}

test('physical left and right share the vertical path with both radii transposed', () => {
  const transpose = (box) => ({
    ...box,
    x: box.y,
    y: box.x,
    width: box.height,
    height: box.width,
    rx: box.ry,
    ry: box.rx,
  });
  const rightTrigger = { ...anchor, x: -anchor.width, y: 60 };
  const leftTrigger = { ...anchor, x: target.width, y: 60 };
  for (const p of [0.1, 0.62, 1]) {
    const right = popoverFrame(rightTrigger, target, 'right', p, false);
    const left = popoverFrame(leftTrigger, target, 'left', p, false);
    const bottom = popoverFrame(transpose(rightTrigger), transpose(target), 'bottom', p, false);
    const top = popoverFrame(transpose(leftTrigger), transpose(target), 'top', p, false);
    assert.equal(right.path, bottom.path);
    assert.equal(right.cutout, bottom.cutout);
    assert.equal(left.path, top.path);
    assert.equal(left.cutout, top.cutout);
  }
});

test('subpixel placement rounding can join, while an intentional fractional gap stays open', () => {
  const trigger = { ...anchor, x: -anchor.width - 0.4 };
  for (const progress of [0.2, 0.8, 1]) {
    const attached = popoverFrame(trigger, target, 'right', progress, false);
    const detached = popoverFrame(trigger, target, 'right', progress, true);
    assert.equal(attached.path.match(/M /g).length, 1);
    assert.equal(detached.path.match(/M /g).length, 2);
  }
});
