'use client';

import * as React from 'react';
import { cn } from '../../../lib/utils.js';
import type { CalendarClassNames } from './calendar.js';
import { Button } from '../button.js';
import { Icon } from '../../../primitives/icon.js';
import { SharedElement, SharedLayout } from '../../../motion/layout.js';
import { CalendarFlight, CalendarSlide, CapsuleDrops, DateMaterial } from './calendar-paint.js';
import {
  addDays,
  addMonths,
  available,
  clampDay,
  dateKey,
  dateUTC,
  first,
  formatDay,
  last,
  monthCells,
  validate,
  monthStart,
  offsetInWeek,
  type Rules,
} from './calendar-model.js';

interface GridProps {
  locale: string;
  firstDay: number;
  today: string;
  day: string;
  onNavigate: (day: string) => void;
  values: string[];
  anchor?: string;
  onPick: (date: string) => void;
  rules: Rules;
  disabled?: boolean;
  classNames?: CalendarClassNames;
}

function Caret({ direction }: { direction: 'back' | 'next' | 'down' }) {
  const name =
    direction === 'back' ? 'chevron-left' : direction === 'next' ? 'chevron-right' : 'chevron-down';
  return <Icon name={name} size={18} className={'mp-cal-' + direction} />;
}

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const slots = [0, 1, 2, 3, 4, 5];

function includesDay(values: string[], date: string, range: boolean) {
  return range && values.length === 2 ? date >= values[0] && date <= values[1] : values.includes(date);
}

