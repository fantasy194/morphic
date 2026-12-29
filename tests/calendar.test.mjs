import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Calendar, formatCalendarRange } from '../dist/index.js';
import {
  addDays,
  addMonths,
  calendarBounds,
  daysApart,
  first,
  last,
  localDay,
  localTime,
  monthCells,
  shortcuts,
  validDay,
  validTime,
  validate,
  valuesOf,
} from '../dist/components/ui/calendar/calendar-model.js';

const now = () => new Date(2024, 1, 29, 9, 45, 7);
const render = (props) => renderToStaticMarkup(createElement(Calendar, { label: 'Days', now, ...props }));

test('civil days are unambiguous, leap-aware, and independent of local daylight saving changes', () => {
  for (const value of [
    '0000-01-01',
    '2023-02-29',
    '2100-02-29',
    '2024-04-31',
    '2024-1-02',
    '2024-00-12',
    '2024-01-00',
    '10000-01-01',
  ]) {
    assert.equal(validDay(value), false, value);
  }
  for (const value of [first, '0099-01-01', '2000-02-29', '2024-02-29', last])
    assert.equal(validDay(value), true);
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addDays('2024-03-10', 1), '2024-03-11');
  assert.equal(daysApart('2024-11-02', '2024-11-04'), 2);
  assert.equal(addMonths('2024-01-31', 1), '2024-02-29');
  assert.equal(addMonths('2024-02-29', 12), '2025-02-28');
  assert.equal(addMonths('2024-01-27', -2), '2023-11-27');
  assert.equal(addDays(first, -1), first);
  assert.equal(addMonths(last, 1), last);
});

test('the month and year grids share the same day offsets for every week start', () => {
  for (let n = 0; n < 7; n++) {
    const cells = monthCells('2024-02-05', n);
    assert.equal(cells.length, 42);
    assert.equal(cells.indexOf('2024-02-01'), (4 - n + 7) % 7);
    assert.equal(cells.filter(Boolean).length, 29);
    assert.equal(new Set(cells.filter(Boolean)).size, 29);
    assert.equal(cells.findLast(Boolean), '2024-02-29');
  }
  assert.equal(monthCells('2024-09-01', 1).indexOf('2024-09-30'), 35);
});

test('range limits count both endpoints and never step over an excluded day', () => {
  const rules = { kind: 'date', mode: 'range', min: '2024-02-01', max: '2024-03-31', maxDays: 3 };
  assert.equal(validate(['2024-02-28'], rules), 'end');
  assert.equal(validate(['2024-02-28', '2024-03-01'], rules), undefined);
  assert.equal(validate(['2024-02-28', '2024-03-02'], rules), 'length');
  assert.equal(validate(['2024-03-01', '2024-02-29'], rules), 'order');
  assert.equal(validate(['2024-01-31', '2024-02-01'], rules), 'bounds');
  assert.equal(validate(['2024-02-29', '2024-02-29'], rules), undefined);
  const closed = { ...rules, isDateDisabled: (d) => d === '2024-02-29' };
  assert.equal(validate(['2024-02-28', '2024-03-01'], closed), 'blocked');
  assert.equal(validate(['2024-02-29', '2024-03-01'], closed), 'blocked');
  assert.equal(validate(['2024-02-28', '2024-03-01'], { ...closed, mode: 'multiple' }), undefined);
  assert.equal(
    validate(['2024-02-28', '2024-03-01'], { ...closed, mode: 'multiple', maxSelections: 1 }),
    'limit',
  );
});

test('wall clocks are strict, bounded, and opt into seconds explicitly', () => {
  assert.ok(validTime('00:00'));
  assert.ok(validTime('23:59:59', true));
  for (const value of ['09:60', '24:00', '9:00', '12:12:01', ':', ''])
    assert.equal(validTime(value), false, value);
  const range = { mode: 'range', kind: 'time', ...calendarBounds('time', '09:00', '18:00') };
  assert.equal(validate(['09:15', '09:14'], range), 'order');
  assert.equal(validate(['09:15', '18:01'], range), 'bounds');
  assert.equal(validate(['09:15', '19:60'], range), 'time');
  assert.deepEqual(calendarBounds('datetime', '2024-01-01', '2024-03-01', true), {
    min: '2024-01-01T00:00:00',
    max: '2024-03-01T23:59:59',
  });
  assert.deepEqual(calendarBounds('time', '09:30', '18:00', true), { min: '09:30:00', max: '18:00:59' });
  assert.throws(() => calendarBounds('date', '2024-01-04', '2024-01-03'), RangeError);
  assert.throws(() => calendarBounds('time', 'invalid'), RangeError);
  assert.equal(localDay(now()), '2024-02-29');
  assert.equal(localTime(now(), true), '09:45:07');
});

