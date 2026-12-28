import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const base = process.env.MORPHIC_CHART_TEST_DIST
  ? pathToFileURL(resolve(process.env.MORPHIC_CHART_TEST_DIST) + sep)
  : new URL('../dist/', import.meta.url);
const { MorphicChart } = await import(new URL('chart.js', base));
const { chartIndexAtPosition, chartLayout, chartRangeIndices, chartSegments } = await import(
  new URL('chart-model.js', base)
);

const series = [{ id: 'work', label: 'Work' }];
const points = [
  { id: 'a', label: 'A', values: { work: -4 } },
  { id: 'b', label: 'B', values: { work: null } },
  { id: 'c', label: 'C', values: { work: 0 } },
  { id: 'd', label: 'D', values: { work: 6 } },
  { id: 'e', label: 'E', values: { work: Infinity } },
];

test('layout keeps negative bars around zero and breaks line segments at missing values', () => {
  const chart = chartLayout(points, series, true);
  assert.equal(chart.min, -4);
  assert.equal(chart.max, 6);
  assert.ok(chart.y(-4) > chart.zero);
  assert.ok(chart.y(6) < chart.zero);
  assert.equal(chart.y(0), chart.zero);
  assert.deepEqual(
    chartSegments(points, 'work', chart.x, chart.y).map((segment) => segment.length),
    [1, 2],
  );
});

test('stacked bars accumulate positive and negative values independently and preserve missing segments', () => {
  const multiSeries = [
    { id: 'one', label: 'One' },
    { id: 'two', label: 'Two' },
    { id: 'three', label: 'Three' },
  ];
  const samples = [
    { id: 'a', label: 'A', values: { one: 4, two: 3, three: -2 } },
    { id: 'b', label: 'B', values: { one: null, two: 0, three: -4 } },
  ];
  const stacked = chartLayout(samples, multiSeries, true, true);
  assert.equal(stacked.max, 7);
  assert.equal(stacked.min, -4);
  assert.deepEqual(stacked.stacks[0], [
    { from: 0, to: 1 },
    { from: 1, to: 1.75 },
    { from: 0, to: -0.5 },
  ]);
  assert.equal(stacked.stacks[1][0], null);
  assert.deepEqual(stacked.stacks[1][1], { from: 0, to: 0 });
  assert.ok(stacked.yScaled(1.75) < stacked.yScaled(1));
  assert.ok(stacked.yScaled(-0.5) > stacked.zero);
  const grouped = chartLayout(samples, multiSeries, true);
  assert.equal(grouped.max, 4);
  assert.equal(grouped.stacks, null);
});

test('stack geometry stays finite when finite segments sum beyond Number.MAX_VALUE', () => {
  const items = [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
  ];
  const data = [{ id: 'x', label: 'X', values: { a: 1e308, b: 1e308 } }];
  const layout = chartLayout(data, items, true, true);
  assert.equal(layout.stacks[0][1].to, 2);
  assert.ok(Number.isFinite(layout.yScaled(2)));
  assert.ok(Number.isFinite(layout.tickMax));
  assert.equal(layout.tickMaxOverflow, true);
});

test('pointer coordinates account for the plot inset even with a thousand buckets', () => {
  const dense = Array.from({ length: 1000 }, (_, index) => ({
    id: String(index),
    label: String(index),
    values: { work: index },
  }));
  const layout = chartLayout(dense, series, true);
  for (const index of [0, 1, 500, 998, 999])
    assert.equal(chartIndexAtPosition(layout.x(index) / 1000, dense.length), index);
  assert.equal(chartIndexAtPosition(-0.1, 1000), 0);
  assert.equal(chartIndexAtPosition(1.1, 1000), 999);
  assert.equal(chartIndexAtPosition(0.5, 0), -1);
});

test('empty, constant and extreme finite domains produce finite coordinates', () => {
  const empty = chartLayout([{ id: 'x', label: 'X', values: { work: NaN } }], series, false);
  assert.equal(empty.empty, true);
  for (const values of [
    [0, 0],
    [7, 7],
    [1e-12, 1e-12],
    [-1e308, 1e308],
  ]) {
    const data = values.map((value, index) => ({
      id: String(index),
      label: String(index),
      values: { work: value },
    }));
    for (const bar of [true, false]) {
      const layout = chartLayout(data, series, bar);
      assert.ok(Number.isFinite(layout.zero));
      assert.ok(Number.isFinite(layout.tickMin));
      assert.ok(Number.isFinite(layout.tickMax));
      assert.ok(values.every((value) => Number.isFinite(layout.y(value))));
    }
  }
});

