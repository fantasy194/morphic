import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { MorphicTable, MorphicContextMenu, MorphicFilter } from '../dist/index.js';
import { indexTable, orderedColumns, selectedAfter, updateFilter, viewTable } from '../dist/components/data/table/table-model.js';

const rows = [
  { id: 'a', title: 'Task 10', points: 2, team: 'qa', status: 'ready' },
  { id: 'b', title: 'Task 2', points: 18, team: 'dev', status: 'doing' },
  { id: 'c', title: 'Task 1', points: 3, team: 'qa', status: 'doing' },
  { id: 'd', title: 'Write copy', points: 10, team: 'copy', status: 'ready' },
  { id: 'e', title: 'Review UI', points: 2, team: 'qa', status: 'doing' },
];
const key = (row) => row.id;
const columns = [
  { id: 'title', label: 'Title', value: (r) => r.title },
  { id: 'points', label: 'Points', value: (r) => r.points },
  { id: 'status', label: 'Status', value: (r) => r.status, filterable: true, groupable: true },
  {
    id: 'team',
    label: 'Team',
    value: (r) => r.team,
    filterable: true,
    groupable: true,
    choices: [
      { value: 'qa', label: '测试组' },
      { value: 'copy', label: 'Writers' },
    ],
  },
];
const view = { page: 1, filters: {}, query: '', sort: null, columnOrder: [], groupBy: null };
const table = indexTable(rows, key, columns);
const render = (patch = {}, limit = 8, data = table) =>
  viewTable(data, { ...view, ...patch }, limit, 'status', 'en');
const ids = (result) => result.groups.flatMap((g) => g.records.map((r) => r.id));

test('row and column identity is unique, stable and independent of the visible order', () => {
  assert.throws(() => indexTable([rows[0], rows[0]], key, columns), /unique ID/);
  assert.throws(() => indexTable([{ id: '' }], key, columns), /unique ID/);
  assert.throws(() => indexTable(rows, key, [columns[1], columns[1]]), /unique column/);
  assert.throws(() => indexTable(rows, key, []), /unique column/);
  assert.deepEqual(
    orderedColumns(table.byId, ['team', 'old', 'team', 'title']).map((c) => c.id),
    ['team', 'title', 'points', 'status'],
  );
  assert.deepEqual(ids(render({ columnOrder: ['status', 'team'] })), rows.map(key));
});

test('search uses IDs, raw values and localized labels with AND between search words', () => {
  assert.deepEqual(ids(render({ query: '  测试组   task  ' })), ['a', 'c']);
  assert.deepEqual(ids(render({ query: 'QA  review' })), ['e']);
  assert.deepEqual(ids(render({ query: 'WRITERS Me' })), []);
  assert.deepEqual(ids(render({ query: 'd Writers' })), ['d']);
  assert.deepEqual(ids(render({ filters: { team: ['copy', 'qa'], status: ['ready'] } })), ['a', 'd']);
  assert.deepEqual(ids(render({ filters: { unrelated: ['foo'], title: ['Task 2'] } })), rows.map(key));
});

test('quick counts honor the search and other filters, independent of the active quick value', () => {
  const current = render({ filters: { team: ['qa'], status: ['doing'] }, query: 'Task' });
  assert.deepEqual(ids(current), ['c']);
  assert.equal(current.quickTotal, 2);
  assert.equal(current.quickCounts.get('ready'), 1);
  assert.equal(current.quickCounts.get('doing'), 1);
  assert.equal(current.total, 1);
  const none = render({ page: 99, query: 'unknown task' });
  assert.deepEqual([none.page, none.pageCount, none.start, none.end, none.total], [1, 1, 0, 0, 0]);
});

