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

test('the soft band stays inside the projected neck tangencies, including diagonal joints', () => {
  const scenes = [
    pair,
    { x1: 0, y1: 0, r1: 52, x2: 102, y2: 0, r2: 43, radius: 16 },
    { x1: 90, y1: 65, r1: 17, x2: 60, y2: 32, r2: 29, radius: 12 },
    { x1: 32, y1: 12, r1: 22, x2: 32, y2: 61, r2: 22, radius: 17 },
  ];
  for (const scene of scenes) {
    const { x1, y1, r1, x2, y2, r2, radius } = scene;
    const d = Math.hypot(x2 - x1, y2 - y1);
    const ux = (x2 - x1) / d,
      uy = (y2 - y1) / d;
    const project = ({ x, y }) => (x - x1) * ux + (y - y1) * uy;
    const [a, b] = fillet(x1, y1, r1, x2, y2, r2, radius).points.map(project);
    const markup = paint(scene, { fusionBlur: 10 });
    assert.match(markup, /<feFuncA type="table"/);
    const gradients = [...markup.matchAll(/<linearGradient [^>]+>/g)];
    assert.equal(gradients.length, 2);
    for (const [gradient] of gradients) {
      const read = (name) => Number(gradient.match(new RegExp(name + '="([^"]+)"'))[1]);
      const start = project({ x: read('x1'), y: read('y1') });
      const end = project({ x: read('x2'), y: read('y2') });
      assert.ok(start >= a - 1e-6 && end <= b + 1e-6 && end > start);
      assert.ok(Math.abs(start + end - a - b) < 1e-6);
    }
  }
});

test('containment leaves one solid disk and separation restores two unfiltered outlines', () => {
  for (const [r1, r2, offset] of [
    [17, 17, 0],
    [27, 12, 6],
    [15, 22, 7],
  ]) {
    const scene = paint({ x1: 0, y1: 0, x2: offset, y2: 0, r1, r2 });
    assert.equal(scene.match(/<circle/g)?.length, 1);
    assert.match(scene, new RegExp(' r="' + Math.max(r1, r2) + '"'));
    assert.doesNotMatch(scene, /<filter|<mask|data-mp-bridge/);
  }
  const apart = paint({ x2: pair.x1 + threshold(pair.r1, pair.r2, pair.radius) + 0.1 });
  assert.equal(apart.match(/<circle/g)?.length, 2);
  assert.doesNotMatch(apart, /<filter|<mask|data-mp-bridge/);
});
