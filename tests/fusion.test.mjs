import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FusionPair, MotionProvider } from '@fantasy194/morphic';
import { fillet, materialDefaults, threshold } from '@fantasy194/morphic/core';

const pair = { x1: 30, y1: 35, r1: 26, x2: 78, y2: 40, r2: 16, radius: 13 };
const paint = (props = {}, settings = {}) =>
  renderToStaticMarkup(h(MotionProvider, settings, h('svg', null, h(FusionPair, { ...pair, ...props }))));
const softness = (markup) => Number(markup.match(/stdDeviation="([0-9.]+)"/)?.[1] ?? 0);

test('joint softness changes only paint and the path matches the analytic fillet', () => {
  const { x1, y1, r1, x2, y2, r2, radius } = pair;
  const path = fillet(x1, y1, r1, x2, y2, r2, radius).d;
  const crisp = paint({}, { fusionBlur: 0 });
  const soft = paint();
  assert.equal(materialDefaults.fusionBlur, 4);
  for (const scene of [crisp, soft]) {
    assert.ok(scene.includes(path));
    assert.match(scene, /data-mp-fusion="joined"/);
    assert.match(scene, /pointer-events="none"/);
  }
  assert.doesNotMatch(crisp, /filter|mask|data-mp-seam/);
  assert.ok(softness(soft) > 0);
  assert.equal(softness(paint({ fusionBlur: 0 }, { fusionBlur: 10 })), 0);
  assert.equal(softness(paint({}, { fusionBlur: -5 })), 0);
  assert.equal(softness(paint({ fusionBlur: 80 })), softness(paint({ fusionBlur: 10 })));
  assert.equal(softness(paint({ fusionBlur: NaN })), softness(soft));
});

test('an approaching pair softens near detachment and clears the seam outside its range', () => {
  const { x1, y1, r1, r2, radius } = pair;
  const cutoff = threshold(r1, r2, radius);
  const at = (d) => paint({ x2: x1 + d, y2: y1 });
  const edge = at(cutoff - 0.1);
  const detached = at(cutoff + 0.1);
  assert.ok(softness(edge) > softness(at(32)));
  assert.match(edge, /data-mp-bridge/);
  assert.doesNotMatch(detached, /data-mp-bridge/);
  assert.match(detached, /data-mp-fusion="apart"/);
  assert.doesNotMatch(at(cutoff + 20), /data-mp-seam/);
  assert.match(at(0), /data-mp-fusion="joined"/);
  assert.doesNotMatch(at(0), /data-mp-seam|data-mp-bridge|NaN|Infinity/);
  assert.doesNotMatch(paint({ x1: NaN }), /circle|data-mp-fusion/);
});

test('multiple pairs have independent paint servers and never filter their labels', () => {
  const result = renderToStaticMarkup(
    h('svg', null, h(FusionPair, pair), h(FusionPair, { ...pair, y1: 65, y2: 70 }), h('text', null, 'Ready')),
  );
  const ids = Array.from(result.matchAll(/ id="([^"]+)"/g), (m) => m[1]);
  assert.ok(ids.length > 0);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, id] of result.matchAll(/(?:url\(#|href="#)([a-zA-Z0-9_-]+)/g)) assert.ok(ids.includes(id));
  assert.match(result, /<\/g><text>Ready<\/text><\/svg>$/);
});
