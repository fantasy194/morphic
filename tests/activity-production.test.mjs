import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ActivityProvider, RefreshControl, usePageActivity } from '@fantasy194/morphic';

function Probe({ name } = {}) {
  return createElement(
    'span',
    name ? { 'data-testid': name } : null,
    usePageActivity() ? 'active' : 'inactive',
  );
}

test('server output composes nested activity and assumes a visible document', () => {
  assert.equal(renderToStaticMarkup(createElement(Probe)), '<span>active</span>');
  assert.equal(
    renderToStaticMarkup(createElement(Probe, { name: 'hydration' })),
    '<span data-testid="hydration">active</span>',
  );
  const nested = renderToStaticMarkup(
    createElement(
      ActivityProvider,
      { active: false },
      createElement(ActivityProvider, { active: true }, createElement(Probe)),
    ),
  );
  assert.equal(nested, '<span>inactive</span>');
  const child = renderToStaticMarkup(
    createElement(
      ActivityProvider,
      { active: true },
      createElement(ActivityProvider, { active: false }, createElement(Probe)),
    ),
  );
  assert.equal(child, '<span>inactive</span>');
  const allActive = renderToStaticMarkup(
    createElement(
      ActivityProvider,
      { active: true },
      createElement(ActivityProvider, { active: true }, createElement(Probe)),
    ),
  );
  assert.equal(allActive, '<span>active</span>');
});

test('inactive server-rendered region disables refresh without hiding its content', () => {
  const html = renderToStaticMarkup(
    createElement(ActivityProvider, { active: false }, createElement(RefreshControl, { onRefresh() {} })),
  );
  assert.match(html, /Auto refresh paused/);
  assert.match(html, /aria-label="Refresh"/);
  assert.match(html, /disabled=""/);
});
