import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LiquidSlider, Slider } from '../dist/index.js';

test('both slider appearances render the same native range attributes on the server', () => {
  for (const magneticStop of [false, true]) {
    const markup = renderToStaticMarkup(
      React.createElement(Slider, {
        label: 'Priority',
        id: 'priority',
        magneticStop,
        defaultValue: 7,
        min: 0,
        max: 10,
        step: 3,
        'aria-invalid': 'true',
        'data-testid': 'range',
        title: 'Priority range',
        required: true,
      }),
    );
    const input = markup.match(/<input\b[^>]*>/)?.[0];
    assert.ok(input, 'Both appearances must contain a native range input');
    for (const attribute of [
      'type="range"',
      'id="priority"',
      'aria-invalid="true"',
      'data-testid="range"',
      'title="Priority range"',
      'required=""',
      'value="6"',
      'max="10"',
    ]) {
      assert.ok(input.includes(attribute), attribute + ' is absent from ' + input);
    }
  }
});

test('legacy liquid slider retains its historical default', () => {
  const markup = renderToStaticMarkup(React.createElement(LiquidSlider, { label: 'Legacy' }));
  assert.match(markup, /value="55"/);
});
