'use client';

import * as React from 'react';
import { Popover } from '@base-ui/react/popover';
import { fillet } from './core/index.js';
import { cornerStyle } from './corners.js';
import { useFormReset } from './form-state.js';
import { FilletPaint } from './joint-paint.js';
import { FocusContour } from './field-focus.js';
import { useMotion, useSpring } from './motion.js';
import { feedbackKeyboard } from './feedback.js';
import { usePortalSettings } from './portal-settings.js';
import { ChoiceSurface, gap } from './select-surface.js';
import { superellipsePath } from './superellipse.js';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

type TextInputAttributes = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'children' | 'defaultValue' | 'value' | 'onChange' | 'size' | 'type'
> & { type?: 'text' | 'search' | 'email' | 'url' | 'tel' | 'password' };
const present = (node: React.ReactNode) => node != null && node !== false && node !== '';

/** Common native field attributes with a string value callback. */
export interface LiquidFieldProps extends TextInputAttributes {
  label: React.ReactNode;
  /** Keep the label for assistive technology while hiding it visually. */
  hideLabel?: boolean;
  hint?: React.ReactNode;
  value?: string;
  defaultValue?: string;
  /** Receives changes immediately, including a request to clear the field. */
  onValueChange?: (value: string) => void;
}

export interface LiquidInputProps extends LiquidFieldProps {
  /** Accessible name for the clear action. */
  clearLabel?: string;
}

export interface FluidSearchProps extends Omit<LiquidFieldProps, 'type'> {
  /** Filter controls owned and applied by the host application. */
  filters: React.ReactNode;
  filterLabel?: string;
  filterTitle?: React.ReactNode;
  closeLabel?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export type ValidationStatus = 'idle' | 'validating' | 'valid' | 'invalid';

export interface AdaptiveValidationProps extends LiquidFieldProps {
  /** Validation results belong to the host and are not inferred by this component. */
  status?: ValidationStatus;
  /** Short visible name of the current result. */
  statusLabel?: string;
  /** Detail announced and associated with the native input. */
  message?: React.ReactNode;
}

function Cross() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.1" />
      <path d="m15.4 15.4 4.1 4.1" />
    </svg>
  );
}

function FiltersIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 6h16M4 12h16M4 18h16" />
      <circle cx="9" cy="6" r="2" />
      <circle cx="15" cy="12" r="2" />
      <circle cx="10" cy="18" r="2" />
    </svg>
  );
}

function StatusIcon({ status }: { status: ValidationStatus }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {status === 'valid' ? (
        <path d="m5 12 4 4L19 6" />
      ) : status === 'invalid' ? (
        <>
          <path d="M12 7v6" />
          <path d="M12 17h.01" />
          <circle cx="12" cy="12" r="9" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 7v5l3 2" />
        </>
      )}
    </svg>
  );
}

function useFieldValue(
  root: React.RefObject<HTMLDivElement | null>,
  input: React.RefObject<HTMLInputElement | null>,
  value: string | undefined,
  defaultValue: string,
  form: string | undefined,
  onValueChange: ((next: string) => void) | undefined,
) {
  const initial = React.useRef(defaultValue);
  const [internal, setInternal] = React.useState(initial.current);
  const actual = value === undefined ? internal : value;
  useFormReset(
    root,
    form,
    () => {
      const element = input.current;
      if (!element) return;
      const old = element.value;
      element.defaultValue = value === undefined ? initial.current : value;
      element.value = old;
    },
    () => {
      const next = value === undefined ? initial.current : value;
      if (value === undefined) setInternal(next);
      if (input.current) input.current.value = next;
    },
  );
  const change = (next: string) => {
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };
  return { actual, change };
}

