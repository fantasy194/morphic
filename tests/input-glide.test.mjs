import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Input, MotionProvider } from '../dist/index.js';
import { glideFrame } from '../dist/primitives/input-glide.js';

test('the glide loops without reversing or changing the center line', () => {
  for (const [width, height] of [
    [78, 48],
    [417.75, 56],
    [3400, 66],
  ]) {
    let previous = -Infinity;
    for (const phase of [0, 0.25, 0.5, 0.75, 0.999]) {
      const { d, origin } = glideFrame(width, height, phase, 1);
      assert.ok(origin > previous);
      previous = origin;
      assert.doesNotMatch(d, /NaN|Infinity|undefined/);
      assert.equal(d.split('A').length, 3);
      assert.ok(d.endsWith('Z'));
      const [top, bottom] = d.split('A');
      const points = (part) =>
        [...part.matchAll(/(?:M|L)([0-9.]+) (-?[0-9.]+)/g)].map(([, x, y]) => [+x, +y]);
      const upper = points(top);
      const lower = points(bottom).reverse();
      assert.ok(upper.length >= 43 && upper.length <= 513);
      assert.equal(lower.length, upper.length - 1);
      lower.forEach(([x, y], i) => {
        assert.equal(x, upper[i][0]);
        assert.ok(Math.abs(y + upper[i][1] - height) < 0.02);
        assert.ok(y >= height && y < height * 1.08);
      });
      if (phase === 0.5) {
        // Rounding adjacent samples to hundredths can give a wide field
        // several equally high points. The crest stays centered as a group.
        const peak = Math.min(...upper.map(([, y]) => y));
        const crest = upper.filter(([, y]) => y === peak);
        assert.ok(Math.abs(crest[0][0] + crest.at(-1)[0] - width) < 0.02);
        assert.ok(peak < -height * 0.07);
      }
    }
    assert.deepEqual(glideFrame(width, height, 0, 1), glideFrame(width, height, 1, 1));
    assert.equal(glideFrame(width, height, 0.15, 0).d, glideFrame(width, height, 0.85, 0).d);
  }
});

test('loading keeps native form controls and action ownership during SSR', () => {
  const render = (loading) =>
    renderToStaticMarkup(
      createElement(Input, {
        label: 'Find fixtures',
        name: 'query',
        defaultValue: 'Pending text',
        'aria-busy': false,
        loading,
        endAction: { label: 'Cancel request', icon: 'Stop', onClick() {} },
      }),
    );
  const idle = render(false);
  assert.match(idle, /aria-busy="false"/);
  assert.doesNotMatch(idle, /data-mp-(glide|loading)/);
  for (const loading of [true, { period: 1.5, paused: true }, { dots: false, period: Infinity }]) {
    const html = render(loading);
    const native = html.match(/<input\b[^>]*>/g);
    assert.equal(native.length, 1);
    assert.match(native[0], /aria-busy="true"/);
    assert.match(native[0], /name="query"/);
    assert.match(native[0], /value="Pending text"/);
    assert.doesNotMatch(native[0], /\b(loading|dots|period|paused|disabled|readOnly|aria-invalid)=/);
    assert.match(html, /<button[^>]*aria-label="Cancel request"/);
    assert.match(html, /data-mp-glide-wave/);
    assert.equal(html.includes('data-mp-glide-dots'), loading.dots !== false);
  }
});

test('trails respect label and help text, with unique SVG references across fields', () => {
  const field = (props) => createElement(Input, { loading: true, label: 'Job', ...props });
  const html = renderToStaticMarkup(
    createElement(
      MotionProvider,
      { reducedMotion: true },
      createElement(
        Fragment,
        null,
        field({ hideLabel: true }),
        field({}),
        field({ hint: 'Keep this legible' }),
      ),
    ),
  );
  assert.equal(html.match(/data-mp-glide-wave/g).length, 3);
  assert.equal(html.match(/data-mp-glide-dots/g).length, 2);
  assert.equal(html.match(/href="#mp-glide-[^"]+-band"/g).length, 3);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, id] of html.matchAll(/(?:href="#|url\(#)(mp-glide-[^")]+)/g)) assert.ok(ids.includes(id), id);
});
