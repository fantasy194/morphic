import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Input, LiquidTokens } from '../dist/index.js';

test('required indicators are visual while native required semantics remain available', () => {
  const input = renderToStaticMarkup(
    createElement(Input, { label: 'Project', required: true, requiredIndicator: 'Required' }),
  );
  assert.match(input, /aria-hidden="true">Required<\/span>/);
  assert.match(input, /required=""/);
  const tokens = renderToStaticMarkup(
    createElement(LiquidTokens, {
      label: 'Numbers',
      required: true,
      requiredIndicator: 'Required',
      value: ['3'],
    }),
  );
  assert.match(tokens, /aria-hidden="true">Required<\/span>/);
  assert.match(tokens, /aria-required="true"/);
  assert.doesNotMatch(tokens, /requiredIndicator=/);
});

test('optional indicators do not appear on fields that are not required', () => {
  for (const Component of [Input, LiquidTokens]) {
    const markup = renderToStaticMarkup(
      createElement(Component, { label: 'Optional', requiredIndicator: 'Required' }),
    );
    assert.doesNotMatch(markup, />Required<\/span>/);
  }
});