function useWidth<T extends Element>(ref: React.RefObject<T | null>, initial: number) {
  const [width, setWidth] = React.useState(initial);
  useLayout(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      // Geometry is in the element's local CSS pixels, even when a host
      // applies a transform to an ancestor. Screen coordinates would scale
      // the viewBox a second time.
      const computed = Number.parseFloat(getComputedStyle(element).width);
      const next = Number.isFinite(computed) ? computed : element.getBoundingClientRect().width;
      if (next > 0) setWidth((previous) => (Math.abs(next - previous) < 0.1 ? previous : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/**
 * The material layer contains one softly joined bridge and two solid bodies.
 * It is never a parent of editable text, icons, focus targets or the caret.
 */
function FieldMaterial({ amount, actionWidth }: { amount: number; actionWidth: number }) {
  const surface = React.useRef<SVGSVGElement>(null);
  const width = useWidth(surface, 320);
  const { radius, fusionBlur, superellipse } = useMotion();
  const p = clamp(amount, 0, 1);
  const r = Math.min(24, width / 2);
  const tailWidth = clamp(actionWidth, Math.min(48, width), Math.max(48, width - 36));
  const contraction = Math.min(tailWidth + 4, Math.max(0, width - 2 * r));
  const bodyWidth = Math.max(2 * r, width - contraction * p);
  const first = bodyWidth - r;
  const second = width - tailWidth + r;
  const arc = Math.min(18, Math.max(10, radius * 0.8));
  const bridge = first < second ? fillet(first, 24, r, second, 24, r, arc) : null;
  const bodyPath = superellipsePath(bodyWidth, 48, superellipse, r, r, 0, 'both');
  const tailPath = superellipsePath(tailWidth, 48, superellipse, r, r, 0, 'both');
  return (
    <svg
      ref={surface}
      className="mp-liquid-field__material"
      viewBox={`0 0 ${width} 48`}
      aria-hidden="true"
      data-mp-layer="material"
      data-mp-progress={p.toFixed(3)}
    >
      {bridge && (
        <FilletPaint
          bridge={bridge}
          first={{ x: first, y: 24 }}
          second={{ x: second, y: 24 }}
          blur={fusionBlur}
        />
      )}
      <path data-mp-body="" d={bodyPath} />
      {p > 0 &&
        (tailWidth <= 48 ? (
          <circle data-mp-tail="" cx={second} cy="24" r={r} />
        ) : (
          <path data-mp-tail="" transform={`translate(${width} 0) scale(-1 1)`} d={tailPath} />
        ))}
      <FocusContour width={width} height={48} centerX={bodyWidth / 2}>
        {bridge && <path d={bridge.d} />}
        <path d={bodyPath} />
        {p > 0 &&
          (tailWidth <= 48 ? (
            <circle cx={second} cy="24" r={r} />
          ) : (
            <path transform={`translate(${width} 0) scale(-1 1)`} d={tailPath} />
          ))}
      </FocusContour>
    </svg>
  );
}

interface FieldFrameProps {
  root: React.RefObject<HTMLDivElement | null>;
  control: React.RefObject<HTMLDivElement | null>;
  input: React.RefObject<HTMLInputElement | null>;
  label: React.ReactNode;
  hint?: React.ReactNode;
  message?: React.ReactNode;
  inputId: string;
  hintId: string;
  messageId: string;
  description?: string;
  actual: string;
  change: (next: string) => void;
  action: React.ReactNode;
  amount: number;
  actionWidth: number;
  rootClassName?: string;
  rootStyle?: React.CSSProperties;
  inputProps: TextInputAttributes;
  invalid?: boolean;
  status?: ValidationStatus;
  hideLabel?: boolean;
}

function FieldFrame({
  root,
  control,
  input,
  label,
  hint,
  message,
  inputId,
  hintId,
  messageId,
  description,
  actual,
  change,
  action,
  amount,
  actionWidth,
  rootClassName,
  rootStyle,
  inputProps,
  invalid,
  status,
  hideLabel,
}: FieldFrameProps) {
  const { superellipse, reducedMotion } = useMotion();
  const { disabled, dir } = inputProps;
  return (
    <div
      ref={root}
      className={['mp-liquid-field', rootClassName].filter(Boolean).join(' ')}
      data-disabled={disabled ? '' : undefined}
      data-readonly={inputProps.readOnly || undefined}
      data-mp-reduced-motion={reducedMotion ? '' : undefined}
      data-validation={status}
      dir={dir}
      style={{ ...cornerStyle(superellipse), ...rootStyle }}
    >
      <label className={hideLabel ? 'mp-liquid-field__sr' : 'mp-liquid-field__label'} htmlFor={inputId}>
        {label}
      </label>
      <div ref={control} className="mp-liquid-field__control">
        <FieldMaterial amount={amount} actionWidth={actionWidth} />
        <input
          {...inputProps}
          id={inputId}
          ref={input}
          className="mp-liquid-field__input"
          style={{ '--mp-action-width': `${actionWidth}px` } as React.CSSProperties}
          value={actual}
          onChange={(event) => change(event.currentTarget.value)}
          aria-describedby={description}
          aria-invalid={invalid || inputProps['aria-invalid']}
          data-mp-layer="interaction"
        />
        {action}
      </div>
      {present(hint) && (
        <div className="mp-liquid-field__hint" id={hintId}>
          {hint}
        </div>
      )}
      {present(message) && (
        <div className="mp-liquid-field__message" id={messageId}>
          {message}
        </div>
      )}
    </div>
  );
}

/** A clear action emerges when the field has a value. */
export const LiquidInput = React.forwardRef<HTMLInputElement, LiquidInputProps>(function LiquidInput(
  {
    label,
    hideLabel,
    hint,
    value,
    defaultValue = '',
    onValueChange,
    clearLabel = 'Clear input',
    id,
    className,
    style,
    form,
    ...inputProps
  },
  forwardedRef,
) {
  const root = React.useRef<HTMLDivElement>(null);
  const control = React.useRef<HTMLDivElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(forwardedRef, () => input.current as HTMLInputElement, []);
  const uid = React.useId();
  const inputId = id || uid;
  const hintId = `${inputId}-hint`;
  const { actual, change } = useFieldValue(root, input, value, defaultValue, form, onValueChange);
  const hasAction = actual.length > 0 && !inputProps.disabled && !inputProps.readOnly;
  const amount = useSpring(hasAction ? 1 : 0);
  const description =
    [inputProps['aria-describedby'], present(hint) ? hintId : undefined].filter(Boolean).join(' ') ||
    undefined;
  return (
    <FieldFrame
      root={root}
      control={control}
      input={input}
      label={label}
      hideLabel={hideLabel}
      hint={hint}
      inputId={inputId}
      hintId={hintId}
      messageId={`${inputId}-message`}
      description={description}
      actual={actual}
      change={change}
      inputProps={{ ...inputProps, form, type: inputProps.type || 'text' }}
      amount={amount}
      actionWidth={48}
      rootClassName={className}
      rootStyle={style}
      action={
        <button
          type="button"
          className="mp-liquid-field__action"
          aria-label={clearLabel}
          disabled={!hasAction}
          tabIndex={hasAction ? undefined : -1}
          aria-hidden={!hasAction || undefined}
          style={{ opacity: clamp(amount, 0, 1) }}
          onClick={() => {
            change('');
            input.current?.focus();
          }}
        >
          <Cross />
        </button>
      }
    />
  );
});

/** A search field whose independently controlled filter panel grows from its action. */
export const FluidSearch = React.forwardRef<HTMLInputElement, FluidSearchProps>(function FluidSearch(
  {
    label,
    hideLabel,
    hint,
    value,
    defaultValue = '',
    onValueChange,
    filters,
    filterLabel = 'Search filters',
    filterTitle = 'Filters',
    closeLabel = 'Close filters',
    open,
    defaultOpen,
    onOpenChange,
    id,
    className,
    style,
    form,
    ...inputProps
  },
  forwardedRef,
) {
  const root = React.useRef<HTMLDivElement>(null);
  const control = React.useRef<HTMLDivElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const filterTrigger = React.useRef<HTMLButtonElement>(null);
  React.useImperativeHandle(forwardedRef, () => input.current as HTMLInputElement, []);
  const uid = React.useId();
  const inputId = id || uid;
  const hintId = `${inputId}-hint`;
  const { actual, change } = useFieldValue(root, input, value, defaultValue, form, onValueChange);
  const description =
    [inputProps['aria-describedby'], present(hint) ? hintId : undefined].filter(Boolean).join(' ') ||
    undefined;
  const { reducedMotion } = useMotion();
  const [rightToLeft, setRightToLeft] = React.useState(inputProps.dir === 'rtl');
  useLayout(() => {
    const direction = control.current ? getComputedStyle(control.current).direction : inputProps.dir;
    setRightToLeft(direction === 'rtl');
  }, [inputProps.dir]);
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen ?? false);
  const [visibleFocus, setVisibleFocus] = React.useState(false);
  const active = !inputProps.disabled && (open ?? internalOpen);
  const portalSettings = usePortalSettings(filterTrigger, active);
  const actions = React.useRef<Popover.Root.Actions>(null);
  const closing = React.useRef(false);
  const animated = useSpring(active ? 1 : 0, { from: active ? 1 : 0, immediate: active && visibleFocus });
  const progress = clamp(animated, 0, 1);
  const fieldProgress = 1 - (12 / 52) * progress;
  React.useEffect(() => {
    if (!active) setVisibleFocus(false);
    if (!active && closing.current && (progress < 0.001 || reducedMotion)) {
      closing.current = false;
      actions.current?.unmount();
    }
  }, [active, progress, reducedMotion]);
  return (
    <FieldFrame
      root={root}
      control={control}
      input={input}
      label={label}
      hideLabel={hideLabel}
      hint={hint}
      inputId={inputId}
      hintId={hintId}
      messageId={`${inputId}-message`}
      description={description}
      actual={actual}
      change={change}
      inputProps={{ ...inputProps, form, type: 'search' }}
      amount={fieldProgress}
      actionWidth={48}
      rootClassName={['mp-fluid-search', className].filter(Boolean).join(' ')}
      rootStyle={style}
      action={
        <>
          <span className="mp-fluid-search__icon" aria-hidden="true">
            <SearchIcon />
          </span>
          <span className="mp-fluid-search__filter">
            <Popover.Root
              open={active}
              actionsRef={actions}
              onOpenChange={(next, details) => {
                if (!next && !reducedMotion) {
                  details.preventUnmountOnClose();
                  closing.current = true;
                } else if (next) {
                  closing.current = false;
                }
                if (open === undefined) setInternalOpen(next);
                onOpenChange?.(next);
              }}
            >
              <Popover.Trigger
                ref={filterTrigger}
                type="button"
                className="mp-overlay-trigger mp-popover-trigger"
                aria-label={filterLabel}
                data-mp-feedback="off"
                disabled={inputProps.disabled}
              >
                <FiltersIcon />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner
                  className="mp-fluid-search__positioner"
                  dir={rightToLeft ? 'rtl' : 'ltr'}
                  sideOffset={gap}
                  align="end"
                  collisionPadding={8}
                >
                  <Popover.Popup
                    className="mp-popover-popup mp-fluid-search__popup"
                    data-mp-theme={portalSettings.theme}
                    style={portalSettings.style}
                    data-mp-reduced-motion={reducedMotion || undefined}
                    data-mp-feedback-reduced={reducedMotion ? '' : undefined}
                    data-mp-focus-visible={(active && visibleFocus) || undefined}
                    data-mp-phase={active ? 'open' : 'returning'}
                    {...feedbackKeyboard}
                    onFocusCapture={(event) => {
                      if (event.target instanceof Element && event.target.matches(':focus-visible'))
                        setVisibleFocus(true);
                    }}
                    onBlurCapture={(event) => {
                      feedbackKeyboard.onBlurCapture(event);
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                        setVisibleFocus(false);
                    }}
                  >
                    <ChoiceSurface progress={progress} />
                    <div
                      className="mp-popover-inner mp-fluid-search__panel"
                      style={
                        {
                          '--mp-inset': `${(1 - progress) * 100}%`,
                          '--mp-spread': `${(1 - progress) * 100}%`,
                          opacity: clamp((progress - 0.65) / 0.35, 0, 1),
                          pointerEvents: active ? 'auto' : 'none',
                        } as React.CSSProperties
                      }
                    >
                      <div className="mp-overlay-heading">
                        <Popover.Title className="mp-overlay-title">{filterTitle}</Popover.Title>
                        <Popover.Close type="button" className="mp-overlay-close" aria-label={closeLabel}>
                          <Cross />
                        </Popover.Close>
                      </div>
                      <div className="mp-popover-content">{filters}</div>
                    </div>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          </span>
        </>
      }
    />
  );
});

/** Validation appearance follows the status supplied by the host. */
export const AdaptiveValidation = React.forwardRef<HTMLInputElement, AdaptiveValidationProps>(
  function AdaptiveValidation(
    {
      label,
      hideLabel,
      hint,
      value,
      defaultValue = '',
      onValueChange,
      status = 'idle',
      statusLabel,
      message,
      id,
      className,
      style,
      form,
      ...inputProps
    },
    forwardedRef,
  ) {
    const root = React.useRef<HTMLDivElement>(null);
    const control = React.useRef<HTMLDivElement>(null);
    const input = React.useRef<HTMLInputElement>(null);
    const feedback = React.useRef<HTMLSpanElement>(null);
    React.useImperativeHandle(forwardedRef, () => input.current as HTMLInputElement, []);
    const uid = React.useId();
    const inputId = id || uid;
    const hintId = `${inputId}-hint`;
    const messageId = `${inputId}-message`;
    const statusId = `${inputId}-status`;
    const { actual, change } = useFieldValue(root, input, value, defaultValue, form, onValueChange);
    const labels: Record<ValidationStatus, string> = {
      idle: '',
      validating: 'Checking',
      valid: 'Valid',
      invalid: 'Invalid',
    };
    const displayLabel = statusLabel || labels[status];
    const active = status !== 'idle';
    const amount = useSpring(active ? 1 : 0);
    const measured = useWidth(feedback, 48);
    const actionWidth = Math.max(48, measured);
    const hasHint = present(hint);
    const hasMessage = present(message);
    const description =
      [
        inputProps['aria-describedby'],
        hasHint ? hintId : undefined,
        active ? statusId : undefined,
        hasMessage ? messageId : undefined,
      ]
        .filter(Boolean)
        .join(' ') || undefined;
    return (
      <FieldFrame
        root={root}
        control={control}
        input={input}
        label={label}
        hideLabel={hideLabel}
        hint={hint}
        message={message}
        inputId={inputId}
        hintId={hintId}
        messageId={messageId}
        description={description}
        actual={actual}
        change={change}
        inputProps={{ ...inputProps, form }}
        invalid={status === 'invalid'}
        status={status}
        amount={amount}
        actionWidth={actionWidth}
        rootClassName={['mp-adaptive-validation', className].filter(Boolean).join(' ')}
        rootStyle={style}
        action={
          <>
            <span
              className="mp-liquid-field__feedback"
              ref={feedback}
              aria-hidden="true"
              style={{ opacity: clamp(amount, 0, 1) }}
            >
              <StatusIcon status={status} />
              <span>{displayLabel}</span>
            </span>
            <span className="mp-liquid-field__sr" id={statusId} role="status" aria-live="polite">
              {active ? displayLabel : ''}
            </span>
          </>
        }
      />
    );
  },
);
