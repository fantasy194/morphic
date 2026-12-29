'use client';

import { useMorphicDensity } from '../../../primitives/density.js';
import * as React from 'react';
import { cn } from '../../../lib/utils.js';
import { Popover } from '@base-ui/react/popover';
import { Button } from '../button.js';
import { Tooltip } from '../tooltip.js';
import { Icon } from '../../../primitives/icon.js';
import { TextTransition } from '../text-transition.js';
import { useFormReset } from '../../../hooks/form-state.js';
import { useMotion, useSpring } from '../../../motion/provider.js';
import { feedbackKeyboard } from '../../../motion/feedback.js';
import { usePortalSettings } from '../../../hooks/portal-settings.js';
import { cornerStyle } from '../../../lib/geometry/corners.js';
import { CalendarGrid } from './calendar-grid.js';
import { CalendarTime } from './calendar-time.js';
import { UnfoldProgress } from './calendar-paint.js';
import { useIntrinsicHeight } from '../../../motion/height-spring.js';
import { ScrollEdges } from '../scroll-area.js';
import {
  calendarBounds,
  clampDay,
  formatDay,
  formatSelection,
  localDay,
  localTime,
  shortcuts,
  validDay,
  validValue,
  validate,
  valuesOf,
  type Issue,
  type Rules,
} from './calendar-model.js';

export interface CalendarRange {
  start: string;
  end: string;
  /** A relative date-time preset ended at the clock reading supplied to this change. */
  endIsNow?: boolean;
}

/** A compact label and the full endpoints for a previously accepted interval.
 * Relative captions use its saved end as the clock, even when read days later. */
export function formatCalendarRange(range: CalendarRange, locale = 'en') {
  const { start, end, endIsNow } = range;
  const kind = start.includes('T') ? 'datetime' : start.includes(':') ? 'time' : 'date';
  const seconds = kind === 'datetime' ? start.length === 19 : start.length === 8;
  if (!validValue(start, kind, seconds) || !validValue(end, kind, seconds)) {
    throw new RangeError('Calendar range endpoints must use the same valid format');
  }
  const detail = formatSelection([start, end], 'range', kind, locale);
  if (kind === 'datetime' && endIsNow) {
    const sampled = new Date(end);
    const match = shortcuts('range', kind, 1, locale.startsWith('zh'), seconds).find((item) => {
      const [from, to] = item.resolve(sampled);
      return from === start && to === end;
    });
    if (match) return { label: match.label, detail };
  }
  if (start === end) return { label: formatSelection([start], 'range', kind, locale), detail };
  if (kind === 'datetime' && start.slice(0, 10) === end.slice(0, 10)) {
    return { label: formatSelection([start], 'range', kind, locale) + ' – ' + end.slice(11), detail };
  }
  return { label: detail, detail };
}

export interface CalendarPreset<T> {
  label: string;
  /** Resolved when the panel opens and again at activation. Keep this callback pure. */
  value: T | ((now: Date) => T);
}

interface CalendarField<T> {
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  /** Use localized shortcuts or supply domain-specific choices. Bounds still apply. */
  quickSelect?: boolean | readonly CalendarPreset<NonNullable<T>>[];
}

/** Classes for the calendar field and its portalled or inline editor parts. */
export interface CalendarClassNames {
  root?: string;
  trigger?: string;
  positioner?: string;
  popup?: string;
  panel?: string;
  heading?: string;
  grid?: string;
  day?: string;
  month?: string;
  presets?: string;
  status?: string;
  actions?: string;
  clock?: string;
  time?: string;
  timeInput?: string;
}

const calendarFontClass =
  'mp:box-border mp:text-foreground mp:font-control mp:font-medium mp:not-italic mp:text-copy mp:leading-[1.45] mp:tabular-nums';

interface CalendarBaseProps {
  /** Accessible name of this date or time field. */
  label: string;
  /** The compact popover anchors to its field. Expand unfolds in place. Inline keeps the editor visible. */
  presentation?: 'popover' | 'expand' | 'inline';
  placeholder?: string;
  size?: 'default' | 'compact';
  /** English and Chinese controls. Dates use the requested Gregorian locale. */
  locale?: string;
  /** 0 = Sunday. Defaults to 1 (Monday). */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** Optional seconds in both the display and the submitted wall-clock value. */
  precision?: 'minute' | 'second';
  /** In menu mode, a shortcut commits immediately unless confirm is true. */
  quickSelectLayout?: 'inline' | 'menu';
  /** Initial month as YYYY-MM when no date has been selected. */
  defaultMonth?: string;
  /** Inclusive bounds. A date-only bound on a datetime covers that entire day. */
  min?: string;
  max?: string;
  /** Blocks future calendar days and future date-times, including shortcuts. */
  disableFuture?: boolean;
  /** Receives a local YYYY-MM-DD even for datetime. Applies to every day inside a range. */
  isDateDisabled?: (date: string) => boolean;
  /** Date-only choices can be staged. Manual time edits always require Apply. */
  confirm?: boolean;
  clearable?: boolean;
  disabled?: boolean;
  required?: boolean;
  form?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Supply a stable local clock for tests and server rendering near a date boundary. */
  now?: () => Date;
  className?: string;
  classNames?: CalendarClassNames;
}

