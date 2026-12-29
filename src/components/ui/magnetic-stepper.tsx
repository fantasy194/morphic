'use client';

import * as React from 'react';
import { Icon } from '../../primitives/icon.js';
import { fillet } from '../../core/index.js';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { FocusContour } from '../../primitives/field-focus.js';
import { FieldLabel } from './field-label.js';
import { useFormReset } from '../../hooks/form-state.js';
import { FilletPaint } from '../../primitives/joint-paint.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { cn } from '../../lib/utils.js';

export interface MagneticStepperProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'children' | 'defaultValue' | 'onChange' | 'type' | 'value'
> {
  /** Visible label for the numeric input. */
  label: React.ReactNode;
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  hint?: React.ReactNode;
  decreaseLabel?: string;
  increaseLabel?: string;
  invalidMessage?: string;
}

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const between = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const clamp01 = (value: number) => between(value, 0, 1);

function decimals(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const [digits, exponent = '0'] = String(value).toLowerCase().split('e');
  const fraction = digits.split('.')[1]?.length ?? 0;
  return Math.min(12, Math.max(0, fraction - Number(exponent)));
}

// Use the same step lattice for buttons and keyboard, with decimal rounding
// after arithmetic so 0.1 + 0.2 is not presented as a long fraction.
function nextStep(current: number, direction: number, step: number, min: number, max: number): number {
  const base = Number.isFinite(min) ? min : 0;
  const ratio = (current - base) / step;
  const epsilon = 1e-9;
  const index =
    direction > 0 ? Math.floor(ratio + epsilon) + direction : Math.ceil(ratio - epsilon) + direction;
  const precision = Math.max(decimals(base), decimals(step), decimals(current));
  const factor = 10 ** precision;
  const computed = Math.round((base + index * step) * factor) / factor;
  return between(computed, min, max);
}

function useSize(ref: React.RefObject<HTMLDivElement | null>) {
  const [width, setWidth] = React.useState(280);
  useLayout(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const next = element.getBoundingClientRect().width;
      if (Number.isFinite(next) && next > 0) setWidth(next);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    if (!observer) window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', measure);
    };
  }, [ref]);
  return width;
}

function StepperPaint({ width, progress }: { width: number; progress: number }) {
  const { fusionBlur, radius } = useMotion();
  const cy = 24;
  const buttonRadius = 20;
  const endRadius = 24;
  const buttonLeft = 22;
  const buttonRight = width - buttonLeft;
  const left = Math.min(width / 2 - endRadius, 60 + 6 * progress);
  const right = width - left;
  const body = `M ${left} 0 H ${right} A 24 24 0 0 1 ${right} 48 H ${left} A 24 24 0 0 1 ${left} 0 Z`;
  const first = fillet(buttonLeft, cy, buttonRadius, left, cy, endRadius, radius);
  const second = fillet(right, cy, endRadius, buttonRight, cy, buttonRadius, radius);
  const fill = 'var(--mp-surface)';
  return (
    <svg
      className="mp-magnetic-stepper__paint"
      viewBox={`0 0 ${width} 48`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      data-mp-progress={progress.toFixed(3)}
    >
      {first && (
        <FilletPaint
          bridge={first}
          first={{ x: buttonLeft, y: cy }}
          second={{ x: left, y: cy }}
          blur={fusionBlur}
          fill={fill}
        />
      )}
      {second && (
        <FilletPaint
          bridge={second}
          first={{ x: right, y: cy }}
          second={{ x: buttonRight, y: cy }}
          blur={fusionBlur}
          fill={fill}
        />
      )}
      <path data-mp-stepper-body="" d={body} fill={fill} />
      <circle cx={buttonLeft} cy={cy} r={buttonRadius} fill={fill} />
      <circle cx={buttonRight} cy={cy} r={buttonRadius} fill={fill} />
      <FocusContour width={width} height={48}>
        <path data-mp-stepper-focus="" d={body} />
      </FocusContour>
    </svg>
  );
}

function StepperAction({
  label,
  disabled,
  increase,
  onClick,
}: {
  label: string;
  disabled: boolean;
  increase?: boolean;
  onClick: () => void;
}) {
  const [hovered, setHovered] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);
  const hoverProgress = clamp01(useSpring(hovered ? 1 : 0));
  const pressProgress = clamp01(useSpring(pressed ? 1 : 0));
  React.useEffect(() => {
    if (disabled) {
      setPressed(false);
      setHovered(false);
    }
  }, [disabled]);
  return (
    <button
      type="button"
      data-slot={increase ? 'magnetic-stepper-increase' : 'magnetic-stepper-decrease'}
      className="mp-magnetic-stepper__button mp:relative mp:z-[1] mp:grid mp:place-items-center mp:w-[44px] mp:h-[44px] mp:p-0 mp:text-foreground mp:cursor-pointer"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={
        { '--mp-action-hover': hoverProgress, '--mp-action-press': pressProgress } as React.CSSProperties
      }
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') setHovered(true);
      }}
      onPointerLeave={() => {
        setHovered(false);
        setPressed(false);
      }}
      onPointerDown={(event) => {
        if (event.button === 0) setPressed(true);
      }}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onKeyDown={(event) => {
        if (event.key === ' ' || event.key === 'Enter') setPressed(true);
      }}
      onKeyUp={() => setPressed(false)}
      onBlur={() => setPressed(false)}
    >
      <Icon name={increase ? 'plus' : 'minus'} size={18} />
    </button>
  );
}

