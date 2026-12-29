import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const dist = process.env.MORPHIC_TEST_DIST
  ? pathToFileURL(resolve(process.env.MORPHIC_TEST_DIST) + sep)
  : new URL('../dist/', import.meta.url);
const { MorphicTable } = await import(new URL('table.js', dist));
const { MorphicChart } = await import(new URL('chart.js', dist));
const { MorphicTimeline } = await import(new URL('timeline.js', dist));
const { MorphicProgress, MorphicSortButton } = await import(new URL('table-parts.js', dist));
const { MorphicCheckbox } = await import(new URL('table-selection.js', dist));

test('table slots preserve semantic rows, selection and density', () => {
  const props = {
    label: 'Items',
    rows: [{ id: 'a', title: 'Alpha' }],
    getRowId: (row) => row.id,
    columns: [{ id: 'title', label: 'Title', value: (row) => row.title }],
    selectable: true,
    selectedIds: ['a'],
    onSelectionChange() {},
  };
  for (const [density, height] of [
    ['default', '54px'],
    ['compact', '42px'],
  ]) {
    const html = renderToStaticMarkup(createElement(MorphicTable, { ...props, density }));
    assert.match(html, /data-slot="table-container"/);
    assert.match(html, /<table[^>]*data-slot="table"/);
    assert.match(html, /data-slot="table-header"/);
    assert.match(html, /data-slot="table-body"/);
    assert.match(html, /data-slot="table-cell"/);
    assert.match(html, new RegExp(`data-density="${density}"`));
    assert.match(html, new RegExp(`h-\\[${height}\\]`));
    assert.match(html, /data-row-id="a"/);
    assert.match(html, /aria-label="Select a"/);
    assert.match(html, /aria-checked="true"/);
  }
});

test('chart retains its inspection and accessible table with specific slots', () => {
  const html = renderToStaticMarkup(
    createElement(MorphicChart, {
      label: 'Observations',
      variant: 'bar',
      selectable: true,
      points: [
        { id: 'one', label: 'One', values: { a: 1, b: 2 } },
        { id: 'two', label: 'Two', values: { a: 3, b: null } },
      ],
      series: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      'data-slot': 'host-chart',
    }),
  );
  assert.match(html, /data-slot="host-chart"/);
  assert.match(html, /mp-chart--bar/);
  assert.match(html, /data-slot="chart-legend"/);
  assert.match(html, /data-slot="chart-plot"[^>]*role="slider"/);
  assert.match(html, /data-slot="chart-table"/);
  assert.match(html, /<caption>Observations<\/caption>/);
  assert.match(html, /No data/);
});

test('timeline preserves expanded content and allows a host slot marker', () => {
  const html = renderToStaticMarkup(
    createElement(MorphicTimeline, {
      label: 'Activity',
      'data-slot': 'host-timeline',
      expandedIds: ['one'],
      events: [{ id: 'one', time: '10:30', title: 'Review', details: 'Confirmed' }],
    }),
  );
  assert.match(html, /data-slot="host-timeline"/);
  assert.match(html, /data-slot="timeline-event"/);
  assert.match(html, /data-slot="timeline-heading"[^>]*aria-expanded="true"/);
  assert.match(html, /data-slot="timeline-details"[^>]*>Confirmed/);
});

test('standalone data controls retain slots and accepted states', () => {
  const sort = renderToStaticMarkup(
    createElement(MorphicSortButton, { direction: 'asc', 'data-slot': 'host-sort' }, 'Title'),
  );
  assert.match(sort, /data-slot="host-sort"/);
  assert.match(sort, /data-direction="asc"/);
  const checkbox = renderToStaticMarkup(
    createElement(MorphicCheckbox, {
      label: 'Row',
      checked: 'mixed',
      onCheckedChange() {},
      'data-slot': 'host-checkbox',
    }),
  );
  assert.match(checkbox, /data-slot="host-checkbox"/);
  assert.match(checkbox, /aria-checked="mixed"/);
  const progress = renderToStaticMarkup(
    createElement(MorphicProgress, { label: 'Progress', value: 65, status: 'blocked' }),
  );
  assert.match(progress, /data-slot="progress"/);
  assert.match(progress, /data-status="blocked"/);
  assert.match(progress, /aria-valuenow="65"/);
  assert.match(progress, /--mp-data-progress-color:var\(--mp-danger\)/);
});