test('range endpoints use stable IDs, normalize reversed input and handle removed points', () => {
  assert.deepEqual(chartRangeIndices(points, { start: 'd', end: 'b' }), { start: 1, end: 3 });
  assert.deepEqual(chartRangeIndices(points, { start: 'removed', end: 'c' }), { start: 0, end: 2 });
  assert.deepEqual(chartRangeIndices([], undefined), { start: 0, end: 0 });
});

test('server output offers a full table with units, missing values and an inspectable point', () => {
  const markup = renderToStaticMarkup(
    createElement(MorphicChart, {
      label: 'Daily work',
      points,
      series,
      variant: 'bar',
      unit: 'tasks',
      selectableRange: true,
    }),
  );
  assert.match(markup, /role="slider"/);
  assert.match(markup, /aria-valuetext="E, Work: No data"/);
  assert.match(markup, /<caption>Daily work<\/caption>/);
  assert.match(markup, /-4 tasks/);
  assert.match(markup, /0 tasks/);
  assert.match(markup, /No data/);
  assert.match(markup, /aria-valuetext="A"/);
  assert.match(markup, /aria-valuetext="E"/);
  assert.match(markup, /vector-effect="non-scaling-stroke"/);
  assert.doesNotMatch(markup, /NaN|Infinity/);
});

test('all-missing data exposes an empty state and still retains the table', () => {
  const markup = renderToStaticMarkup(
    createElement(MorphicChart, {
      label: 'Empty',
      points: [{ id: 'x', label: 'Monday', values: { work: null } }],
      series,
      messages: { empty: 'Nothing yet', noValue: 'Missing' },
    }),
  );
  assert.match(markup, /Nothing yet/);
  assert.match(markup, /Monday/);
  assert.match(markup, /Missing/);
  assert.doesNotMatch(markup, /role="slider"/);
});

test('default value text does not round small observations to zero', () => {
  const markup = renderToStaticMarkup(
    createElement(MorphicChart, {
      label: 'Small value',
      points: [{ id: 'a', label: 'A', values: { work: 0.0000123 } }],
      series,
    }),
  );
  assert.match(markup, /0\.0000123/);
});

test('point selection provides table actions for single and entirely missing observations', () => {
  for (const value of [2, null]) {
    const markup = renderToStaticMarkup(
      createElement(MorphicChart, {
        label: 'Single',
        points: [{ id: 'a', label: 'A', values: { work: value } }],
        series,
        variant: 'bar',
        stacked: true,
        selectable: true,
        selectedPointId: 'a',
        onPointSelect: () => {},
      }),
    );
    assert.match(markup, /Selected: A/);
    assert.match(markup, /aria-label="Select point: A"/);
    assert.match(markup, /aria-current="true"/);
    if (value === null) assert.match(markup, /No data to display/);
    else assert.match(markup, /role="button"/);
  }
});

test('a controlled point without a callback is displayed as read-only', () => {
  const markup = renderToStaticMarkup(
    createElement(MorphicChart, {
      label: 'Read only',
      points,
      series,
      selectedPointId: 'a',
    }),
  );
  assert.match(markup, /Selected: A/);
  assert.doesNotMatch(markup, /aria-label="Select point:/);
  assert.doesNotMatch(markup, /press Enter or Space/);
});

test('drag range exposes keyboard controls only for multiple points', () => {
  const multi = renderToStaticMarkup(
    createElement(MorphicChart, { label: 'Range', points, series, dragRange: true }),
  );
  assert.equal((multi.match(/type="range"/g) ?? []).length, 2);
  assert.match(multi, /Drag across the chart/);
  const single = renderToStaticMarkup(
    createElement(MorphicChart, {
      label: 'One',
      points: [points[0]],
      series,
      dragRange: true,
    }),
  );
  assert.doesNotMatch(single, /type="range"/);
  assert.doesNotMatch(single, /Drag across the chart/);
});