export type CalendarProps = CalendarBaseProps &
  (
    | (CalendarField<string | null> & { mode?: 'single'; type?: 'date' | 'datetime' | 'time'; name?: string })
    | (CalendarField<CalendarRange | null> & {
        mode: 'range';
        type?: 'date' | 'datetime' | 'time';
        /** One repeated field or separate names for the ordered start and end. */
        name?: string | readonly [string, string];
        /** Inclusive count of calendar days. */
        maxDays?: number;
      })
    | (CalendarField<string[]> & {
        mode: 'multiple';
        type?: 'date';
        name?: string;
        maxSelections?: number;
      })
  );

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const clock = () => new Date();

function makeRules(props: CalendarProps, now: Date): Rules {
  const kind = props.type ?? 'date';
  const mode = props.mode ?? 'single';
  const seconds = props.precision === 'second' && kind !== 'date';
  const { min, max } = calendarBounds(kind, props.min, props.max, seconds);
  const maxDays = props.mode === 'range' ? props.maxDays : undefined;
  const maxSelections = props.mode === 'multiple' ? props.maxSelections : undefined;
  for (const n of [maxDays, maxSelections]) {
    if (n !== undefined && (!Number.isSafeInteger(n) || n < 1))
      throw new RangeError('Calendar selection limits must be positive integers');
  }
  const current =
    kind === 'time'
      ? localTime(now, seconds)
      : localDay(now) + (kind === 'datetime' ? 'T' + localTime(now, seconds) : '');
  return {
    kind,
    mode,
    seconds,
    required: props.required,
    min,
    max: props.disableFuture && (!max || current < max) ? current : max,
    maxDays,
    maxSelections,
    isDateDisabled: props.isDateDisabled,
  };
}

interface Selection {
  values: string[];
  endIsNow?: boolean;
}

function selection(value: CalendarProps['value']): Selection {
  const values = valuesOf(value);
  return { values, endIsNow: !!(value && typeof value === 'object' && 'start' in value && value.endIsNow) };
}

type PickerShortcut = { label: string; resolve: (now: Date) => Selection };

function normalizeShortcuts(
  items: CalendarProps['quickSelect'],
  rules: Rules,
  weekStartsOn: number,
  zh: boolean,
): PickerShortcut[] {
  if (!items) return [];
  if (items === true)
    return shortcuts(rules.mode, rules.kind, weekStartsOn, zh, rules.seconds).map((item) => ({
      label: item.label,
      resolve: (now) => ({ values: item.resolve(now), endIsNow: item.endIsNow }),
    }));
  return items.map(({ label, value }) => ({
    label,
    resolve: (now) => selection(typeof value === 'function' ? value(now) : value),
  }));
}

function hint(issue: Issue, rules: Rules, zh: boolean) {
  const { maxDays, maxSelections } = rules;
  switch (issue) {
    case 'order':
      return zh ? '结束时间不能早于开始时间' : 'End time must follow or equal the start.';
    case 'date':
      return zh ? '请选择日期' : 'Choose a date.';
    case 'time':
      return zh ? '请输入有效的 24 小时时间' : 'Enter a valid 24-hour time.';
    case 'paste':
      return (
        (zh ? '时间未更改。请使用 ' : 'Time unchanged. Use ') +
        (rules.seconds ? 'HH:mm:ss' : 'HH:mm') +
        (zh ? ' 格式。' : '.')
      );
    case 'bounds':
      return zh ? '请选择允许范围内的值' : 'Choose a value within the allowed range.';
    case 'length':
      return zh
        ? '最多可选 ' + maxDays + ' 天'
        : 'Choose at most ' + maxDays + (maxDays === 1 ? ' day.' : ' days.');
    case 'limit':
      return zh
        ? '最多可选 ' + maxSelections + ' 天'
        : 'Select up to ' + maxSelections + (maxSelections === 1 ? ' date.' : ' dates.');
    case 'blocked':
      return zh ? '选区内有不可用日期' : 'A date in this range is unavailable.';
    case 'end':
      return zh ? '请选择结束日期' : 'Choose an end date.';
  }
}

interface EditorProps {
  options: CalendarProps;
  accepted: string[];
  endIsNow?: boolean;
  onCommit: (values: string[], endIsNow?: boolean) => void;
  onCancel: () => void;
}

interface Draft {
  source: string;
  days: string[];
  times: string[];
  anchor?: string;
  error?: Issue;
  endIsNow?: boolean;
  preset?: number;
  cleared?: boolean;
}

function midnight(end: boolean, seconds?: boolean) {
  return end ? (seconds ? '23:59:59' : '23:59') : seconds ? '00:00:00' : '00:00';
}

