'use client';

import * as React from 'react';
import { useFormReset } from './form-state.js';
import { useMotion, useSpring } from './motion.js';
import { RollingNumber } from './rolling-number.js';

export interface SliderProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'children' | 'defaultValue' | 'max' | 'min' | 'onChange' | 'readOnly' | 'step' | 'type' | 'value'
> {
  /** Visible and accessible name of the range input. */
  label: string;
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  /** Printed after the value and included in the accessible value text. */
  suffix?: string;
  showValue?: boolean;
  /** Reports each requested value. Cancelling a drag requests its starting value. */
  onValueChange?: (value: number) => void;
  /** Optional Intl formatting for the rolling number. */
  format?: Intl.NumberFormatOptions;
  locale?: string | string[];
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function decimalPlaces(number: number): number {
  if (!Number.isFinite(number)) return 0;
  const [digits, exponent = '0'] = String(number).toLowerCase().split('e');
  return Math.min(12, Math.max(0, (digits.split('.')[1]?.length ?? 0) - Number(exponent)));
}

/** A compact native range control with a spring-driven material response. */
export const Slider = React.forwardRef<HTMLInputElement, SliderProps>(function Slider(
  {
    label,
    value,
    defaultValue,
    min = 0,
    max = 100,
    step = 1,
    suffix = '',
    showValue = true,
    onValueChange,
    format,
    locale,
    id,
    className,
    style,
    disabled = false,
    form,
    onPointerDown,
    onPointerUp,
    onPointerCancel,
    onPointerEnter,
    onPointerLeave,
    onKeyDown,
    onKeyUp,
    onBlur,
    'aria-valuetext': ariaValueText,
    ...inputProps
  },
  forwardedRef,
) {
  const low = Number.isFinite(min) ? min : 0;
  const high = Number.isFinite(max) ? Math.max(low, max) : Math.max(low, 100);
  const increment = Number.isFinite(step) && step > 0 ? step : 1;
  const precision = Math.max(decimalPlaces(low), decimalPlaces(increment));
  const normalize = (number: number) => {
    const raw = Number.isFinite(number) ? number : low + (high - low) / 2;
    if (low === high) return low;
    const lastStep = Math.max(0, Math.floor((high - low) / increment + 1e-9));
    const steps = clamp(Math.round((clamp(raw, low, high) - low) / increment), 0, lastStep);
    return clamp(Number((low + steps * increment).toFixed(precision)), low, high);
  };
  const initial = React.useRef(normalize(defaultValue ?? low + (high - low) / 2));
  const [internal, setInternal] = React.useState(initial.current);
  const actual = normalize(value === undefined ? internal : value);
  const [hovered, setHovered] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const actualRef = React.useRef(actual);
  const changed = React.useRef(onValueChange);
  const gesture = React.useRef<{ id: number; start: number } | null>(null);
  const cancelled = React.useRef<number | null>(null);
  const cleanupTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const { reducedMotion } = useMotion();
  const press = clamp(useSpring(pressed ? 1 : hovered ? 0.28 : 0), 0, 1);
  const fill = high > low ? ((actual - low) * 100) / (high - low) : 0;
  const digits = increment < 1 ? Math.max(2, precision) : precision;
  const numberFormat =
    format ?? (digits ? { minimumFractionDigits: digits, maximumFractionDigits: digits } : undefined);
  actualRef.current = actual;
  changed.current = onValueChange;
  React.useImperativeHandle(forwardedRef, () => input.current as HTMLInputElement, []);

  const update = (next: number) => {
    const accepted = normalize(next);
    if (Object.is(accepted, actualRef.current)) return;
    if (value === undefined) {
      actualRef.current = accepted;
      setInternal(accepted);
    }
    changed.current?.(accepted);
  };
  const latestUpdate = React.useRef(update);
  latestUpdate.current = update;

  const reset = () => normalize(value === undefined ? initial.current : value);
  useFormReset(
    root,
    form,
    () => {
      const element = input.current;
      if (!element) return;
      const previous = element.value;
      element.defaultValue = String(reset());
      element.value = previous;
    },
    () => {
      const next = reset();
      if (value === undefined) setInternal(next);
      if (input.current) input.current.value = String(next);
      actualRef.current = next;
      gesture.current = null;
      cancelled.current = null;
      setPressed(false);
    },
  );

  React.useEffect(() => {
    const owner = input.current?.ownerDocument;
    if (!owner) return;
    const release = (event: PointerEvent) => {
      if (gesture.current?.id === event.pointerId) {
        gesture.current = null;
        setPressed(false);
      }
      if (cancelled.current === event.pointerId) {
        setPressed(false);
        // Firefox may emit a final native input after pointerup. Keep the
        // cancellation through that dispatch and release it on the next task.
        if (cleanupTimer.current) clearTimeout(cleanupTimer.current);
        cleanupTimer.current = setTimeout(() => {
          if (cancelled.current === event.pointerId) cancelled.current = null;
        }, 0);
      }
    };
    const cancel = (event: PointerEvent) => {
      if (gesture.current?.id !== event.pointerId) return;
      const start = gesture.current.start;
      gesture.current = null;
      cancelled.current = event.pointerId;
      setPressed(false);
      latestUpdate.current(start);
    };
    const blur = () => {
      if (!gesture.current) return;
      const { start } = gesture.current;
      gesture.current = null;
      cancelled.current = null;
      setPressed(false);
      latestUpdate.current(start);
    };
    owner.addEventListener('pointerup', release, true);
    owner.addEventListener('pointercancel', cancel, true);
    owner.defaultView?.addEventListener('blur', blur);
    return () => {
      owner.removeEventListener('pointerup', release, true);
      owner.removeEventListener('pointercancel', cancel, true);
      owner.defaultView?.removeEventListener('blur', blur);
      if (cleanupTimer.current) clearTimeout(cleanupTimer.current);
    };
  }, []);

  React.useEffect(() => {
    if (!disabled) return;
    gesture.current = null;
    cancelled.current = null;
    setPressed(false);
    setHovered(false);
  }, [disabled]);

  return (
    <div
      ref={root}
      className={['mp-slider', className].filter(Boolean).join(' ')}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
    >
      <div className="mp-slider__header">
        <label htmlFor={inputId}>{label}</label>
        {showValue && (
          <span className="mp-slider__value" aria-hidden="true">
            <RollingNumber value={actual} locale={locale} format={numberFormat} stagger={10} />
            {suffix && <span className="mp-slider__unit">{suffix}</span>}
          </span>
        )}
      </div>
      <input
        {...inputProps}
        ref={input}
        id={inputId}
        type="range"
        form={form}
        className="mp-slider__input"
        min={low}
        max={high}
        step={increment}
        value={actual}
        disabled={disabled}
        aria-valuetext={ariaValueText ?? (suffix ? `${actual} ${suffix}` : undefined)}
        style={
          {
            '--mp-slider-fill': `${fill}%`,
            '--mp-slider-press': reducedMotion ? 0 : press,
            ...style,
          } as React.CSSProperties
        }
        onChange={(event) => {
          if (cancelled.current !== null) {
            event.currentTarget.value = String(actualRef.current);
            return;
          }
          update(event.currentTarget.valueAsNumber);
        }}
        onPointerDown={(event) => {
          onPointerDown?.(event);
          if (event.defaultPrevented || disabled || !event.isPrimary || event.button !== 0) return;
          gesture.current = { id: event.pointerId, start: actualRef.current };
          cancelled.current = null;
          setPressed(true);
        }}
        onPointerUp={(event) => {
          onPointerUp?.(event);
        }}
        onPointerCancel={(event) => {
          onPointerCancel?.(event);
        }}
        onPointerEnter={(event) => {
          if (!disabled && event.pointerType !== 'touch') setHovered(true);
          onPointerEnter?.(event);
        }}
        onPointerLeave={(event) => {
          setHovered(false);
          onPointerLeave?.(event);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented || disabled) return;
          if (cancelled.current !== null && event.key !== 'Escape') cancelled.current = null;
          if (event.key === 'Escape' && gesture.current) {
            const { id: pointerId, start } = gesture.current;
            gesture.current = null;
            cancelled.current = pointerId;
            setPressed(false);
            latestUpdate.current(start);
            event.preventDefault();
            event.stopPropagation();
          } else if (
            ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(
              event.key,
            )
          )
            setPressed(true);
        }}
        onKeyUp={(event) => {
          setPressed(false);
          onKeyUp?.(event);
        }}
        onBlur={(event) => {
          setPressed(false);
          onBlur?.(event);
        }}
      />
    </div>
  );
});
