import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Accordion, Button, Checkbox, Input, MagneticButton, MotionProvider } from '@fantasy194/morphic';

function render(superellipse) {
  return renderToStaticMarkup(
    createElement(
      MotionProvider,
      { superellipse },
      createElement(
        'div',
        null,
        createElement(Input, {
          label: 'SSR input',
          defaultValue: 'ready',
          style: { borderRadius: 19, color: 'red' },
        }),
        createElement(Button, null, 'Action'),
        createElement(MagneticButton, null, 'Attract'),
        createElement(Checkbox, { label: 'Choice' }),
        createElement(Accordion, {
          headingLevel: 2,
          items: [{ value: 'one', title: 'Section', content: 'Details' }],
        }),
      ),
    ),
  );
}

test('server rendering exposes default and configured corner values', () => {
  const initial = render(undefined);
  assert.equal((initial.match(/--mp-corner-k:1\.584962500721156/g) ?? []).length, 5);
  const configured = render(5);
  assert.equal((configured.match(/--mp-corner-k:2\.321928094887362/g) ?? []).length, 5);
  assert.equal((configured.match(/--mp-corner-scale:0\.4/g) ?? []).length, 5);
  assert.match(configured, /border-radius:19px;color:red/);
  assert.match(configured, /value="ready"/);
  assert.match(configured, />Section<\/span>/);
});

test('an explicit circular radius stays round and a square button is not inferred to be circular', () => {
  const round = renderToStaticMarkup(createElement(Button, { style: { borderRadius: '50%' } }, '+'));
  assert.match(round, /data-mp-round=""/);
  const square = renderToStaticMarkup(createElement(Button, { style: { width: 44, height: 44 } }, '+'));
  assert.doesNotMatch(square, /data-mp-round/);
});

test('nested providers clamp finite exponents, inherit invalid values and leave siblings untouched', () => {
  const child = (superellipse) =>
    createElement(MotionProvider, { superellipse }, createElement(Input, { label: 'Child' }));
  const result = renderToStaticMarkup(
    createElement(
      MotionProvider,
      { superellipse: 3.5 },
      child(-1),
      child(20),
      child(Number.NaN),
      child(Infinity),
      child(undefined),
      createElement(Input, { label: 'Sibling' }),
    ),
  );
  const exponents = Array.from(result.matchAll(/--mp-corner-k:([\d.]+)/g), ([, k]) => 2 ** Number(k));
  assert.deepEqual(
    exponents.map((n) => Number(n.toFixed(6))),
    [2, 5, 3.5, 3.5, 3.5, 3.5],
  );
});