function initialDraft(accepted: string[], rules: Rules, source: string): Draft {
  const { kind, mode } = rules;
  const days = kind === 'time' ? [] : accepted.map((v) => v.slice(0, 10));
  const times = Array.from({ length: mode === 'range' ? 2 : 1 }, (_, i) => {
    if (kind === 'time') return accepted[i] ?? (rules.seconds ? '::' : ':');
    if (kind !== 'datetime') return '';
    return accepted[i]?.slice(11) ?? midnight(!!i, rules.seconds);
  });
  return { days, times, source };
}

function proposal(state: Draft, kind: Rules['kind']) {
  if (state.cleared) return [];
  if (kind === 'time') return state.times;
  if (kind === 'datetime') return state.days.map((d, i) => d + 'T' + state.times[i]);
  return state.days;
}

function CalendarEditor({ options, accepted, endIsNow, onCommit, onCancel }: EditorProps) {
  const {
    label,
    locale = 'en',
    presentation = 'popover',
    now = clock,
    disabled,
    clearable,
    required,
    weekStartsOn = 1,
    classNames,
  } = options;
  const zh = locale.startsWith('zh');
  const t = (en: string, cn: string) => (zh ? cn : en);
  const [openedAt, setOpenedAt] = React.useState(now);
  const rules = makeRules(options, openedAt);
  const { kind, mode } = rules;
  const multiple = mode === 'multiple',
    range = mode === 'range',
    time = kind !== 'date';
  const confirm = time || (options.confirm ?? multiple);
  const today = localDay(openedAt);
  const source = accepted.join(',') + (endIsNow ? '@now' : '');
  const initial = { ...initialDraft(accepted, rules, source), endIsNow };
  const [pending, setPending] = React.useState<Draft>();
  const state = pending?.source === source ? pending : initial;
  const fallback = options.defaultMonth + '-01';
  const start = clampDay(initial.days[0] ?? (validDay(fallback) ? fallback : today), rules);
  const [cursor, setCursor] = React.useState(start);
  const [lastSource, setLastSource] = React.useState(source);
  if (lastSource !== source) {
    setLastSource(source);
    setPending(undefined);
    if (initial.days.length && !state.days.includes(cursor)) setCursor(start);
  }
  const { days, anchor, times } = state;
  const values = proposal(state, kind);
  const problem = state.cleared ? undefined : validate(values, rules);
  const issue = state.error ?? (state.anchor ? 'end' : pending && problem);
  const canApply = !problem && (!required || values.length > 0) && !anchor;
  const { quickSelect } = options;
  const { seconds } = rules;
  const presets = React.useMemo(
    () =>
      normalizeShortcuts(quickSelect, { mode, kind, seconds }, weekStartsOn, zh).map((item) => ({
        ...item,
        candidate: item.resolve(new Date(openedAt)).values,
      })),
    [quickSelect, mode, kind, seconds, weekStartsOn, zh, openedAt],
  );
  const [custom, setCustom] = React.useState(false);
  const menu = options.quickSelectLayout === 'menu' && presets.length > 0;
  const shortcutsOnly = menu && !custom;
  const panel = React.useRef<HTMLDivElement>(null);
  const [dateList, setDateList] = React.useState<HTMLDivElement | null>(null);
  const removal = React.useRef<number | null>(null);
  const revealDate = React.useRef<string | null>(null);
  useLayout(() => {
    if (revealDate.current !== null) {
      const list = panel.current?.querySelector<HTMLElement>('.mp-cal-list');
      const chip = list?.children[days.indexOf(revealDate.current)];
      revealDate.current = null;
      // Reveal only within the list. Scrolling an ancestor would move the grid.
      if (list && chip && list.scrollWidth > list.clientWidth) {
        const item = chip.getBoundingClientRect();
        const bounds = list.getBoundingClientRect();
        const scale = bounds.width / list.offsetWidth || 1;
        const edge = Math.max(0, Math.min(12 * scale, (bounds.width - item.width) / 2));
        const offset =
          Math.min(0, item.left - bounds.left - edge) + Math.max(0, item.right - bounds.right + edge);
        list.scrollLeft += offset / scale;
      }
    }
    if (removal.current === null) return;
    const buttons = panel.current?.querySelectorAll<HTMLButtonElement>('.mp-cal-list button:enabled');
    const target = buttons?.[Math.min(removal.current, buttons.length - 1)] ?? focusTarget(panel.current);
    removal.current = null;
    target?.focus();
  });
  const focusOnToggle = React.useRef(false);
  function toggleCustom(next: boolean) {
    focusOnToggle.current = true;
    setCustom(next);
  }
  useLayout(() => {
    if (!focusOnToggle.current) return;
    focusOnToggle.current = false;
    const target = shortcutsOnly
      ? panel.current?.querySelector<HTMLElement>('[data-cal-custom]')
      : focusTarget(panel.current);
    target?.focus({ preventScroll: true });
  }, [shortcutsOnly]);
  const { superellipse, reducedMotion } = useMotion();
  function submit(next: Draft, staged: boolean) {
    const proposed = proposal(next, kind);
    const current = now();
    const problem = next.cleared && !required ? undefined : validate(proposed, makeRules(options, current));
    if (problem) {
      setPending({ ...next, error: problem });
      return;
    }
    if (staged) setPending(next);
    else {
      setPending(undefined);
      onCommit(proposed, next.endIsNow);
    }
  }

  function pick(date: string) {
    if (disabled) return;
    if (multiple) {
      const next = days.includes(date) ? days.filter((d) => d !== date) : [...days, date].sort();
      if (rules.maxSelections && next.length > rules.maxSelections) {
        setPending({ ...state, error: 'limit' });
      } else if (!required || next.length || confirm) {
        if (next.length > days.length) revealDate.current = date;
        submit({ source, days: next, times }, confirm);
      }
      return;
    }
    if (range && !anchor) {
      setPending({ source, days: [date], anchor: date, times });
      return;
    }
    const nextDays = range ? [anchor!, date].sort() : [date];
    const next: Draft = { source, days: nextDays, times: [...times] };
    if (range) {
      // Day limits apply before clocks. Keep the first endpoint if the user
      // attempts to cross a blocked date or overshoot the allowed span.
      const dayIssue = validate(nextDays, {
        ...rules,
        kind: 'date',
        min: rules.min?.slice(0, 10),
        max: rules.max?.slice(0, 10),
      });
      if (dayIssue) {
        setPending({ ...state, error: dayIssue });
        return;
      }
    }
    if (kind === 'datetime') {
      for (let i = 0; i < nextDays.length; i++) {
        const d = nextDays[i];
        if (!accepted[i] && times[i] === midnight(!!i, rules.seconds)) {
          if (rules.min?.startsWith(d) && times[i] < rules.min.slice(11)) next.times[i] = rules.min.slice(11);
          if (rules.max?.startsWith(d) && times[i] > rules.max.slice(11)) next.times[i] = rules.max.slice(11);
        }
      }
    }
    submit(next, confirm);
  }

  function choosePreset(item: PickerShortcut, index: number) {
    const current = now();
    setOpenedAt(current);
    const { values: proposed, endIsNow } = item.resolve(new Date(current));
    const problem = validate(proposed, makeRules(options, current));
    if (problem) {
      setPending({ ...state, error: problem });
      return;
    }
    const next = initialDraft(proposed, rules, source);
    if (next.days.length) setCursor(next.days[0]);
    if (shortcutsOnly && options.confirm) toggleCustom(true);
    submit({ ...next, preset: index, endIsNow }, shortcutsOnly ? !!options.confirm : confirm);
  }

  function cancel() {
    setPending(undefined);
    setCursor(start);
    onCancel();
  }
  const summary = kind === 'time' ? '' : formatSelection(days, mode, 'date', locale);
  const summaryText = anchor ? t('From ', '从 ') + summary : summary;
  const empty = t(
    range ? 'Choose a start date' : multiple ? 'Choose dates' : 'Choose a date',
    range ? '请选择开始日期' : multiple ? '选择多个日期' : '选择日期',
  );
  const error = issue && issue !== 'end';
  const showMultiple = !shortcutsOnly && multiple;
  function statusText() {
    if (state.cleared) return t('No selection', '未选择');
    if (issue) return (anchor && issue === 'end' ? summaryText + ' · ' : '') + hint(issue, rules, zh);
    if (kind === 'time') return '';
    if (showMultiple && days.length === 1) return t('1 date', '已选 1 天');
    return summaryText || empty;
  }
  return (
    <div
      className={cn(
        'mp-cal-panel mp:relative mp:text-start mp:mx-auto',
        calendarFontClass,
        classNames?.panel,
      )}
      data-slot="calendar-panel"
      data-kind={kind}
      role="group"
      aria-label={label}
      ref={panel}
      data-shortcuts={shortcutsOnly || undefined}
      {...feedbackKeyboard}
      style={cornerStyle(superellipse)}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && presentation !== 'popover' && (pending || presentation === 'expand')) {
          e.preventDefault();
          e.stopPropagation();
          cancel();
        }
      }}
    >
      {menu && custom && (
        <Button
          variant="ghost"
          size="compact"
          className="mp-cal-back-presets"
          disabled={disabled}
          onClick={() => {
            setPending(undefined);
            toggleCustom(false);
          }}
        >
          <Icon name="chevron-left" size={16} className="mp-cal-back" />
          {t('Quick select', '快捷选择')}
        </Button>
      )}
      {!shortcutsOnly && kind !== 'time' && (
        <CalendarGrid
          locale={locale}
          day={clampDay(cursor, rules)}
          firstDay={weekStartsOn}
          today={today}
          onNavigate={setCursor}
          values={days}
          anchor={anchor}
          onPick={pick}
          rules={rules}
          disabled={disabled}
          classNames={classNames}
        />
      )}
      {presets.length > 0 && (!menu || shortcutsOnly) && (
        <div
          role="group"
          aria-label={t('Quick select', '快捷选择')}
          className={cn(
            'mp-cal-presets mp:flex mp:flex-wrap mp:items-center mp:justify-center mp:gap-[0.375rem] mp:py-[0.5rem]',
            classNames?.presets,
          )}
          data-slot="calendar-presets"
        >
          {presets.map((item, i) => {
            const { candidate } = item;
            const issue = validate(candidate, rules);
            const picked =
              !issue &&
              !anchor &&
              candidate.join(',') === values.join(',') &&
              (state.preset === undefined || state.preset === i);
            const action = (
              <Button
                className="mp-cal-preset"
                variant="ghost"
                size="compact"
                onClick={() => {
                  if (!issue) choosePreset(item, i);
                }}
                onPointerDown={(event) => {
                  if (issue) event.preventDefault();
                }}
                onKeyDown={(event) => {
                  if (issue && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
                }}
                disabled={disabled}
                aria-disabled={!!issue || undefined}
                aria-pressed={picked}
                data-mp-feedback={issue ? 'off' : undefined}
              >
                {item.label}
                {shortcutsOnly && picked && <Icon name="check" size={16} />}
              </Button>
            );
            return (
              <Tooltip key={i} content={issue && !disabled ? hint(issue, rules, zh) : undefined}>
                {action}
              </Tooltip>
            );
          })}
          {shortcutsOnly && (
            <Button
              data-cal-custom=""
              disabled={disabled}
              className="mp-cal-preset"
              variant="ghost"
              size="compact"
              onClick={() => toggleCustom(true)}
            >
              {range ? t('Custom range', '自定义范围') : t('Custom', '自定义')}
              <Icon name="chevron-right" size={16} className="mp-cal-next" />
            </Button>
          )}
        </div>
      )}
      {!shortcutsOnly && time && (
        <div
          className="mp-cal-clocks mp:flex mp:items-center mp:justify-center mp:gap-[0.75rem] mp:py-[0.375rem] mp:flex-wrap"
          data-slot="calendar-clocks"
        >
          {times.map((v, i) => (
            <CalendarTime
              key={i}
              value={v}
              disabled={disabled}
              classNames={classNames}
              zh={zh}
              label={range ? (i === 0 ? t('Start', '开始时间') : t('End', '结束时间')) : t('Time', '时间')}
              onInvalidPaste={() => setPending({ ...state, error: 'paste' })}
              onChange={(value) => {
                const copy = [...times];
                copy[i] = value;
                setPending({ source, days, anchor, times: copy });
              }}
            />
          ))}
        </div>
      )}
      {((!shortcutsOnly && (range || multiple || (kind === 'datetime' && days.length > 0))) || issue) && (
        <div className={showMultiple ? 'mp-cal-selection' : undefined}>
          <div
            className={cn(
              'mp-cal-status mp:py-[0.375rem] mp:min-h-[1.25rem] mp:text-center mp:text-control-sm mp:text-muted-foreground mp:wrap-anywhere',
              classNames?.status,
            )}
            data-slot="calendar-status"
            role="status"
            data-error={error || undefined}
          >
            {statusText()}
          </div>
          {showMultiple && days.length > 0 && (
            <div
              ref={setDateList}
              className="mp-cal-list mp:flex mp:items-center mp:gap-[0.375rem]"
              data-slot="calendar-selected-list"
              aria-label={t('Selected dates', '已选日期')}
              role="group"
            >
              {days.map((d, i) => (
                <Button
                  key={d}
                  className="mp-cal-preset"
                  variant="ghost"
                  size="compact"
                  disabled={disabled || (required && !confirm && days.length === 1)}
                  aria-label={
                    t('Remove ', '移除 ') +
                    formatDay(d, locale, { year: 'numeric', month: 'short', day: 'numeric' })
                  }
                  onClick={(e) => {
                    if (e.detail === 0) removal.current = i;
                    pick(d);
                  }}
                >
                  {formatDay(d, locale, {
                    month: 'short',
                    day: 'numeric',
                    year: d.slice(0, 4) !== cursor.slice(0, 4) ? 'numeric' : undefined,
                  })}
                  <Icon name="x" size={12} />
                </Button>
              ))}
            </div>
          )}
          {showMultiple && dateList && <ScrollEdges viewport={dateList} orientation="horizontal" />}
        </div>
      )}
      {((!shortcutsOnly && (confirm || (anchor && presentation === 'inline'))) ||
        (clearable && !required && (!shortcutsOnly || accepted.length > 0))) && (
        <div
          className={cn(
            'mp-cal-actions mp:flex mp:items-center mp:justify-end mp:gap-[0.375rem] mp:pt-[0.625rem] mp:flex-wrap',
            classNames?.actions,
          )}
          data-slot="calendar-actions"
        >
          {clearable && !required && (
            <Button
              size="compact"
              variant="ghost"
              className="mp-cal-clear"
              disabled={
                disabled ||
                !!state.cleared ||
                !(days.length || (kind === 'time' && times.some((s) => /\d/.test(s))))
              }
              onClick={() => {
                if (shortcutsOnly && options.confirm) toggleCustom(true);
                submit(
                  { ...initialDraft([], rules, source), cleared: true },
                  shortcutsOnly ? !!options.confirm : confirm,
                );
              }}
            >
              {t('Clear', '清空')}
            </Button>
          )}
          {!shortcutsOnly && (confirm || anchor) && (
            <Button size="compact" variant="ghost" disabled={disabled} onClick={cancel}>
              {presentation === 'inline' ? t('Reset', '重置') : t('Cancel', '取消')}
            </Button>
          )}
          {!shortcutsOnly && confirm && (
            <Button
              size="compact"
              data-calendar-apply=""
              disabled={disabled || !canApply}
              onClick={() => submit(state, false)}
            >
              {t('Apply', '应用')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function CalendarExpansion({
  open = true,
  children,
  id,
  onProgress,
  onFolded,
}: {
  open?: boolean;
  children: React.ReactNode;
  id?: string;
  onProgress?: (value: number) => void;
  onFolded?: () => void;
}) {
  const { stiffness, damping } = useMotion();
  const p = useSpring(open ? 1 : 0, {
    // Closing momentum must not carry a reopened editor back below its pointer threshold.
    resetVelocity: open,
    precision: 0.002,
    stiffness: stiffness * 0.22,
    damping: Math.max(0.86, damping),
  });
  const progress = Math.max(0, Math.min(1, p));
  const show = open || progress > 0.001;
  // An unfolding popup is positioned at full size. If its shortcuts turn
  // into a taller editor during that time, the first measured height must
  // be the editor's, or the old menu can clip Apply between press and release.
  const natural = !id && open && progress < 1;
  const { ref: body, viewport, revealFocus } = useIntrinsicHeight(show && !natural);
  const rise = 1 - Math.pow(1 - Math.min(1, progress / 0.78), 2);
  const reveal = Math.min(1, Math.max(0, (progress - 0.71) / 0.27));
  useLayout(() => {
    if (body.current) body.current.inert = !open;
  }, [open]);
  useLayout(() => {
    onProgress?.(progress);
  }, [open, progress, onProgress]);
  const folded = !open && progress === 0;
  // Before the first spring step a keyboard commit can go straight from
  // open at zero to closed at zero. Let the parent Popover commit its own
  // close and attach its actions ref before completing that close.
  React.useEffect(() => {
    if (folded) onFolded?.();
  }, [folded, onFolded]);
  return (
    <div
      className={id ? 'mp-cal-expansion' : 'mp-cal-window'}
      id={id}
      aria-hidden={!open}
      data-arriving={reveal < 0.55 || undefined}
      ref={viewport}
      onFocusCapture={(event) => {
        if (event.target.matches(':focus-visible')) revealFocus();
      }}
      style={
        {
          // Keep the measured height through exit to avoid resizing the
          // positioner during its own observer delivery.
          height: show
            ? id
              ? 'calc(var(--mp-intrinsic-height) * ' + rise + ')'
              : natural
                ? 'auto'
                : 'var(--mp-intrinsic-height, auto)'
            : 0,
          '--mp-cal-reveal': reveal,
        } as React.CSSProperties
      }
    >
      <UnfoldProgress.Provider value={progress}>
        <div ref={body}>{show && children}</div>
      </UnfoldProgress.Provider>
    </div>
  );
}

function focusTarget(node: HTMLElement | null) {
  return (
    node?.querySelector<HTMLElement>(
      '[data-cal-current], .mp-cal-clock input, [data-shortcuts] .mp-cal-preset:enabled:not([aria-disabled="true"])',
    ) ?? null
  );
}

/** A local date, date range, date set or wall-clock interval. Values use
 * YYYY-MM-DD, HH:mm or YYYY-MM-DDTHH:mm without an implicit UTC conversion. */
export function Calendar(props: CalendarProps) {
  const {
    presentation = 'popover',
    mode = 'single',
    type = 'date',
    label,
    locale = 'en',
    size: requestedSize,
    className,
    classNames,
    disabled,
    required,
    name,
    form,
    open,
    defaultOpen = false,
    onOpenChange,
  } = props;
  const size = useMorphicDensity(requestedSize);
  const root = React.useRef<HTMLDivElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const popup = React.useRef<HTMLDivElement>(null);
  const popupActions = React.useRef<Popover.Root.Actions>(null);
  const popupHadFocus = React.useRef(false);
  const id = React.useId();
  const zh = locale.startsWith('zh');
  const { superellipse, reducedMotion } = useMotion();
  const inline = presentation === 'inline';
  const expand = presentation === 'expand';
  const initial = React.useRef(selection(props.defaultValue));
  const [internal, setInternal] = React.useState(initial.current);
  const [localOpen, setLocalOpen] = React.useState(defaultOpen);
  const [version, setVersion] = React.useState(0);
  const [invalid, setInvalid] = React.useState(false);
  const active = inline || (!disabled && (open ?? localOpen));
  // The popup can still be finishing its exit when the trigger is pressed.
  // Start a clean draft on actual re-entry, including controlled open changes.
  const [session, setSession] = React.useState({ active, index: 0 });
  if (active !== session.active) setSession({ active, index: session.index + Number(active) });
  const portal = usePortalSettings(trigger, presentation === 'popover' && active);
  const { values: accepted, endIsNow } = props.value === undefined ? internal : selection(props.value);
  const rules = makeRules(props, (props.now ?? clock)());
  const valid =
    accepted.every((v) => validValue(v, type, rules.seconds)) &&
    (accepted.length === 0 || mode === 'multiple' || accepted.length === (mode === 'range' ? 2 : 1));
  const issue = accepted.length ? (validate(accepted, rules) ?? (!valid ? 'date' : undefined)) : undefined;
  const current = valid ? accepted : [];
  const hasValue = !issue && current.length > 0;
  const signal = invalid && !hasValue && (required || !!issue) && !disabled;
  const previousOpen = React.useRef(active);
  const previousPopoverOpen = React.useRef(active);

  function acceptOpen(next: boolean) {
    if (inline || next === active || (disabled && next)) return;
    if (open === undefined) setLocalOpen(next);
    onOpenChange?.(next);
  }

  function changeOpen(next: boolean) {
    // Route internal closes through Base UI so that its focus and dismissal
    // lifecycle can remain in the closing phase until the spring settles.
    if (!next && !inline && !expand && active && popupActions.current) {
      popupActions.current.close();
      return;
    }
    acceptOpen(next);
  }

  const paintPopupProgress = React.useCallback((progress: number) => {
    const node = popup.current;
    if (!node) return;
    node.style.setProperty('--mp-cal-unfold', String(progress));
    const source = trigger.current?.getBoundingClientRect();
    if (source?.width) node.style.setProperty('--mp-cal-source-width', source.width + 'px');
    if (source?.height) node.style.setProperty('--mp-cal-source-height', source.height + 'px');
  }, []);
  const finishPopup = React.useCallback(() => popupActions.current?.unmount(), []);

  function commit(values: string[], endIsNow?: boolean) {
    if (disabled || (!values.length && required)) return;
    if (props.value === undefined) setInternal({ values, endIsNow });
    if (props.mode === 'range')
      props.onValueChange?.(
        values.length
          ? {
              start: values[0],
              end: values[1],
              ...(endIsNow ? { endIsNow: true } : {}),
            }
          : null,
      );
    else if (props.mode === 'multiple') props.onValueChange?.([...values]);
    else props.onValueChange?.(values[0] ?? null);
    if (mode === 'multiple' && props.confirm === false) return;
    if (presentation === 'popover' || (expand && (props.confirm || mode === 'multiple' || type !== 'date')))
      changeOpen(false);
  }

  useFormReset(
    root,
    form,
    () => {},
    () => {
      if (props.value === undefined) setInternal(initial.current);
      setInvalid(false);
      setVersion((v) => v + 1);
      changeOpen(false);
    },
  );
  useLayout(() => {
    if (hasValue) setInvalid(false);
  }, [hasValue]);
  useLayout(() => {
    if (!inline && !expand && !active && previousPopoverOpen.current && popupHadFocus.current) {
      trigger.current?.focus({ preventScroll: true });
      popupHadFocus.current = false;
    }
    previousPopoverOpen.current = active;
  }, [active, inline, expand]);
  useLayout(() => {
    if (!expand) return;
    const node = root.current;
    if (active && !previousOpen.current && trigger.current?.matches(':focus-visible')) {
      focusTarget(node)?.focus({ preventScroll: true });
    } else if (
      !active &&
      previousOpen.current &&
      (node?.contains(document.activeElement) || document.activeElement === document.body)
    ) {
      trigger.current?.focus({ preventScroll: true });
    }
    previousOpen.current = active;
  }, [active, expand]);
  React.useEffect(() => {
    const node = root.current;
    if (!node || !expand || !active) return;
    const closeOnExit = (e: Event) => {
      if (e.target instanceof Node && !node.contains(e.target)) changeOpen(false);
    };
    const doc = node.ownerDocument;
    doc.addEventListener('pointerdown', closeOnExit);
    doc.addEventListener('focusin', closeOnExit);
    return () => {
      doc.removeEventListener('pointerdown', closeOnExit);
      doc.removeEventListener('focusin', closeOnExit);
    };
  }, [active, expand, open, onOpenChange]);

  const placeholder =
    props.placeholder ??
    (type === 'time'
      ? mode === 'range'
        ? zh
          ? '选择时段'
          : 'Pick a time range'
        : zh
          ? '选择时间'
          : 'Pick a time'
      : mode === 'range'
        ? zh
          ? '选择日期范围'
          : 'Pick a date range'
        : mode === 'multiple'
          ? zh
            ? '选择多个日期'
            : 'Pick dates'
          : zh
            ? '选择日期'
            : 'Pick a date');
  const range =
    mode === 'range' && current.length === 2
      ? formatCalendarRange({ start: current[0], end: current[1], endIsNow }, locale)
      : undefined;
  const text = range?.label ?? (formatSelection(current, mode, type, locale) || placeholder);
  const detail = range && range.label !== range.detail ? range.detail : undefined;
  const action = (
    <Button
      className={cn('mp-cal-trigger', classNames?.trigger)}
      data-slot="calendar-trigger"
      size={size}
      ref={trigger}
      aria-label={[label === text ? null : label, text, detail].filter(Boolean).join(', ')}
      aria-invalid={signal || undefined}
      aria-describedby={signal ? id + '-error' : undefined}
      aria-expanded={active}
      aria-controls={expand ? id : undefined}
      onClick={expand ? () => changeOpen(!active) : undefined}
      disabled={disabled}
      variant="primary"
    >
      <Icon name={type === 'time' ? 'clock-3' : 'calendar-days'} size={17} />
      <TextTransition>{text}</TextTransition>
    </Button>
  );
  const editor = (
    <CalendarEditor
      key={[mode, type, props.precision, session.index, version].join('-')}
      options={props}
      accepted={current}
      endIsNow={endIsNow}
      onCommit={commit}
      onCancel={() => changeOpen(false)}
    />
  );
  return (
    <div
      className={cn(
        'mp-calendar mp:relative mp:inline-flex mp:flex-col mp:items-center mp:max-w-full mp:min-w-0 mp:align-middle',
        calendarFontClass,
        classNames?.root,
        className,
      )}
      data-slot="calendar"
      data-presentation={presentation}
      data-open={active || undefined}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      ref={root}
      style={cornerStyle(superellipse)}
      onKeyDown={(e) => {
        if (expand && active && e.key === 'Escape' && !e.defaultPrevented) {
          e.stopPropagation();
          e.preventDefault();
          changeOpen(false);
        }
      }}
    >
      {inline ? (
        editor
      ) : expand ? (
        <>
          <Tooltip content={!disabled && !active ? detail : undefined}>{action}</Tooltip>
          <CalendarExpansion id={id} open={active}>
            {editor}
          </CalendarExpansion>
        </>
      ) : (
        <Popover.Root
          open={active}
          actionsRef={popupActions}
          onOpenChange={(next, details) => {
            if (!next && !reducedMotion) details.preventUnmountOnClose();
            acceptOpen(next);
          }}
        >
          <Tooltip content={!disabled && !active ? detail : undefined}>
            <Popover.Trigger render={action} aria-describedby={signal ? id + '-error' : undefined} />
          </Tooltip>
          <Popover.Portal keepMounted>
            <Popover.Positioner
              className={cn('mp-overlay-positioner mp-cal-positioner', classNames?.positioner)}
              data-slot="calendar-positioner"
              dir={portal.dir}
              positionMethod="fixed"
              sticky
              align="center"
              sideOffset={4}
              collisionPadding={8}
            >
              <Popover.Popup
                ref={popup}
                className={cn(
                  'mp-cal-popup mp:w-[min(21.5rem,calc(100vw-16px),var(--available-width,100vw))] mp:p-[1rem] mp:overflow-auto mp:bg-popover mp:border mp:border-solid mp:border-floating-border',
                  calendarFontClass,
                  classNames?.popup,
                )}
                data-slot="calendar-popup"
                aria-label={label}
                dir={portal.dir}
                initialFocus={(interaction) =>
                  interaction === 'keyboard' ? (focusTarget(popup.current) ?? true) : popup.current
                }
                data-mp-theme={portal.theme}
                data-mp-feedback-reduced={reducedMotion ? '' : undefined}
                style={{ ...cornerStyle(superellipse), ...portal.style }}
                onFocusCapture={() => {
                  popupHadFocus.current = true;
                }}
                onBlurCapture={(event) => {
                  if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
                    popupHadFocus.current = false;
                  }
                }}
              >
                <CalendarExpansion open={active} onProgress={paintPopupProgress} onFolded={finishPopup}>
                  {editor}
                </CalendarExpansion>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
      {name &&
        hasValue &&
        current.map((value, i) => (
          <input
            key={i}
            type="hidden"
            name={typeof name === 'string' ? name : name[i]}
            form={form}
            value={value}
            disabled={disabled}
          />
        ))}
      {(required || issue) && (
        <input
          className="mp-cal-required"
          aria-label={label}
          tabIndex={-1}
          type="text"
          form={form}
          required
          disabled={disabled}
          value={hasValue ? '1' : ''}
          onChange={() => {}}
          onInvalid={(e) => {
            e.preventDefault();
            setInvalid(true);
            (trigger.current ?? focusTarget(root.current))?.focus();
          }}
        />
      )}
      {signal && (
        <span
          role="alert"
          className="mp-cal-error mp:py-[0.375rem] mp:min-h-[1.25rem] mp:text-center mp:text-control-sm mp:wrap-anywhere"
          data-slot="calendar-error"
          id={id + '-error'}
        >
          {issue ? hint(issue, rules, zh) : zh ? '请选择' + label : 'Choose a value for ' + label + '.'}
        </span>
      )}
    </div>
  );
}
