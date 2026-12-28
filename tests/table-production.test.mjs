import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const dist = process.env.MORPHIC_TEST_DIST
  ? pathToFileURL(resolve(process.env.MORPHIC_TEST_DIST) + sep)
  : new URL('../dist/', import.meta.url);
const { indexTable, normalizePageSize, viewManualTable } = await import(new URL('table-model.js', dist));
const { MorphicTable } = await import(new URL('table.js', dist));
const { getRowActivationProps, MorphicPagination, MorphicSortButton } = await import(
  new URL('table-parts.js', dist)
);

const rows = [
  { id: 'six', title: 'Zebra', team: 'a' },
  { id: 'seven', title: 'Apple', team: 'b' },
  { id: 'eight', title: 'Beta', team: 'a' },
];
const columns = [
  { id: 'title', label: 'Title', value: (row) => row.title },
  { id: 'team', label: 'Team', value: (row) => row.team, filterable: true, groupable: true },
];
const view = {
  query: 'does not match',
  filters: { team: ['b'] },
  sort: { column: 'title', direction: 'asc' },
  page: 2,
  groupBy: null,
  columnOrder: [],
};
const getRowId = (row) => row.id;
const data = indexTable(rows, getRowId, columns);
const ids = (result) => result.groups.flatMap((group) => group.records.map((record) => record.id));

test('manual pages use the supplied rows in order without repeating server operations', () => {
  const result = viewManualTable(data, view, 3, { total: 8, quickCounts: { a: 4, b: 4 }, quickTotal: 8 });
  assert.deepEqual(ids(result), ['six', 'seven', 'eight']);
  assert.deepEqual([result.page, result.pageCount, result.start, result.end, result.total], [2, 3, 3, 6, 8]);
  assert.equal(result.quickCounts.get('a'), 4);
  assert.equal(result.quickTotal, 8);
  assert.equal(viewManualTable(data, view, 3, { total: 8 }).quickTotal, undefined);
  assert.equal(normalizePageSize(0), 1);
  assert.equal(normalizePageSize(Infinity), 8);
});

test('manual group totals distinguish a page count from a supplied complete count', () => {
  const grouped = { ...view, groupBy: 'team' };
  const partial = viewManualTable(data, grouped, 3, { total: 8 });
  assert.deepEqual(
    partial.groups.map(({ key, count, countScope }) => [key, count, countScope]),
    [
      ['a', 2, 'page'],
      ['b', 1, 'page'],
    ],
  );
  const full = viewManualTable(data, grouped, 3, { total: 8, groupCounts: { a: 5, b: 3 } });
  assert.deepEqual(
    full.groups.map(({ key, count, countScope }) => [key, count, countScope]),
    [
      ['a', 5, 'all'],
      ['b', 3, 'all'],
    ],
  );
  assert.equal(
    viewManualTable(data, grouped, 3, { total: 8, groupCounts: { a: 1 } }).groups[0].countScope,
    'page',
  );
});

test('busy retains rows, blocking loading replaces them, and error offers retry', () => {
  const props = { label: 'Items', rows, columns, getRowId };
  const busy = renderToString(createElement(MorphicTable, { ...props, busy: true }));
  assert.match(busy, /aria-busy="true"/);
  assert.match(busy, /Updating rows/);
  assert.match(busy, /data-row-id="six"/);
  const loading = renderToString(createElement(MorphicTable, { ...props, loading: true }));
  assert.match(loading, /Loading rows/);
  assert.doesNotMatch(loading, /data-row-id="six"/);
  const error = renderToString(createElement(MorphicTable, { ...props, error: 'Failed', onRetry: () => {} }));
  assert.match(error, /role="alert"/);
  assert.match(error, />Failed<\/div>/);
  assert.match(error, />Retry<\/span>/);
});

test('cross-page batch actions need all selected row objects, including a supplied cache', () => {
  const props = {
    label: 'Items',
    rows: [rows[1]],
    columns,
    getRowId,
    view: { ...view, query: '', filters: {} },
    manual: { total: 8 },
    selectedIds: ['six', 'seven'],
    actions: [{ id: 'review', label: 'Review selected', scope: 'selection', onSelect: () => {} }],
  };
  const without = renderToString(createElement(MorphicTable, props));
  assert.match(without, /disabled=""[^>]*>Review selected/);
  const withCache = renderToString(createElement(MorphicTable, { ...props, selectedRows: [rows[0]] }));
  assert.doesNotMatch(withCache, /disabled=""[^>]*>Review selected/);
  assert.match(withCache, />Review selected<\/button>/);
  assert.throws(
    () => renderToString(createElement(MorphicTable, { ...props, selectedRows: [rows[0], rows[0]] })),
    /unique ID for each cached selected row/,
  );
});

test('standalone pagination offers a labelled size selector and respects disabled', () => {
  const html = renderToString(
    createElement(MorphicPagination, {
      page: 1,
      pageCount: 3,
      onPageChange: () => {},
      pageSize: 5,
      pageSizes: [10, 5, 5, -1],
      onPageSizeChange: () => {},
      disabled: true,
    }),
  );
  assert.match(html, /Rows per page/);
  assert.match(html, /5 \/ page/);
  assert.match(html, /disabled=""/);
});

test('standalone sort action retains a native button and header-owned sort semantics', () => {
  const html = renderToString(
    createElement(
      'table',
      { 'aria-label': 'Collections' },
      createElement(
        'thead',
        null,
        createElement(
          'tr',
          null,
          createElement(
            'th',
            { scope: 'col', 'aria-sort': 'ascending' },
            createElement(MorphicSortButton, { direction: 'asc', disabled: true }, 'Name'),
          ),
        ),
      ),
    ),
  );
  assert.match(html, /<th scope="col" aria-sort="ascending">/);
  assert.match(html, /<button[^>]*disabled=""[^>]*data-direction="asc"/);
  assert.match(html, /<span>Name<\/span>/);
  assert.match(html, /aria-hidden="true"/);
});

test('native row activation exposes keyboard instructions, disabled state and propagates callback errors', () => {
  const row = {};
  const failure = new Error('activation failed');
  const props = getRowActivationProps(() => {
    throw failure;
  });
  assert.equal(props.tabIndex, 0);
  assert.equal(props['aria-description'], 'Press Enter or Space to activate');
  let prevented = false;
  assert.throws(
    () =>
      props.onKeyDown({
        currentTarget: row,
        target: row,
        key: 'Enter',
        defaultPrevented: false,
        nativeEvent: { isComposing: false },
        preventDefault() {
          prevented = true;
        },
      }),
    (error) => error === failure,
  );
  assert.equal(prevented, true);
  const disabled = getRowActivationProps(() => {}, { language: 'zh', disabled: true });
  assert.equal(disabled.tabIndex, -1);
  assert.equal(disabled['aria-disabled'], true);
  assert.equal(disabled['aria-description'], undefined);
  const chinese = getRowActivationProps(() => {}, { language: 'zh', description: '打开详情' });
  assert.equal(chinese['aria-description'], '打开详情');
});