test('quick choices use the supplied local time, including intervals spanning midnight', () => {
  const early = new Date(2024, 2, 1, 0, 5, 30);
  const presets = shortcuts('range', 'datetime', 1, false, true);
  assert.deepEqual(presets[0].resolve(early), ['2024-02-29T23:50:30', '2024-03-01T00:05:30']);
  assert.equal(presets[0].endIsNow, true);
  assert.deepEqual(shortcuts('range', 'date', 1, true)[1].resolve(early), ['2024-02-24', '2024-03-01']);
  assert.deepEqual(shortcuts('range', 'date', 1, true)[3].resolve(early), ['2024-03-01', '2024-03-01']);
  assert.deepEqual(shortcuts('multiple', 'date', 1, false)[1].resolve(early), [
    '2024-02-26',
    '2024-02-27',
    '2024-02-28',
    '2024-02-29',
    '2024-03-01',
  ]);
  assert.deepEqual(shortcuts('range', 'time', 1, false, true)[2].resolve(early), ['00:00:00', '23:59:59']);
});

test('range captions retain the saved endpoints and only describe an explicit relative choice', () => {
  const range = { start: '2024-02-29T23:50:30', end: '2024-03-01T00:05:30' };
  const saved = formatCalendarRange({ ...range, endIsNow: true }, 'en');
  assert.equal(saved.label, 'Last 15 min');
  assert.match(saved.detail, /23:50:30.+00:05:30/);
  assert.equal(formatCalendarRange(range).label, saved.detail);
  assert.equal(formatCalendarRange({ ...range, endIsNow: true }, 'zh-CN').label, '近 15 分钟');
  assert.equal(
    formatCalendarRange({ start: '2024-02-29T08:00', end: '2024-02-29T10:00' }).label,
    'Feb 29, 2024 08:00 – 10:00',
  );
  assert.equal(formatCalendarRange({ start: '2024-02-29', end: '2024-02-29' }).label, 'Feb 29, 2024');
  assert.throws(() => formatCalendarRange({ start: '12:00', end: '2024-03-02' }), RangeError);
});

test('server markup keeps accepted fields in chronological order without duplicate tags', () => {
  const values = ['2024-03-01', '2024-02-27', '2024-03-01'];
  assert.deepEqual(valuesOf(values), ['2024-02-27', '2024-03-01']);
  const multiple = render({ mode: 'multiple', value: values, name: 'date', presentation: 'expand' });
  assert.equal((multiple.match(/name="date"/g) ?? []).length, 2);
  assert.ok(multiple.indexOf('value="2024-02-27"') < multiple.indexOf('value="2024-03-01"'));
  assert.match(multiple, /aria-expanded="false"/);
  assert.doesNotMatch(multiple, /role="grid"/);
  const range = render({
    mode: 'range',
    presentation: 'inline',
    name: ['from', 'to'],
    defaultValue: { start: '2024-02-27', end: '2024-02-29' },
    locale: 'zh-CN',
  });
  assert.match(range, /name="from" value="2024-02-27"/);
  assert.match(range, /name="to" value="2024-02-29"/);
  assert.match(range, /2024年2月/);
  assert.match(range, /aria-current="date"/);
  assert.equal((range.match(/data-cal-current=/g) ?? []).length, 1);
  assert.equal((range.match(/data-date=/g) ?? []).length, 29);
  assert.match(range, /data-calendar-join/);
  assert.throws(() => render({ mode: 'multiple', maxSelections: 0, presentation: 'inline' }), RangeError);
});
