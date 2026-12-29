import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { attribute, elementWithClass } from './ssr-markup.mjs';

const dist = process.env.MORPHIC_TEST_DIST
  ? pathToFileURL(resolve(process.env.MORPHIC_TEST_DIST) + sep)
  : new URL('../dist/', import.meta.url);
const { ErrorState } = await import(new URL('error-state.js', dist));
const { MorphicTable } = await import(new URL('table.js', dist));

test('a regional error supplies a localized title and does not require a retry', () => {
  const html = renderToString(createElement(ErrorState, { language: 'zh', message: '连接失败' }));
  assert.match(html, /role="alert"/);
  assert.match(html, /无法加载/);
  assert.match(html, /连接失败/);
  assert.doesNotMatch(html, /<button/);
});

test('host retry state disables the action and uses custom text', () => {
  const html = renderToString(
    createElement(ErrorState, {
      title: 'No data',
      message: 'Try later',
      onRetry: () => {},
      retrying: true,
      retryLabel: 'Again',
      retryingLabel: 'Working',
      size: 'compact',
    }),
  );
  assert.match(html, /data-size="compact"/);
  assert.match(html, /<button[^>]*disabled=""/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /Working/);
  assert.doesNotMatch(html, />Again</);
});

test('the table composes the same error state and forwards custom copy and busy state', () => {
  const html = renderToString(
    createElement(MorphicTable, {
      label: 'Items',
      rows: [],
      getRowId: (row) => row.id,
      columns: [{ id: 'name', label: 'Name', value: (row) => row.name }],
      error: 'Offline',
      errorTitle: 'List unavailable',
      onRetry: () => {},
      busy: true,
      retryLabel: 'Reload',
      retryingLabel: 'Reloading',
    }),
  );
  const error = elementWithClass(html, 'mp-error-state', 'div');
  assert.equal(attribute(error, 'data-size'), 'compact');
  assert.equal(attribute(error, 'data-slot'), 'error-state');
  assert.match(html, /List unavailable/);
  assert.match(html, /Offline/);
  assert.match(html, /Reloading/);
  assert.match(html, /<button[^>]*disabled=""/);
  const ready = renderToString(
    createElement(MorphicTable, {
      label: 'Items',
      rows: [],
      getRowId: (row) => row.id,
      columns: [{ id: 'name', label: 'Name', value: (row) => row.name }],
      error: 'Offline',
      onRetry: () => {},
      retryLabel: 'Reload',
    }),
  );
  assert.match(ready, />Reload<\/span>/);
});
