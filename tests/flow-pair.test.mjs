import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FusionField, MotionProvider } from '../dist/index.js';
import { fillet } from '../dist/core/index.js';
const render = (props) =>
  renderToStaticMarkup(
    h(MotionProvider, { reducedMotion: true }, h(FusionField, { label: 'Distance', ...props })),
  );
const grips = (markup) => (markup.match(/data-mp-fusion-grip/g) ?? []).length;

test('existing FusionField callers retain the published minimum of 34', () => {
  const markup = render({ value: 0 });
  assert.match(markup, /aria-valuemin="34"/);
  assert.match(markup, /aria-valuenow="34"/);
  assert.equal(grips(markup), 2);
  assert.match(markup, /data-mp-bridge/);
});

test('opt-in zero distance paints one disk and one grip in both renderers', () => {
  for (const renderer of ['geometry', 'filter']) {
    const markup = render({ value: 0, minDistance: 0, renderer, showFields: true });
    assert.match(markup, /aria-valuemin="0"/);
    assert.match(markup, /aria-valuenow="0"/);
    assert.equal(grips(markup), 1);
    assert.equal((markup.match(/<circle cx="181\.5" cy="79" r="52"/g) ?? []).length, 1);
    assert.doesNotMatch(markup, /NaN|Infinity|data-mp-bridge/);
    assert.equal((markup.match(/class="mp-fusion-field__orbits"/g) ?? []).length, 1);
    const orbit = markup.match(/class="mp-fusion-field__orbits"[^>]*>(.*?)<\/g>/s)?.[1] ?? '';
    assert.equal((orbit.match(/<circle/g) ?? []).length, 1);
    if (renderer === 'filter') {
      const paint = markup.match(/<g fill="[^"]+" filter="[^"]+">(.*?)<\/g>/s)?.[1] ?? '';
      assert.equal((paint.match(/<circle/g) ?? []).length, 1);
      assert.doesNotMatch(paint, /mp-icon|data-mp-fusion-grip/);
    }
  }
});

test('contained disks stay circular and the second grip returns as they separate', () => {
  for (const value of [0, 1, 5, 9]) {
    const markup = render({ value, minDistance: 0 });
    assert.equal(grips(markup), 1, `one grip at ${value}`);
    assert.doesNotMatch(markup, /data-mp-bridge|NaN|Infinity/);
  }
  for (const value of [10, 20, 34, 102]) {
    const markup = render({ value, minDistance: 0 });
    assert.equal(grips(markup), 2, `two grips at ${value}`);
    assert.match(markup, /data-mp-bridge/);
    assert.doesNotMatch(markup, /NaN|Infinity/);
  }
});

test('the readout distinguishes disk overlap from the liquid connection', () => {
  for (const renderer of ['geometry', 'filter']) {
    for (const [value, expected] of [
      [0, 'full'],
      [9, 'full'],
      [10, 'partial'],
      [94, 'partial'],
      [95, 'none'],
      [215, 'none'],
    ]) {
      let reading;
      render({
        renderer,
        value,
        minDistance: 0,
        children: (frame) => {
          reading = frame;
          return null;
        },
      });
      assert.equal(reading.distance, value);
      assert.equal(reading.overlap, expected);
      if (renderer === 'filter' || expected === 'full' || value === 215) assert.equal(reading.neck, null);
      else assert.ok(reading.neck > 0);
    }
  }
});

test('the optional lower bound is finite, clamped and reflected in ARIA', () => {
  for (const [minDistance, expected] of [
    [-5, 0],
    [12, 12],
    [400, 215],
    [Number.NaN, 34],
  ]) {
    const markup = render({ value: 0, minDistance });
    assert.match(markup, new RegExp(`aria-valuemin="${expected}"`));
    assert.match(markup, new RegExp(`aria-valuenow="${expected}"`));
  }
});

test('normal distances keep the exact analytic fillet at extreme radii', () => {
  for (const radius of [3, 16, 36]) {
    for (const distance of [34, 102]) {
      const expected = fillet(181.5 - distance / 2, 79, 52, 181.5 + distance / 2, 79, 43, radius);
      const markup = renderToStaticMarkup(
        h(
          MotionProvider,
          { reducedMotion: true, radius, fusionBlur: 0 },
          h(FusionField, { label: 'Distance', minDistance: 0, value: distance }),
        ),
      );
      if (expected) {
        assert.ok(
          markup.includes(`data-mp-bridge="" d="${expected.d}"`),
          `radius ${radius}, distance ${distance}`,
        );
      } else {
        assert.doesNotMatch(markup, /data-mp-bridge/);
      }
      assert.doesNotMatch(markup, /NaN|Infinity/);
    }
  }
});
