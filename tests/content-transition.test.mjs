import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ContentTransition } from '../dist/index.js';

test('the first server render exposes the supplied content without an arrival cue', () => {
  const markup = renderToStaticMarkup(
    React.createElement(
      ContentTransition,
      { viewKey: 'notes', order: 0 },
      React.createElement('input', { 'aria-label': 'Draft', defaultValue: 'Keep me' }),
    ),
  );
  assert.match(markup, /aria-label="Draft"/);
  assert.match(markup, /value="Keep me"/);
  assert.doesNotMatch(markup, /data-direction=/);
});