/** A native text editor and two fixed targets over a spring-connected material. */
export const MagneticStepper = React.forwardRef<HTMLInputElement, MagneticStepperProps>(
  function MagneticStepper(
    {
      label,
      value,
      defaultValue = 0,
      onValueChange,
      min = Number.NEGATIVE_INFINITY,
      max = Number.POSITIVE_INFINITY,
      step = 1,
      unit,
      hint,
      decreaseLabel = 'Decrease value',
      increaseLabel = 'Increase value',
      invalidMessage = 'Enter a number within the allowed range.',
      className,
      disabled = false,
      readOnly = false,
      form,
      id,
      required,
      onKeyDown,
      onBlur,
      onCompositionStart,
      onCompositionEnd,
      'aria-describedby': describedBy,
      'aria-invalid': ariaInvalid,
      ...inputProps
    },
    forwardedRef,
  ) {
    const lower = Number.isFinite(min) ? min : Number.NEGATIVE_INFINITY;
    const upper = Number.isFinite(max) && max >= lower ? max : Number.POSITIVE_INFINITY;
    const increment = Number.isFinite(step) && step > 0 ? step : 1;
    const initial = React.useRef(between(Number.isFinite(defaultValue) ? defaultValue : 0, lower, upper));
    const [internal, setInternal] = React.useState(initial.current);
    const actual = value === undefined || !Number.isFinite(value) ? internal : value;
    const [draft, setDraft] = React.useState(String(actual));
    const [hovered, setHovered] = React.useState(false);
    const [focused, setFocused] = React.useState(false);
    const pending = React.useRef<number | null>(null);
    const lastRequested = React.useRef<number | null>(null);
    const last = React.useRef(actual);
    const composing = React.useRef(false);
    const root = React.useRef<HTMLDivElement>(null);
    const control = React.useRef<HTMLDivElement>(null);
    const input = React.useRef<HTMLInputElement>(null);
    const generated = React.useId();
    const inputId = id ?? generated;
    const hintId = `${inputId}-hint`;
    const motion = useMotion();
    const width = useSize(control);
    const progress = clamp01(useSpring(!disabled && (hovered || focused) ? 1 : 0));
    const parsed = numeric.test(draft.trim()) ? Number(draft.trim()) : NaN;
    const isNumeric = Number.isFinite(parsed);
    const invalid = draft !== '' && (!isNumeric || parsed < lower || parsed > upper);
    const description =
      [describedBy, hint != null && hint !== false && hint !== '' ? hintId : null]
        .filter(Boolean)
        .join(' ') || undefined;
    React.useImperativeHandle(forwardedRef, () => input.current as HTMLInputElement, []);

    useLayout(() => {
      if (pending.current !== null) {
        if (!Object.is(actual, pending.current)) setDraft(String(actual));
        pending.current = null;
      } else if (!Object.is(last.current, actual)) {
        if (!(isNumeric && Object.is(parsed, actual))) setDraft(String(actual));
      }
      last.current = actual;
      lastRequested.current = null;
      input.current?.setCustomValidity(invalid ? invalidMessage : '');
    }, [actual, draft, invalid, invalidMessage, isNumeric, parsed]);

    useFormReset(
      root,
      form,
      () => {
        const field = input.current;
        if (!field) return;
        const previous = field.value;
        field.defaultValue = String(value === undefined ? initial.current : actual);
        field.value = previous;
      },
      () => {
        pending.current = null;
        lastRequested.current = null;
        const next = value === undefined ? initial.current : actual;
        if (value === undefined) setInternal(next);
        setDraft(String(next));
        if (input.current) input.current.value = String(next);
      },
    );

    const request = (next: number, text = String(next)) => {
      if (disabled || readOnly || !Number.isFinite(next)) return;
      setDraft(text);
      if (Object.is(next, actual) || Object.is(next, lastRequested.current)) return;
      lastRequested.current = next;
      if (value === undefined) setInternal(next);
      else pending.current = next;
      onValueChange?.(next);
    };
    const adjust = (direction: number) => {
      if (disabled || readOnly) return;
      const start = isNumeric ? between(parsed, lower, upper) : between(actual, lower, upper);
      const next = nextStep(start, direction, increment, lower, upper);
      request(next);
    };
    const commit = () => {
      if (disabled || readOnly) return;
      if (!isNumeric) setDraft(String(actual));
      else request(between(parsed, lower, upper));
    };

    return (
      <div
        ref={root}
        data-slot="magnetic-stepper"
        className={cn(
          'mp-magnetic-stepper mp:grid mp:gap-[0.45rem] mp:w-full mp:min-w-0 mp:text-foreground mp:font-control',
          className,
        )}
        style={cornerStyle(motion.superellipse)}
        data-mp-reduced={motion.reducedMotion ? 'true' : undefined}
      >
        <FieldLabel className="mp-field__label" htmlFor={inputId}>
          {label}
        </FieldLabel>
        <div
          ref={control}
          data-slot="magnetic-stepper-control"
          className="mp-magnetic-stepper__control mp:relative mp:isolate mp:grid mp:items-center mp:min-w-0 mp:min-h-[48px]"
          data-disabled={disabled ? '' : undefined}
          onPointerEnter={(event) => {
            if (event.pointerType !== 'touch') setHovered(true);
          }}
          onPointerLeave={() => setHovered(false)}
          onFocusCapture={() => setFocused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
          }}
        >
          <StepperPaint width={width} progress={progress} />
          <StepperAction
            label={decreaseLabel}
            disabled={disabled || readOnly || actual <= lower}
            onClick={() => adjust(-1)}
          />
          <span
            data-slot="magnetic-stepper-editor"
            className="mp-magnetic-stepper__editor mp:relative mp:z-[1] mp:flex mp:items-center mp:justify-center mp:min-w-0 mp:min-h-[44px]"
          >
            <input
              data-slot="magnetic-stepper-input"
              {...inputProps}
              ref={input}
              id={inputId}
              form={form}
              type="text"
              inputMode="decimal"
              role="spinbutton"
              className="mp-magnetic-stepper__input mp:box-border mp:w-full mp:min-w-0 mp:h-[44px] mp:px-[6px] mp:py-0 mp:bg-transparent mp:text-foreground mp:text-center"
              value={draft}
              disabled={disabled}
              readOnly={readOnly}
              required={required}
              aria-valuemin={Number.isFinite(lower) ? lower : undefined}
              aria-valuemax={Number.isFinite(upper) ? upper : undefined}
              aria-valuenow={isNumeric ? parsed : actual}
              aria-valuetext={unit && isNumeric ? `${draft} ${unit}` : undefined}
              aria-invalid={invalid || ariaInvalid || undefined}
              aria-describedby={description}
              onChange={(event) => {
                const next = event.currentTarget.value;
                const number = numeric.test(next.trim()) ? Number(next.trim()) : NaN;
                if (!composing.current && Number.isFinite(number) && number >= lower && number <= upper)
                  request(number, next);
                else {
                  pending.current = null;
                  setDraft(next);
                }
              }}
              onBlur={(event) => {
                commit();
                onBlur?.(event);
              }}
              onCompositionStart={(event) => {
                composing.current = true;
                onCompositionStart?.(event);
              }}
              onCompositionEnd={(event) => {
                composing.current = false;
                const text = event.currentTarget.value;
                const number = numeric.test(text.trim()) ? Number(text.trim()) : NaN;
                if (Number.isFinite(number) && number >= lower && number <= upper) request(number, text);
                else setDraft(text);
                onCompositionEnd?.(event);
              }}
              onKeyDown={(event) => {
                onKeyDown?.(event);
                if (
                  event.defaultPrevented ||
                  composing.current ||
                  event.nativeEvent.isComposing ||
                  disabled ||
                  readOnly
                )
                  return;
                if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  adjust(1);
                } else if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  adjust(-1);
                } else if (event.key === 'PageUp') {
                  event.preventDefault();
                  adjust(10);
                } else if (event.key === 'PageDown') {
                  event.preventDefault();
                  adjust(-10);
                } else if (event.key === 'Home' && Number.isFinite(lower)) {
                  event.preventDefault();
                  request(lower);
                } else if (event.key === 'End' && Number.isFinite(upper)) {
                  event.preventDefault();
                  request(upper);
                }
              }}
            />
            {unit && (
              <span
                data-slot="magnetic-stepper-unit"
                className="mp-magnetic-stepper__unit mp:flex-[0_0_auto] mp:pr-[12px] mp:text-muted-foreground mp:text-[0.8125rem]"
                aria-hidden="true"
              >
                {unit}
              </span>
            )}
          </span>
          <StepperAction
            label={increaseLabel}
            disabled={disabled || readOnly || actual >= upper}
            increase
            onClick={() => adjust(1)}
          />
        </div>
        {hint != null && hint !== false && hint !== '' && (
          <div className="mp-field__hint" id={hintId}>
            {hint}
          </div>
        )}
      </div>
    );
  },
);
