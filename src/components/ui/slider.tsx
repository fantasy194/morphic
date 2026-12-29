'use client';

import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { RollingNumber } from './rolling-number.js';
import { useRangeState, type RangeState } from '../../hooks/range-state.js';
import { MagneticSliderView } from './magnetic-slider.js';
import { FieldLabel } from './field-label.js';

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
  /** Join the thumb to a maximum-value shortcut when it reaches the end. */
  magneticStop?: boolean;
  /** The fraction of the range in which a released pointer snaps to the maximum. */
  snapThreshold?: number;
  /** Accessible name for the optional maximum-value shortcut. */
  maxActionLabel?: string;
  /** Optional visual for the maximum-value shortcut. Defaults to the infinity mark. */
  maxIcon?: React.ReactNode;
  /** Called when a changed value is committed. A cancelled drag is never committed. */
  onValueCommitted?: (value: number) => void;
  /** Visually hide the label while retaining its accessible name. */
  hideLabel?: boolean;
  /** A custom visual readout. Supply getAriaValueText if it is not text. */
  formatValue?: (value: number) => React.ReactNode;
  getAriaValueText?: (value: number) => string;
  startLabel?: React.ReactNode;
  endLabel?: React.ReactNode;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function CompactSlider({ options, range }: { options: SliderProps; range: RangeState }) {
  const {
    label,
    value: _value,
    defaultValue: _defaultValue,
    min: _min,
    max: _max,
    step: _step,
    suffix = '',
    showValue = true,
    onValueChange: _onValueChange,
    onValueCommitted,
    format,
    locale,
    magneticStop: _magneticStop,
    snapThreshold: _snapThreshold,
    maxActionLabel: _maxActionLabel,
    maxIcon: _maxIcon,
    hideLabel,
    formatValue,
    getAriaValueText,
    startLabel,
    endLabel,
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
  } = options;
  const {
    low,
    high,
    increment,
    precision,
    actual,
    actualRef,
    requestedRef,
    root,
    input,
    setInput,
    resetGesture,
    update,
  } = range;
  const [hovered, setHovered] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);
  const gesture = React.useRef<{ id: number; start: number } | null>(null);
  const cancelled = React.useRef<number | null>(null);
  const cleanupTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const committed = React.useRef(onValueCommitted);
  committed.current = onValueCommitted;
  const generatedId = React.useId();
  const inputId = id ?? generatedId;
  const { reducedMotion } = useMotion();
  const press = clamp(useSpring(pressed ? 1 : hovered ? 0.28 : 0), 0, 1);
  const fill = high > low ? ((actual - low) * 100) / (high - low) : 0;
  const digits = increment < 1 ? Math.max(2, precision) : precision;
  const numberFormat =
    format ?? (digits ? { minimumFractionDigits: digits, maximumFractionDigits: digits } : undefined);
  const latestUpdate = React.useRef(update);
  latestUpdate.current = update;
  resetGesture.current = () => {
    gesture.current = null;
    cancelled.current = null;
    setPressed(false);
  };

  React.useEffect(() => {
    const owner = input.current?.ownerDocument;
    if (!owner) return;
    const release = (event: PointerEvent) => {
      if (gesture.current?.id === event.pointerId) {
        const start = gesture.current.start;
        gesture.current = null;
        setPressed(false);
        if (!Object.is(start, requestedRef.current)) committed.current?.(requestedRef.current);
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
    if (gesture.current) latestUpdate.current(gesture.current.start);
    gesture.current = null;
    cancelled.current = null;
    setPressed(false);
    setHovered(false);
  }, [disabled]);

  return (
    <div
      ref={root}
      data-slot="slider"
      className={cn('mp-slider mp:min-w-0 mp:w-full mp:text-foreground mp:font-control', className)}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
    >
      <div
        data-slot="slider-header"
        className="mp-slider__header mp:flex mp:items-center mp:justify-between mp:min-h-[22px] mp:gap-3 mp:text-[14px] mp:font-[630] mp:leading-[1.25]"
      >
        <FieldLabel htmlFor={inputId} className={hideLabel ? 'mp-liquid-sr-only' : undefined}>
          {label}
        </FieldLabel>
        {showValue && (
          <span
            data-slot="slider-value"
            className="mp-slider__value mp:flex-none mp:text-brand mp:text-[13px] mp:font-number mp:tabular-nums mp:font-[720]"
            aria-hidden="true"
          >
            {formatValue ? (
              formatValue(actual)
            ) : (
              <RollingNumber value={actual} locale={locale} format={numberFormat} stagger={10} />
            )}
            {suffix && <span className="mp-slider__unit mp:ms-[3px]">{suffix}</span>}
          </span>
        )}
      </div>
      <input
        {...inputProps}
        ref={setInput}
        id={inputId}
        type="range"
        form={form}
        data-slot={(inputProps as { 'data-slot'?: string })['data-slot'] ?? 'slider-input'}
        className="mp-slider__input mp:appearance-none mp:block mp:w-full mp:min-w-0 mp:h-[28px] mp:m-0 mp:p-0 mp:border-0 mp:bg-transparent mp:cursor-pointer"
        min={low}
        max={high}
        step={increment}
        value={actual}
        disabled={disabled}
        aria-valuetext={
          ariaValueText ?? getAriaValueText?.(actual) ?? (suffix ? `${actual} ${suffix}` : undefined)
        }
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
          const before = actualRef.current;
          const next = update(event.currentTarget.valueAsNumber);
          if (!gesture.current && !Object.is(before, next)) committed.current?.(next);
        }}
        onPointerDown={(event) => {
          onPointerDown?.(event);
          if (event.defaultPrevented || disabled || !event.isPrimary || event.button !== 0) return;
          gesture.current = { id: event.pointerId, start: actualRef.current };
          requestedRef.current = actualRef.current;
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
      {(startLabel != null || endLabel != null) && (
        <div className="mp-liquid-slider-ends">
          <span>{startLabel}</span>
          <span>{endLabel}</span>
        </div>
      )}
    </div>
  );
}

/** A native range control with an optional magnetic stop. */
export const Slider = React.forwardRef<HTMLInputElement, SliderProps>(function Slider(props, ref) {
  const range = useRangeState(props, ref);
  return props.magneticStop ? (
    <MagneticSliderView options={props} range={range} />
  ) : (
    <CompactSlider options={props} range={range} />
  );
});

export interface LiquidSliderProps {
  /** Accessible name for the slider. */
  label: string;
  hideLabel?: boolean;
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  name?: string;
  /** Accessible name for the maximum-value shortcut. */
  maxActionLabel?: string;
  /** Optional visual for the maximum-value shortcut. */
  maxIcon?: React.ReactNode;
  className?: string;
  /** The value is emitted immediately for keyboard, pointer and form input. */
  onValueChange?: (value: number) => void;
  /** Called when a changed value is committed, never for a cancelled drag. */
  onValueCommitted?: (value: number) => void;
  /** The end of the range attracts the thumb within this fraction of the range. */
  snapThreshold?: number;
  showValue?: boolean;
  formatValue?: (value: number) => React.ReactNode;
  /** Accessible value text when the visual formatter returns a non-text node. */
  getAriaValueText?: (value: number) => string;
  startLabel?: React.ReactNode;
  endLabel?: React.ReactNode;
}

/** @deprecated Use Slider with magneticStop. */
export const LiquidSlider = React.forwardRef<HTMLInputElement, LiquidSliderProps>(
  function LiquidSlider(props, ref) {
    return <Slider {...props} ref={ref} defaultValue={props.defaultValue ?? 55} magneticStop />;
  },
);
