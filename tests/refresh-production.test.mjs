import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RefreshControl } from '@fantasy194/morphic';

test('refresh server output exposes confirmed status without starting a countdown', () => {
  const html = renderToStaticMarkup(
    createElement(RefreshControl, {
      onRefresh() {},
      lastSuccessAt: Date.UTC(2025, 0, 2, 3, 4),
      error: 'Offline',
      nextRefreshAt: Date.UTC(2025, 0, 2, 3, 5),
    }),
  );
  assert.match(html, /Refresh failed: Offline/);
  assert.match(html, /Last successful update/);
  assert.match(html, /2025-01-02T03:04:00\.000Z/);
  assert.match(html, /aria-label="Retry refresh"/);
  assert.doesNotMatch(html, /Retry in/);
});

test('busy and paused states preserve distinct action availability', () => {
  const pending = renderToStaticMarkup(createElement(RefreshControl, { onRefresh() {}, pending: true }));
  assert.match(pending, /Refreshing…/);
  assert.match(pending, /aria-busy="true"/);
  assert.match(pending, /disabled=""/);
  const paused = renderToStaticMarkup(createElement(RefreshControl, { onRefresh() {}, paused: true }));
  assert.match(paused, /Auto refresh paused/);
  assert.doesNotMatch(paused, /disabled=""/);
  const inactive = renderToStaticMarkup(createElement(RefreshControl, { onRefresh() {}, active: false }));
  assert.match(inactive, /disabled=""/);
  const invalid = renderToStaticMarkup(
    createElement(RefreshControl, { onRefresh() {}, lastSuccessAt: NaN, nextRefreshAt: NaN }),
  );
  assert.match(invalid, /Not refreshed yet/);
});
