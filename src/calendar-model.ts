// Local civil dates and wall clocks are form values. Only day arithmetic uses
// UTC, so changing the time zone or crossing a DST boundary cannot move a day.
export type Mode = 'single' | 'multiple' | 'range';
export type Kind = 'date' | 'datetime' | 'time';

export interface Rules {
  kind: Kind;
  mode: Mode;
  seconds?: boolean;
  required?: boolean;
  min?: string;
  max?: string;
  maxDays?: number;
  maxSelections?: number;
  isDateDisabled?: (date: string) => boolean;
}

export type Issue = 'date' | 'time' | 'paste' | 'bounds' | 'order' | 'length' | 'limit' | 'blocked' | 'end';
export const pad = (value: number) => String(value).padStart(2, '0');
export const yearText = (year: number) => String(year).padStart(4, '0');
export const first = '0001-01-01';
export const last = '9999-12-31';

export function dateKey(year: number, month: number, day: number) {
  return yearText(year) + '-' + pad(month) + '-' + pad(day);
}

export function localDay(date: Date) {
  return dateKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function localTime(date: Date, seconds = false) {
  return pad(date.getHours()) + ':' + pad(date.getMinutes()) + (seconds ? ':' + pad(date.getSeconds()) : '');
}

export function monthLength(year: number, month: number): number {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return month === 2 ? (leap ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function validDay(date: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) return false;
  const [y, m, d] = date.split('-').map(Number);
  return y >= 1 && m >= 1 && m <= 12 && d >= 1 && d <= monthLength(y, m);
}

export function validTime(value: string, seconds = false) {
  return seconds ? /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(value) : /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function validValue(text: string, kind: Kind, seconds = false) {
  if (kind === 'time') return validTime(text, seconds);
  if (kind === 'date') return validDay(text);
  return text[10] === 'T' && validDay(text.slice(0, 10)) && validTime(text.slice(11), seconds);
}

const dayMs = 86400000;
export function dateUTC(day: string) {
  return new Date(day + 'T00:00:00Z');
}

export function daysApart(a: string, b: string) {
  return (dateUTC(b).getTime() - dateUTC(a).getTime()) / dayMs;
}

export function addDays(day: string, count: number) {
  const result = new Date(dateUTC(day).getTime() + count * dayMs);
  if (result.getUTCFullYear() < 1) return first;
  if (result.getUTCFullYear() > 9999) return last;
  return result.toISOString().slice(0, 10);
}

export function addMonths(day: string, count: number) {
  const [year, month, d] = day.split('-').map(Number);
  const index = (year - 1) * 12 + month - 1 + count;
  if (index < 0) return first;
  if (index >= 9999 * 12) return last;
  const y = Math.floor(index / 12) + 1;
  const m = (index % 12) + 1;
  return dateKey(y, m, Math.min(d, monthLength(y, m)));
}

export function monthStart(day: string) {
  return day.slice(0, 7) + '-01';
}

export function offsetInWeek(day: string, firstDay: number) {
  return (dateUTC(day).getUTCDay() + 7 - firstDay) % 7;
}

export function monthCells(day: string, firstDay: number) {
  const [year, month] = day.split('-').map(Number);
  const offset = offsetInWeek(monthStart(day), firstDay);
  const count = monthLength(year, month);
  // Empty slots preserve column alignment and never duplicate a selectable date.
  return Array.from({ length: 42 }, (_, slot) =>
    slot < offset || slot >= offset + count ? '' : dateKey(year, month, slot - offset + 1),
  );
}

export function inBounds(day: string, rules: Rules) {
  return (!rules.min || day >= rules.min.slice(0, 10)) && (!rules.max || day <= rules.max.slice(0, 10));
}

export function available(day: string, rules: Rules) {
  return inBounds(day, rules) && !rules.isDateDisabled?.(day);
}

export function clampDay(day: string, rules: Rules) {
  const low = rules.min?.slice(0, 10) ?? first;
  const high = rules.max?.slice(0, 10) ?? last;
  return day < low ? low : day > high ? high : day;
}

export function calendarBounds(kind: Kind, min?: string, max?: string, seconds = false) {
  const resolve = (bound: string | undefined, end: boolean) => {
    if (bound === undefined) return;
    if (validValue(bound, kind, seconds)) return bound;
    const suffix = seconds ? (end ? ':59' : ':00') : '';
    if (seconds && validValue(bound, kind)) return bound + suffix;
    if (kind === 'datetime' && validDay(bound)) return bound + (end ? 'T23:59' : 'T00:00') + suffix;
    throw new RangeError('Calendar expects a valid ' + kind + ' bound');
  };
  const low = resolve(min, false);
  const high = resolve(max, true);
  if (low && high && low > high) throw new RangeError('Calendar min must not exceed max');
  return { min: low, max: high };
}

// Validate pointer, keyboard, typed clock and preset proposals through one path.
// A blocked day in the middle of a range must not be reachable via the endpoints.
export function validate(values: readonly string[], rules: Rules): Issue | undefined {
  const { mode, kind, min, max, maxDays, maxSelections, isDateDisabled } = rules;
  if (values.length === 0) return mode === 'multiple' && !rules.required ? undefined : 'date';
  if (mode === 'range' && values.length !== 2) return 'end';
  if (mode === 'multiple' && maxSelections && values.length > maxSelections) return 'limit';
  for (const value of values) {
    if (!validValue(value, kind, rules.seconds)) return kind === 'date' ? 'date' : 'time';
    if ((min && value < min) || (max && value > max)) return 'bounds';
    if (kind !== 'time' && isDateDisabled?.(value.slice(0, 10))) return 'blocked';
  }
  if (mode !== 'range') return;
  if (values[0] > values[1]) return 'order';
  if (kind === 'time') return;
  const start = values[0].slice(0, 10);
  const end = values[1].slice(0, 10);
  const span = daysApart(start, end);
  if (maxDays && span >= maxDays) return 'length';
  if (isDateDisabled) {
    for (let i = 1; i < span; i++) {
      if (isDateDisabled(addDays(start, i))) return 'blocked';
    }
  }
}

export function valuesOf(
  value: string | readonly string[] | { start: string; end: string } | null | undefined,
): string[] {
  if (!value) return [];
  if (typeof value === 'string') return [value];
  if ('start' in value) return [value.start, value.end];
  return [...new Set(value)].sort();
}

export function formatDay(date: string, locale: string, format: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale, { calendar: 'gregory', timeZone: 'UTC', ...format }).format(
    dateUTC(date),
  );
}

export function formatSelection(values: readonly string[], mode: Mode, kind: Kind, locale: string) {
  if (!values.length) return '';
  const zh = locale.startsWith('zh');
  if (mode === 'multiple' && values.length > 1)
    return zh ? '已选 ' + values.length + ' 天' : values.length + ' dates';
  const dates = values.map((v) => {
    if (kind === 'time') return v;
    const day = formatDay(v.slice(0, 10), locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      weekday: mode === 'single' && kind === 'date' ? 'short' : undefined,
    });
    return kind === 'datetime' ? day + ' ' + v.slice(11) : day;
  });
  return dates.join(' – ');
}

export interface Shortcut {
  label: string;
  resolve: (now: Date) => string[];
  endIsNow?: boolean;
}

export function shortcuts(
  mode: Mode,
  kind: Kind,
  firstDay: number,
  zh: boolean,
  seconds = false,
): Shortcut[] {
  const t = (en: string, cn: string) => (zh ? cn : en);
  const stamp = (date: Date) => localDay(date) + 'T' + localTime(date, seconds);
  const clock = (time: string) => time + (seconds ? ':00' : '');
  const recent = (minutes: number, label: string): Shortcut => ({
    label,
    resolve: (now) => [stamp(new Date(now.getTime() - minutes * 60000)), stamp(now)],
    endIsNow: kind === 'datetime',
  });
  if (kind === 'time') {
    if (mode === 'single')
      return [
        { label: t('Now', '现在'), resolve: (now) => [localTime(now, seconds)] },
        { label: t('Noon', '中午'), resolve: () => [clock('12:00')] },
      ];
    return [
      { label: t('Morning', '上午'), resolve: () => [clock('09:00'), clock('12:00')] },
      { label: t('Afternoon', '下午'), resolve: () => [clock('13:00'), clock('18:00')] },
      { label: t('Full day', '全天'), resolve: () => [clock('00:00'), seconds ? '23:59:59' : '23:59'] },
    ];
  }
  if (mode === 'multiple') {
    const week = (now: Date) => {
      const today = localDay(now);
      const start = addDays(today, -offsetInWeek(today, firstDay));
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    };
    return [
      { label: t('Today', '今天'), resolve: (now) => [localDay(now)] },
      {
        label: t('Weekdays', '本周工作日'),
        resolve: (now) => week(now).filter((d) => offsetInWeek(d, 1) < 5),
      },
      { label: t('Weekend', '本周末'), resolve: (now) => week(now).filter((d) => offsetInWeek(d, 1) >= 5) },
    ];
  }
  if (mode === 'single') {
    const relative = (offset: number, label: string): Shortcut => ({
      label,
      resolve: (now) => [
        addDays(localDay(now), offset) + (kind === 'datetime' ? 'T' + localTime(now, seconds) : ''),
      ],
    });
    return [
      relative(0, kind === 'datetime' ? t('Now', '现在') : t('Today', '今天')),
      relative(-1, t('Yesterday', '昨天')),
      relative(1, t('Tomorrow', '明天')),
    ];
  }
  if (kind === 'datetime')
    return [
      recent(15, t('Last 15 min', '近 15 分钟')),
      recent(60, t('Last hour', '近 1 小时')),
      recent(360, t('Last 6 h', '近 6 小时')),
      recent(1440, t('Last 24 h', '近 24 小时')),
      {
        label: t('Today', '今天'),
        resolve: (now) => [localDay(now) + 'T' + clock('00:00'), stamp(now)],
        endIsNow: true,
      },
      recent(10080, t('Last 7 days', '近 7 天')),
    ];
  const lastDays = (count: number, label: string): Shortcut => ({
    label,
    resolve: (now) => [addDays(localDay(now), 1 - count), localDay(now)],
  });
  return [
    lastDays(1, t('Today', '今天')),
    lastDays(7, t('Last 7 days', '近 7 天')),
    lastDays(30, t('Last 30 days', '近 30 天')),
    { label: t('Month to date', '本月以来'), resolve: (now) => [monthStart(localDay(now)), localDay(now)] },
  ];
}
