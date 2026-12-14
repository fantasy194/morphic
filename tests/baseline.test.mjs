import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const slider = readFileSync(new URL('../reference/gooey-slider-demo.html', import.meta.url), 'utf8');
const scripts = html => [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);

test('both standalone demos have syntactically valid inline JavaScript', () => {
  for (const html of [source, slider]) {
    const blocks = scripts(html);
    assert.ok(blocks.length > 0);
    for (const script of blocks) assert.doesNotThrow(() => new vm.Script(script));
  }
});

// Exercise the actual baseline implementations, not a duplicate formula.
// After modularization, replace source extraction with imports from the new core.
const start = source.indexOf('function fillet(');
const end = source.indexOf('function attrs(', start);
assert.ok(start >= 0 && end > start, 'baseline geometry helpers are present');
const geo = vm.runInNewContext(`const fmt=x=>Number(x.toFixed(3)); ${source.slice(start, end)}; ({fillet,threshold})`);
const close = (a,b,tol=1e-7) => assert.ok(Math.abs(a-b)<tol, `${a} != ${b}`);

test('exact fillet returns four tangency points on the original disks', () => {
  const g = geo.fillet(0,0,52,92,0,43,16);
  assert.ok(g && g.neck > 0 && !/NaN|Infinity/.test(g.d));
  const [p1,p2,p3,p4] = g.points;
  close(Math.hypot(p1.x,p1.y),52);
  close(Math.hypot(p4.x,p4.y),52);
  close(Math.hypot(p2.x-92,p2.y),43);
  close(Math.hypot(p3.x-92,p3.y),43);
  close(p1.x,p4.x); close(p1.y,-p4.y);
  close(p2.x,p3.x); close(p2.y,-p3.y);
});

test('fillet separates beyond the geometric cutoff and rejects degenerate inputs', () => {
  const cutoff = geo.threshold(52,43,16);
  assert.ok(geo.fillet(0,0,52,cutoff-0.01,0,43,16));
  assert.equal(geo.fillet(0,0,52,cutoff+0.01,0,43,16),null);
  assert.equal(geo.fillet(0,0,52,0,0,43,16),null);
  assert.equal(geo.fillet(0,0,52,5,0,43,16),null);
  assert.equal(geo.fillet(0,0,52,92,0,43,0),null);
});

test('all eight playground components and both geometry modes are present', () => {
  for (const name of ['LiquidSlider','MagneticButton','GooeyTabs','LiquidMenu','MorphingPopover','GooeyDraggable','MetaballLoader','LiquidTransition']) assert.ok(source.includes(`<h3>${name}</h3>`),name);
  for (const id of ['geomMode','filterMode','theme','reduceSwitch','resetAll']) assert.ok(source.includes(`id="${id}"`),id);
});
