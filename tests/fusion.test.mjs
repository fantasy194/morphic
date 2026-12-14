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

test('only the analytic bridge is filtered with tight bounds, including diagonal joints', () => {
  const scenes = [
    pair,
    { x1: 0, y1: 0, r1: 52, x2: 102, y2: 0, r2: 43, radius: 16 },
    { x1: 90, y1: 65, r1: 17, x2: 60, y2: 32, r2: 29, radius: 12 },
    { x1: 32, y1: 12, r1: 22, x2: 32, y2: 61, r2: 22, radius: 17 },
  ];
  for (const scene of scenes) {
    const { x1, y1, r1, x2, y2, r2, radius } = scene;
    const filleted = fillet(x1, y1, r1, x2, y2, r2, radius);
    const markup = paint(scene, { fusionBlur: 10 });
    const sigma = softness(markup);
    assert.match(markup, /<feFuncA type="table"/);
    assert.doesNotMatch(markup, /<mask|<use|Gradient|<circle[^>]+filter=/);
    assert.equal(markup.match(/<path /g)?.length, 1);
    assert.match(markup, /<path data-mp-bridge="" [^>]*filter="url\(#mp-joint-/);
    assert.ok(markup.includes(filleted.d));
    const filter = markup.match(/<filter [^>]*>/)[0];
    const read = (name) => Number(filter.match(new RegExp(name + '="([^"]+)"'))[1]);
    for (const [axis, size] of [
      ['x', 'width'],
      ['y', 'height'],
    ]) {
      const coords = filleted.points.map((p) => p[axis]);
      const padding = sigma * 4 + 1;
      assert.ok(Math.abs(Math.min(...coords) - read(axis) - padding) < 1e-5);
      assert.ok(Math.abs(read(axis) + read(size) - Math.max(...coords) - padding) < 1e-5);
    }
  }
});

test('a thin neck backs its hidden chords inside the disks, leaving both visible arcs unchanged', () => {
  const thin = { x1: 0, y1: 0, r1: 52, x2: 100, y2: 0, r2: 43, radius: 3 };
  const arc = fillet(0, 0, 52, 100, 0, 43, 3).d;
  const path = (blur) => paint(thin, { fusionBlur: blur }).match(/<path [^>]*d="([^"]*)"/)[1];
  assert.equal(path(0), arc);
  for (const blur of [4, 10]) {
    const d = path(blur);
    assert.ok(d.startsWith(arc));
    const backing = d.slice(arc.length).trim().split(' Z').filter(Boolean);
    assert.equal(backing.length, 2);
    for (const [index, polygon] of backing.entries()) {
      const [cx, radius] = index === 0 ? [100, 43] : [0, 52];
      const points = [...polygon.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)];
      assert.equal(points.length, 4);
      for (const [, x, y] of points) assert.ok(Math.hypot(Number(x) - cx, Number(y)) <= radius + 0.001);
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