test('sorting is stable and numeric, supports natural string order and custom orders', () => {
  const snapshot = JSON.stringify(rows);
  const sort = (column, direction = 'asc') => ({ sort: { column, direction } });
  assert.deepEqual(ids(render(sort('points'))), ['a', 'e', 'c', 'd', 'b']);
  assert.deepEqual(ids(render(sort('points', 'desc'))), ['b', 'd', 'c', 'a', 'e']);
  assert.deepEqual(ids(render(sort('title'))).slice(1, 4), ['c', 'b', 'a']);
  const custom = indexTable(rows, key, [{ ...columns[1], compare: (a, b) => b.points - a.points }]);
  assert.deepEqual(ids(render(sort('points'), 8, custom)), ['b', 'd', 'c', 'a', 'e']);
  assert.equal(JSON.stringify(rows), snapshot);
});

test('page bounds and group headers follow data rows across a split group', () => {
  const first = render({ groupBy: 'team' }, 2);
  const second = render({ groupBy: 'team', page: 2 }, 2);
  assert.deepEqual(ids(first), ['a', 'c']);
  assert.equal(first.groups[0].count, 3);
  assert.equal(first.groups[0].label, '测试组');
  assert.deepEqual(
    second.groups.map((g) => [g.key, g.count]),
    [
      ['qa', 3],
      ['dev', 1],
    ],
  );
  assert.deepEqual(ids(second), ['e', 'b']);
  assert.deepEqual(ids(render({ groupBy: 'team', page: 999 }, 2)), ['d']);
  assert.deepEqual(ids(render({ page: NaN }, 0)), ['a']);
  assert.equal(render({ groupBy: 'title' }).groupKey, null);
  assert.equal(render({}, Infinity).end, 5);
});

test('selection and filter updates preserve unrelated values, including special IDs', () => {
  const previous = Object.freeze(['e', 'b']);
  assert.deepEqual(selectedAfter(previous, ['b', 'c', 'c'], true), ['e', 'b', 'c']);
  assert.deepEqual(selectedAfter(previous, ['b', 'c'], false), ['e']);
  const initial = Object.freeze({ team: ['qa'] });
  const next = updateFilter(initial, '__proto__', ['a', 'a', 'b']);
  assert.ok(Object.hasOwn(next, '__proto__'));
  assert.deepEqual(next['__proto__'], ['a', 'b']);
  assert.deepEqual(updateFilter(next, '__proto__', []), initial);
  assert.equal(Object.hasOwn(initial, '__proto__'), false);
});

test('SSR emits a native table with a labelled selection, one body per group and reusable typed exports', () => {
  const markup = renderToString(
    createElement(MorphicTable, {
      label: 'Tasks',
      columns,
      rows,
      getRowId: key,
      defaultView: { groupBy: 'team', page: 2 },
      pageSize: 2,
      defaultSelectedIds: ['b', 'obsolete'],
    }),
  );
  assert.match(markup, /<table[^>]+aria-label="Tasks"/);
  assert.match(markup, /aria-label="Select b"/);
  assert.equal((markup.match(/<tbody/g) ?? []).length, 2);
  assert.equal((markup.match(/data-row-id=/g) ?? []).length, 2);
  assert.match(markup, /scope="rowgroup"/);
  assert.doesNotMatch(markup, /NaN|Infinity|obsolete/);
});

test('ambiguous action and filter ids never silently target a different item', () => {
  for (const id of ['duplicate', '', ' ']) {
    const actions = [
      { id: 'duplicate', label: 'Archive', destructive: true, onSelect: () => {} },
      { id, label: 'Preview', onSelect: () => {} },
    ];
    assert.throws(
      () =>
        renderToString(
          createElement(MorphicTable, { label: 'Tasks', columns, rows, getRowId: key, actions }),
        ),
      /unique action IDs/,
    );
    assert.throws(
      () => renderToString(createElement(MorphicContextMenu, { label: 'Task', actions, onAction: () => {} })),
      /unique action IDs/,
    );
    assert.throws(
      () =>
        renderToString(createElement(MorphicFilter, { label: 'Tags', items: actions, onRemove: () => {} })),
      /unique filter IDs/,
    );
  }
});
