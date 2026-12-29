'use client';

import * as React from 'react';
import { cn } from '../../../lib/utils.js';
import type { CalendarClassNames } from './calendar.js';
import { pad, validTime } from './calendar-model.js';

interface ClockProps {
  label: string;
  value: string;
  zh: boolean;
  disabled?: boolean;
  classNames?: CalendarClassNames;
  onChange: (value: string) => void;
  onInvalidPaste: () => void;
}

// A whole clock is pasted atomically. The native two-character maxLength
// would otherwise turn an invalid paste like "12:92" into a valid hour.
export function CalendarTime({
  label,
  value,
  zh,
  disabled,
  onChange,
  onInvalidPaste,
  classNames,
}: ClockProps) {
  const refs = React.useRef<(HTMLInputElement | null)[]>([]);
  const parts = value.split(':');
  const seconds = parts.length === 3;
  function write(index: number, text: string) {
    const next = [...parts];
    next[index] = text;
    onChange(next.join(':'));
  }
  return (
    <div
      className={cn('mp-cal-clock mp:flex-1 mp:font-semibold mp:text-[0.8125rem]', classNames?.clock)}
      data-slot="calendar-clock"
      role="group"
      aria-label={label}
    >
      <span aria-hidden="true">{label}</span>
      <div
        className={cn(
          'mp-cal-time mp:flex mp:items-center mp:justify-center mp:gap-[0.125rem] mp:p-[0.25rem] mp:bg-secondary mp:text-[0.9375rem]',
          classNames?.time,
        )}
        data-slot="calendar-time"
        data-seconds={seconds || undefined}
      >
        {parts.map((text, i) => {
          const max = i === 0 ? 23 : 59;
          const part = (zh ? ['小时', '分钟', '秒'] : ['hours', 'minutes', 'seconds'])[i];
          const invalid = text !== '' && Number(text) > max;
          return (
            <React.Fragment key={part}>
              {i > 0 && <span aria-hidden="true">:</span>}
              <input
                className={classNames?.timeInput}
                data-slot="calendar-time-input"
                type="text"
                ref={(el) => {
                  refs.current[i] = el;
                }}
                role="spinbutton"
                inputMode="numeric"
                autoComplete="off"
                maxLength={2}
                placeholder="– –"
                aria-label={label + ' ' + part}
                disabled={disabled}
                aria-valuemin={0}
                aria-valuemax={max}
                aria-invalid={invalid || undefined}
                aria-valuenow={text !== '' && !invalid ? Number(text) : undefined}
                value={text}
                onFocus={(e) => e.currentTarget.select()}
                onClick={(e) => e.currentTarget.select()}
                onChange={(e) => {
                  const next = e.currentTarget.value;
                  if (/^\d{0,2}$/.test(next)) {
                    write(i, next);
                    if (next.length === 2 && Number(next) <= max) refs.current[i + 1]?.focus();
                  }
                }}
                onBlur={(e) => {
                  const raw = e.currentTarget.value;
                  if (raw.length === 1) write(i, '0' + raw);
                }}
                onPaste={(e) => {
                  const time = e.clipboardData.getData('text').trim();
                  if (!time || /^\d{1,2}$/.test(time)) return;
                  e.preventDefault();
                  const clock = time.includes(':')
                    ? time.replace(/^(\d):/, '0$1:')
                    : time.replace(
                        /^(\d{2})(\d{2})(\d{2})?$/,
                        (_all, h, m, s) => h + ':' + m + (s ? ':' + s : ''),
                      );
                  if (validTime(clock, seconds)) onChange(clock);
                  else onInvalidPaste();
                }}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
                  if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
                    e.preventDefault();
                    const step = e.key === 'ArrowUp' ? 1 : -1;
                    const next =
                      e.key === 'Home'
                        ? 0
                        : e.key === 'End'
                          ? max
                          : (Number(text) + max + 1 + step) % (max + 1);
                    write(i, pad(next));
                    e.currentTarget.select();
                  } else if ((e.key === ':' || e.key === 'ArrowRight') && i < parts.length - 1) {
                    e.preventDefault();
                    refs.current[i + 1]?.focus();
                  } else if (e.key === 'ArrowLeft' && i > 0) {
                    e.preventDefault();
                    refs.current[i - 1]?.focus();
                  } else if (e.key === 'Backspace' && !text && i > 0) {
                    e.preventDefault();
                    refs.current[i - 1]?.focus();
                  } else if (e.key === 'Enter') {
                    // The picker, never an outer form, owns the unfinished time.
                    e.preventDefault();
                    const panel = e.currentTarget.closest('.mp-cal-panel');
                    const apply = () =>
                      panel?.querySelector<HTMLButtonElement>('[data-calendar-apply]')?.focus();
                    if (text.length === 1) {
                      const field = e.currentTarget;
                      write(i, '0' + text);
                      // Let the draft revalidate before attempting to focus Apply.
                      requestAnimationFrame(() => {
                        if (field.matches(':focus')) apply();
                      });
                    } else apply();
                  }
                }}
              />
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