export function CalendarGrid({
  locale,
  firstDay,
  today,
  day,
  onNavigate,
  values,
  anchor,
  onPick,
  rules,
  disabled,
  classNames,
}: GridProps) {
  const zh = locale.startsWith('zh');
  const t = (en: string, cn: string) => (zh ? cn : en);
  const root = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<HTMLDivElement>(null);
  const title = React.useId();
  const [yearly, setYearly] = React.useState(false);
  const [hover, setHover] = React.useState<string>();
  const [keyboard, setKeyboard] = React.useState<string>();
  const [slide, setSlide] = React.useState<{ id: number; direction: -1 | 1 }>();
  const focusOnCommit = React.useRef(false);
  const month = monthStart(day);
  const [y, m] = month.split('-').map(Number);
  const count = yearly ? 12 : 1;
  const days = React.useMemo(() => monthCells(month, firstDay), [month, firstDay]);
  const months = React.useMemo(
    () =>
      yearly
        ? Array.from({ length: 12 }, (_, i) => {
            const start = dateKey(y, i + 1, 1);
            const cells = monthCells(start, firstDay);
            return {
              start,
              cells,
              label: formatDay(start, locale, { month: 'short' }),
              full: formatDay(start, locale, { month: 'long', year: 'numeric' }),
            };
          })
        : [],
    [yearly, y, firstDay, locale],
  );
  const formatters = React.useMemo(() => {
    const options = { calendar: 'gregory', timeZone: 'UTC' };
    const label = new Intl.DateTimeFormat(locale, { ...options, dateStyle: 'full' });
    const short = new Intl.DateTimeFormat(locale, { ...options, weekday: zh ? 'narrow' : 'short' });
    const long = new Intl.DateTimeFormat(locale, { ...options, weekday: 'long' });
    const weekdays = Array.from({ length: 7 }, (_, i) => {
      const d = dateUTC(addDays('2024-01-07', firstDay + i));
      return { short: short.format(d), long: long.format(d) };
    });
    return { label, weekdays };
  }, [locale, firstDay]);
  const low = rules.min?.slice(0, 10) ?? first;
  const high = rules.max?.slice(0, 10) ?? last;
  const hasPrev = yearly ? y > Number(low.slice(0, 4)) : month > monthStart(low);
  const hasNext = yearly ? y < Number(high.slice(0, 4)) : month < monthStart(high);
  const range = rules.mode === 'range';

  useLayout(() => {
    if (!focusOnCommit.current) return;
    focusOnCommit.current = false;
    root.current?.querySelector<HTMLButtonElement>('[data-cal-current]')?.focus({ preventScroll: true });
  }, [day, yearly]);

  function navigate(next: string, focus: boolean, annual = yearly) {
    next = clampDay(next, rules);
    if (yearly !== annual) setSlide(undefined);
    else if (!annual && monthStart(next) !== month)
      setSlide((previous) => ({ id: (previous?.id ?? 0) + 1, direction: next < day ? -1 : 1 }));
    setYearly(annual);
    setHover(undefined);
    setKeyboard(focus && !annual ? next : undefined);
    focusOnCommit.current = focus && (next !== day || yearly !== annual);
    onNavigate(next);
  }

  function keys(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || disabled) return;
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const delta = rtl ? -1 : 1;
    let next: string;
    switch (event.key) {
      case 'ArrowLeft':
        next = yearly ? addMonths(day, -delta) : addDays(day, -delta);
        break;
      case 'ArrowRight':
        next = yearly ? addMonths(day, delta) : addDays(day, delta);
        break;
      case 'ArrowUp':
        next = yearly ? addMonths(day, -4) : addDays(day, -7);
        break;
      case 'ArrowDown':
        next = yearly ? addMonths(day, 4) : addDays(day, 7);
        break;
      case 'Home':
        next = yearly ? dateKey(y, 1, 1) : addDays(day, -offsetInWeek(day, firstDay));
        break;
      case 'End':
        next = yearly ? dateKey(y, 12, 1) : addDays(day, 6 - offsetInWeek(day, firstDay));
        break;
      case 'PageUp':
        next = addMonths(day, yearly || event.shiftKey ? -12 : -1);
        break;
      case 'PageDown':
        next = addMonths(day, yearly || event.shiftKey ? 12 : 1);
        break;
      default:
        return;
    }
    event.preventDefault();
    navigate(next, true);
  }

  const hoverDay = hover ?? keyboard;
  const pair = anchor && hoverDay && anchor !== hoverDay ? [anchor, hoverDay].sort() : undefined;
  const preview = pair && !validate(pair, { ...rules, kind: 'date', min: low, max: high });
  const band = preview ? pair : values;
  const filled = days.map((d) => !!d && includesDay(band, d, range));
  const ends = days.map((d) => !!d && values.includes(d));
  const prevLabel = yearly ? t('Previous year', '上一年') : t('Previous month', '上个月');
  const nextLabel = yearly ? t('Next year', '下一年') : t('Next month', '下个月');
  const heading = yearly
    ? String(y) + (zh ? '年' : '')
    : formatDay(day, locale, { month: 'long', year: 'numeric' });
  const description = yearly ? t('Show month', '返回月历') : t('Show year', '查看全年');
  return (
    <div className="mp-cal-browser" data-slot="calendar-browser" ref={root}>
      <div
        className={cn(
          'mp-cal-heading mp:flex mp:items-center mp:justify-between mp:gap-[0.375rem] mp:mb-[0.25rem]',
          classNames?.heading,
        )}
        data-slot="calendar-heading"
      >
        <Button
          size="compact"
          iconLabel={prevLabel}
          disabled={disabled || !hasPrev}
          onClick={() => navigate(addMonths(day, -count), false)}
        >
          <Caret direction="back" />
        </Button>
        <Button
          size="compact"
          className="mp-cal-title"
          disabled={disabled}
          variant="ghost"
          aria-label={heading + ', ' + description}
          aria-expanded={yearly}
          onClick={() => navigate(day, true, !yearly)}
        >
          <span id={title} aria-live="polite">
            {heading}
          </span>
          <Caret direction="down" />
        </Button>
        <Button
          size="compact"
          iconLabel={nextLabel}
          disabled={disabled || !hasNext}
          onClick={() => navigate(addMonths(day, count), false)}
        >
          <Caret direction="next" />
        </Button>
      </div>
      <div className="mp-cal-stage" ref={stage}>
        <CapsuleDrops cells={days} yearly={yearly} />
        {slide && <CalendarSlide key={slide.id} stage={stage} direction={slide.direction} />}
        <CalendarFlight yearly={yearly} cells={days} month={m - 1} stage={stage} />
        {yearly ? (
          <div
            className={cn('mp-cal-year', classNames?.grid)}
            data-slot="calendar-grid"
            role="grid"
            aria-labelledby={title}
            data-year={y}
          >
            {[0, 1, 2].map((row) => (
              <div key={row} role="row">
                {months.slice(row * 4, row * 4 + 4).map(({ start, cells, label, full }, index) => {
                  const active = month === start;
                  const unavailable = disabled || start < monthStart(low) || start > monthStart(high);
                  return (
                    <div role="gridcell" key={start} aria-selected={active}>
                      <button
                        type="button"
                        className={cn('mp-cal-month mp-feedback-target', classNames?.month)}
                        data-slot="calendar-month"
                        data-month={start.slice(0, 7)}
                        aria-label={zh ? full : label + ' ' + y}
                        aria-disabled={unavailable || undefined}
                        disabled={disabled}
                        data-cal-current={active ? '' : undefined}
                        tabIndex={active ? 0 : -1}
                        onKeyDown={keys}
                        onClick={() => {
                          if (!unavailable) navigate(addMonths(day, 4 * row + index + 1 - m), true, false);
                        }}
                      >
                        <span>{label}</span>
                        <svg aria-hidden="true" viewBox="0 0 70 60">
                          {cells.map((d, i) => {
                            if (!d) return null;
                            const selected = includesDay(values, d, range);
                            return (
                              <circle
                                key={d}
                                cx={5 + (i % 7) * 10}
                                cy={5 + Math.floor(i / 7) * 10}
                                r={selected || today === d ? 3.9 : 2.5}
                                data-selected={selected || undefined}
                                data-today={today === d || undefined}
                              />
                            );
                          })}
                        </svg>
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <div
            className={cn('mp-cal-grid', classNames?.grid)}
            data-slot="calendar-grid"
            role="grid"
            aria-labelledby={title}
            aria-multiselectable={rules.mode !== 'single' || undefined}
          >
            <div className="mp-cal-week" role="row">
              {formatters.weekdays.map(({ short, long }) => (
                <span key={long} role="columnheader" aria-label={long}>
                  {short}
                </span>
              ))}
            </div>
            <div
              className="mp-cal-days"
              role="rowgroup"
              onPointerLeave={() => setHover(undefined)}
              onPointerCancel={() => setHover(undefined)}
              onBlur={() => setKeyboard(undefined)}
            >
              <DateMaterial
                cells={days}
                filled={filled}
                endpoints={ends}
                preview={!!preview}
                multiple={rules.mode === 'multiple'}
              />
              <SharedLayout>
                {slots.map((row) => (
                  <div key={row} role="row">
                    {days.slice(row * 7, row * 7 + 7).map((date, i) => {
                      if (!date) return <span role="gridcell" key={'pad' + i} />;
                      const index = row * 7 + i;
                      const unavailable = disabled || !available(date, rules);
                      const selected = includesDay(values, date, range);
                      const active = date === day;
                      return (
                        <div key={date} role="gridcell" aria-selected={selected}>
                          {hover === date && !filled[index] && (
                            <SharedElement layoutId="day" className="mp-cal-spot" aria-hidden="true" />
                          )}
                          <button
                            type="button"
                            aria-label={formatters.label.format(dateUTC(date))}
                            className={cn('mp-cal-day mp-feedback-target', classNames?.day)}
                            data-slot="calendar-day"
                            data-date={date}
                            data-cal-current={active ? '' : undefined}
                            data-endpoint={ends[index] || undefined}
                            data-in-range={filled[index] || undefined}
                            aria-current={date === today ? 'date' : undefined}
                            aria-disabled={unavailable || undefined}
                            disabled={disabled}
                            tabIndex={active ? 0 : -1}
                            onKeyDown={keys}
                            onPointerEnter={(event) => {
                              if (event.pointerType !== 'touch') setHover(unavailable ? undefined : date);
                            }}
                            onFocus={(event) => {
                              if (!unavailable) onNavigate(date);
                              if (event.currentTarget.matches(':focus-visible')) setKeyboard(date);
                            }}
                            onClick={() => {
                              if (!unavailable) {
                                onNavigate(date);
                                onPick(date);
                              }
                            }}
                          >
                            <span className="mp-cal-digit">{Number(date.slice(8))}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </SharedLayout>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
