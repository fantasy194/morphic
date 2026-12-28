'use client';

import * as React from 'react';
import { Popover } from '@base-ui/react/popover';
import { fillet } from './core/index.js';
import { cornerStyle } from './corners.js';
import { useFormReset } from './form-state.js';
import { FilletPaint } from './joint-paint.js';
import { FocusContour } from './field-focus.js';
import { FieldLabel } from './field-label.js';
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

type NativeInputValue = React.InputHTMLAttributes<HTMLInputElement>['value'];

/** A single action beside the native input. */
export interface InputAction {
  /** Accessible name of the button. */
  label: string;
  icon: React.ReactNode;
  onClick: React.MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
  title?: string;
}

/** Filter controls and optional externally managed popover state. */
export interface InputFilters {
  content: React.ReactNode;
  label?: string;
  title?: React.ReactNode;
  closeLabel?: string;
  disabled?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** A native input with optional, independently controlled material responses. */
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: React.ReactNode;
  /** Keep the label for assistive technology while hiding it visually. */
  hideLabel?: boolean;
  /** Optional visible indicator when the native input is required. */
  requiredIndicator?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  /** Reveal a clear action while the input has a value. */
  clearable?: boolean;
  /** Accessible name for the clear action. */
  clearLabel?: string;
  /** Receives text edits and requests to clear the field. */
  onValueChange?: (value: string) => void;
  /** Validation results are supplied by the host. */
  status?: ValidationStatus;
  statusLabel?: string;
  message?: React.ReactNode;
  /** A separate, named action at the end of the field. */
  endAction?: InputAction;
  /** Grow a filter panel from a search field. The host owns its content. */
  filters?: InputFilters;
}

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
  value: NativeInputValue,
  defaultValue: NativeInputValue,
  form: string | undefined,
  onValueChange: ((next: string) => void) | undefined,
) {
  const asText = (v: NativeInputValue) => (v == null ? '' : String(v));
  const initial = React.useRef(asText(defaultValue));
  const [internal, setInternal] = React.useState(initial.current);
  const actual = value === undefined ? internal : asText(value);
  useFormReset(
    root,
    form,
    () => {
      const element = input.current;
      if (!element) return;
      // Native uncontrolled fields retain the live defaultValue, which may
      // have changed since mount. The browser performs their reset itself.
      if (value === undefined) return;
      const old = element.value;
      element.defaultValue = asText(value);
      // File inputs may only be assigned an empty value programmatically.
      if (element.type !== 'file' || !old) element.value = old;
    },
    () => {
      const next = value === undefined ? (input.current?.value ?? initial.current) : asText(value);
      if (value === undefined) setInternal(next);
      if (value !== undefined && input.current && (input.current.type !== 'file' || !next))
        input.current.value = next;
    },
  );
  const change = (next: string) => {
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };
  return { actual, change };
}

function useWidth<T extends Element>(ref: React.RefObject<T | null>, initial: number, observe = true) {
  const [width, setWidth] = React.useState(initial);
  useLayout(() => {
    const element = ref.current;
    if (!element || !observe) return;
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
  }, [ref, observe]);
  return width;
}

function useMaterialSize(ref: React.RefObject<SVGSVGElement | null>) {
  const [size, setSize] = React.useState({ width: 320, height: 48 });
  useLayout(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      // Computed dimensions are local to the control, including in a scaled host.
      const style = getComputedStyle(element);
      const width = Number.parseFloat(style.width);
      const height = Number.parseFloat(style.height);
      if (!(width > 0 && height > 0)) return;
      setSize((previous) =>
        Math.abs(width - previous.width) < 0.1 && Math.abs(height - previous.height) < 0.1
          ? previous
          : { width, height },
      );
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
  return size;
}

function useInputPaintWidth(
  input: React.RefObject<HTMLInputElement | null>,
  control: React.RefObject<HTMLDivElement | null>,
) {
  const [width, setWidth] = React.useState<number>();
  useLayout(() => {
    const element = input.current;
    const container = control.current;
    if (!element || !container) return;
    const measure = () => {
      const inputWidth = Number.parseFloat(getComputedStyle(element).width);
      const containerWidth = Number.parseFloat(getComputedStyle(container).width);
      if (!(inputWidth > 0 && containerWidth > 0)) return;
      const next = Math.abs(inputWidth - containerWidth) > 0.5 ? inputWidth : undefined;
      setWidth((previous) =>
        previous === next || (previous !== undefined && next !== undefined && Math.abs(previous - next) < 0.1)
          ? previous
          : next,
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(container);
    return () => observer.disconnect();
  }, [input, control]);
  return width;
}

/**
 * The material layer contains one softly joined bridge and two solid bodies.
 * It is never a parent of editable text, icons, focus targets or the caret.
 */
const FieldMaterial = React.memo(function FieldMaterial({
  amount,
  actionWidth,
  fluid = true,
  width: explicitWidth,
}: {
  amount: number;
  actionWidth: number;
  fluid?: boolean;
  width?: number;
}) {
  const surface = React.useRef<SVGSVGElement>(null);
  const { width, height } = useMaterialSize(surface);
  const { radius, fusionBlur, superellipse } = useMotion();
  const p = clamp(amount, 0, 1);
  const limit = Math.min(24, height / 2, width / 2);
  const restRadius = Math.min(16, limit);
  const r = restRadius + (limit - restRadius) * clamp((p - 0.15) * 4, 0, 1);
  const tailRadius = Math.min(24, height / 2, width / 2);
  const centerY = height / 2;
  const tailWidth = clamp(actionWidth, Math.min(48, width), Math.max(48, width - 36));
  const contraction = Math.min(tailWidth + 4, Math.max(0, width - 2 * r));
  const bodyWidth = Math.max(2 * r, width - contraction * p);
  const first = bodyWidth - r;
  const second = width - tailWidth + tailRadius;
  const arc = Math.min(18, Math.max(10, radius * 0.8));
  const bridge = first < second ? fillet(first, centerY, r, second, centerY, tailRadius, arc) : null;
  // Round just the joining end before it reaches the action's circular cap.
  const bodyPath = superellipsePath(bodyWidth, height, superellipse, r, r, 0, {
    progress: fluid ? p / 0.15 : 0,
  });
  const tailPath = superellipsePath(
    tailWidth,
    tailRadius * 2,
    superellipse,
    tailRadius,
    tailRadius,
    0,
    'both',
  );
  return (
    <svg
      ref={surface}
      className="mp-liquid-field__material"
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      data-mp-layer="material"
      data-mp-progress={p.toFixed(3)}
      data-mp-action-width={actionWidth.toFixed(2)}
      style={explicitWidth === undefined ? undefined : { width: explicitWidth }}
    >
      {bridge && (
        <FilletPaint
          bridge={bridge}
          first={{ x: first, y: centerY }}
          second={{ x: second, y: centerY }}
          blur={fusionBlur}
        />
      )}
      <path data-mp-body="" d={bodyPath} />
      {p > 0 &&
        (tailWidth <= 48 ? (
          <circle data-mp-tail="" cx={second} cy={centerY} r={tailRadius} />
        ) : (
          <path
            data-mp-tail=""
            transform={`translate(${width} ${centerY - tailRadius}) scale(-1 1)`}
            d={tailPath}
          />
        ))}
      <FocusContour width={width} height={height}>
        {bridge && <path d={bridge.d} />}
        <path d={bodyPath} />
        {p > 0 &&
          (tailWidth <= 48 ? (
            <circle cx={second} cy={centerY} r={tailRadius} />
          ) : (
            <path transform={`translate(${width} ${centerY - tailRadius}) scale(-1 1)`} d={tailPath} />
          ))}
      </FocusContour>
    </svg>
  );
});

interface FieldFrameProps {
  root: React.RefObject<HTMLDivElement | null>;
  control: React.RefObject<HTMLDivElement | null>;
  input: React.RefObject<HTMLInputElement | null>;
  label?: React.ReactNode;
  requiredIndicator?: React.ReactNode;
  hint?: React.ReactNode;
  message?: React.ReactNode;
  error?: React.ReactNode;
  inputId: string;
  hintId: string;
  messageId: string;
  errorId?: string;
  description?: string;
  change: (next: string) => void;
  leading?: React.ReactNode;
  action: React.ReactNode;
  amount: number;
  actionWidth: number;
  inputActionWidth?: number;
  rootClassName?: string;
  rootStyle?: React.CSSProperties;
  inputProps: React.InputHTMLAttributes<HTMLInputElement>;
  inputClassName?: string;
  inputStyle?: React.CSSProperties;
  fluid?: boolean;
  stacked?: boolean;
  materialWidth?: number;
  invalid?: boolean;
  status?: ValidationStatus;
  hideLabel?: boolean;
}

function FieldFrame({
  root,
  control,
  input,
  label,
  requiredIndicator,
  hint,
  message,
  error,
  inputId,
  hintId,
  messageId,
  errorId,
  description,
  change,
  leading,
  action,
  amount,
  actionWidth,
  inputActionWidth,
  rootClassName,
  rootStyle,
  inputProps,
  inputClassName,
  inputStyle,
  fluid = true,
  stacked = false,
  materialWidth,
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
      data-stacked={stacked ? '' : undefined}
      dir={dir}
      style={{ ...cornerStyle(superellipse), ...rootStyle }}
    >
      {label != null && (
        <FieldLabel
          className={hideLabel ? 'mp-liquid-field__sr' : 'mp-liquid-field__label'}
          htmlFor={inputId}
          required={inputProps.required}
          requiredIndicator={requiredIndicator}
        >
          {label}
        </FieldLabel>
      )}
      <div ref={control} className="mp-liquid-field__control mp-field__surface">
        <FieldMaterial
          amount={stacked ? 0 : amount}
          actionWidth={actionWidth}
          fluid={fluid && !stacked}
          width={materialWidth}
        />
        <input
          {...inputProps}
          id={inputId}
          ref={input}
          className={['mp-liquid-field__input', inputClassName].filter(Boolean).join(' ')}
          style={
            {
              '--mp-action-width': `${inputActionWidth ?? actionWidth}px`,
              ...inputStyle,
            } as React.CSSProperties
          }
          onChange={(event) => {
            const next = event.currentTarget.value;
            inputProps.onChange?.(event);
            change(next);
          }}
          aria-describedby={description}
          aria-invalid={invalid || inputProps['aria-invalid']}
          data-mp-layer="interaction"
          data-mp-custom-background={inputStyle?.background || inputStyle?.backgroundColor ? '' : undefined}
        />
        {leading}
        <div
          className="mp-liquid-field__actions"
          style={materialWidth === undefined ? undefined : { width: materialWidth }}
        >
          {action}
        </div>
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
      {present(error) && (
        <div className="mp-liquid-field__message mp-liquid-field__error" id={errorId}>
          {error}
        </div>
      )}
    </div>
  );
}

function FilterAction({
  config,
  disabled,
  dir,
  onProgress,
}: {
  config: InputFilters;
  disabled?: boolean;
  dir?: string;
  onProgress: (progress: number) => void;
}) {
  const {
    content,
    label = 'Search filters',
    title = 'Filters',
    closeLabel = 'Close filters',
    open,
    defaultOpen,
    onOpenChange,
  } = config;
  const { reducedMotion } = useMotion();
  const trigger = React.useRef<HTMLButtonElement>(null);
  const [rightToLeft, setRightToLeft] = React.useState(dir === 'rtl');
  useLayout(() => {
    const direction = trigger.current ? getComputedStyle(trigger.current).direction : dir;
    setRightToLeft(direction === 'rtl');
  }, [dir]);
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen ?? false);
  const [visibleFocus, setVisibleFocus] = React.useState(false);
  const active = !disabled && !config.disabled && (open ?? internalOpen);
  const portalSettings = usePortalSettings(trigger, active);
  const actions = React.useRef<Popover.Root.Actions>(null);
  const closing = React.useRef(false);
  const animated = useSpring(active ? 1 : 0, { from: active ? 1 : 0, immediate: active && visibleFocus });
  const progress = clamp(animated, 0, 1);
  useLayout(() => {
    onProgress(progress);
  }, [onProgress, progress]);
  React.useEffect(() => {
    if (!active) setVisibleFocus(false);
    if (!active && closing.current && (progress < 0.001 || reducedMotion)) {
      closing.current = false;
      actions.current?.unmount();
    }
  }, [active, progress, reducedMotion]);
  return (
    <span className="mp-fluid-search__filter">
      <Popover.Root
        open={active}
        actionsRef={actions}
        onOpenChange={(next, details) => {
          if (next && trigger.current) setRightToLeft(getComputedStyle(trigger.current).direction === 'rtl');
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
          ref={trigger}
          type="button"
          className="mp-overlay-trigger mp-popover-trigger"
          aria-label={label}
          data-mp-feedback="off"
          disabled={disabled || config.disabled}
        >
          <FiltersIcon />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            positionMethod="fixed"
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
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setVisibleFocus(false);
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
                  <Popover.Title className="mp-overlay-title">{title}</Popover.Title>
                  <Popover.Close type="button" className="mp-overlay-close" aria-label={closeLabel}>
                    <Cross />
                  </Popover.Close>
                </div>
                <div className="mp-popover-content">{content}</div>
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </span>
  );
}

interface InputFieldProps extends InputProps {
  presentation?: 'input' | 'liquid' | 'validation';
}

/**
 * The painted shape, native input and trailing affordances share one frame.
 * Native values stay native so a host can keep unfinished number drafts,
 * selection and browser-specific input behaviour.
 */
const InputField = React.forwardRef<HTMLInputElement, InputFieldProps>(function InputField(
  {
    label,
    hideLabel,
    requiredIndicator,
    hint,
    error,
    value,
    defaultValue,
    onValueChange,
    clearable = false,
    clearLabel = 'Clear input',
    status,
    statusLabel,
    message,
    endAction,
    filters,
    presentation = 'input',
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
  const errorId = `${inputId}-error`;
  const statusId = `${inputId}-status`;
  const { actual, change } = useFieldValue(root, input, value, defaultValue, form, onValueChange);
  const hasClear = clearable && actual.length > 0 && !inputProps.disabled && !inputProps.readOnly;
  const validation = status ?? 'idle';
  const hasStatus = validation !== 'idle';
  const amount = useSpring(hasClear || hasStatus || !!endAction || !!filters ? 1 : 0);
  const [filterProgress, setFilterProgress] = React.useState(0);
  const measured = useWidth(feedback, 48, status !== undefined);
  const controlWidth = useWidth(control, 320);
  const materialWidth = useInputPaintWidth(input, control);
  const statusWidth = hasStatus ? Math.max(48, measured) : 0;
  const filterOffset = filters ? 48 : 0;
  const endOffset = filterOffset;
  const clearOffset = endOffset + (endAction ? 48 : 0);
  const statusOffset = clearOffset + (hasClear ? 48 : 0);
  const actionWidth = Math.max(statusOffset + statusWidth, clearable ? 48 : 0);
  const animatedActionWidth = useSpring(actionWidth);
  const hasVisibleAction = hasClear || hasStatus || !!endAction || !!filters;
  const type = inputProps.type || (filters ? 'search' : 'text');
  const search = type === 'search';
  const stacked = hasVisibleAction && actionWidth > (materialWidth ?? controlWidth) - (search ? 120 : 90);
  const labels: Record<ValidationStatus, string> = {
    idle: '',
    validating: 'Checking',
    valid: 'Valid',
    invalid: 'Invalid',
  };
  const displayLabel = statusLabel || labels[validation];
  const fluid = clearable || status !== undefined || !!endAction || !!filters || amount > 0.001;
  const description =
    [
      inputProps['aria-describedby'],
      present(hint) ? hintId : undefined,
      hasStatus ? statusId : undefined,
      present(message) ? messageId : undefined,
      present(error) ? errorId : undefined,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

  const clear = () => {
    const element = input.current;
    if (!element || !hasClear) return;
    // Use the browser's prototype setter so React observes a native value
    // change. Both callbacks receive the edit, even if a parent refuses it.
    const view = element.ownerDocument.defaultView;
    const setter = Object.getOwnPropertyDescriptor(
      view?.HTMLInputElement.prototype ?? HTMLInputElement.prototype,
      'value',
    )?.set;
    if (setter) setter.call(element, '');
    else element.value = '';
    const NativeEvent = view?.Event ?? Event;
    element.dispatchEvent(new NativeEvent(element.type === 'file' ? 'change' : 'input', { bubbles: true }));
    element.focus();
  };

  return (
    <FieldFrame
      root={root}
      control={control}
      input={input}
      label={label}
      hideLabel={hideLabel}
      requiredIndicator={requiredIndicator}
      hint={hint}
      message={message}
      error={error}
      inputId={inputId}
      hintId={hintId}
      messageId={messageId}
      errorId={errorId}
      description={description}
      change={change}
      inputProps={{ ...inputProps, form, value, defaultValue, type }}
      inputClassName={
        presentation === 'input' ? ['mp-input', className].filter(Boolean).join(' ') : undefined
      }
      inputStyle={presentation === 'input' ? style : undefined}
      invalid={present(error) || validation === 'invalid'}
      status={status}
      amount={amount * (filters ? 1 - (12 / 52) * filterProgress : 1)}
      actionWidth={stacked ? 0 : animatedActionWidth}
      inputActionWidth={stacked ? 0 : Math.max(actionWidth, animatedActionWidth)}
      fluid={fluid}
      stacked={stacked}
      materialWidth={materialWidth}
      rootClassName={
        presentation === 'input'
          ? ['mp-field', search && 'mp-fluid-search'].filter(Boolean).join(' ')
          : [
              presentation === 'validation' && 'mp-adaptive-validation',
              search && 'mp-fluid-search',
              className,
            ]
              .filter(Boolean)
              .join(' ')
      }
      rootStyle={presentation === 'input' ? undefined : style}
      leading={
        search ? (
          <span className="mp-fluid-search__icon" aria-hidden="true">
            <SearchIcon />
          </span>
        ) : undefined
      }
      action={
        <>
          {status !== undefined && (
            <>
              <span
                className="mp-liquid-field__feedback"
                ref={feedback}
                aria-hidden="true"
                data-visible={hasStatus ? '' : undefined}
                style={
                  {
                    opacity: hasStatus ? clamp(amount, 0, 1) : 0,
                    '--mp-clear-offset': `${statusOffset}px`,
                    '--mp-input-space': search ? '120px' : '90px',
                  } as React.CSSProperties
                }
              >
                <StatusIcon status={validation} />
                <span>{displayLabel}</span>
              </span>
              <span className="mp-liquid-field__sr" id={statusId} role="status" aria-live="polite">
                {hasStatus ? displayLabel : ''}
              </span>
            </>
          )}
          {clearable && (
            <button
              type="button"
              className="mp-liquid-field__action"
              aria-label={clearLabel}
              disabled={!hasClear}
              tabIndex={hasClear ? undefined : -1}
              aria-hidden={!hasClear || undefined}
              style={{ opacity: hasClear ? clamp(amount, 0, 1) : 0, insetInlineEnd: `${clearOffset}px` }}
              onClick={clear}
            >
              <Cross />
            </button>
          )}
          {endAction && (
            <button
              type="button"
              className="mp-liquid-field__action"
              aria-label={endAction.label}
              title={endAction.title}
              disabled={inputProps.disabled || endAction.disabled}
              style={{ insetInlineEnd: `${endOffset}px` }}
              onClick={endAction.onClick}
            >
              <span aria-hidden="true">{endAction.icon}</span>
            </button>
          )}
          {filters && (
            <FilterAction
              config={filters}
              disabled={inputProps.disabled}
              dir={inputProps.dir}
              onProgress={setFilterProgress}
            />
          )}
        </>
      }
    />
  );
});

/** A native input with shared shape, clear action and host-supplied validation. */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(props, ref) {
  return <InputField {...props} ref={ref} />;
});

/** @deprecated Use Input with `clearable`. */
export const LiquidInput = React.forwardRef<HTMLInputElement, LiquidInputProps>(
  function LiquidInput(props, ref) {
    return <InputField {...props} clearable presentation="liquid" ref={ref} />;
  },
);

/** @deprecated Use Input with `type="search"` and `filters`. */
export const FluidSearch = React.forwardRef<HTMLInputElement, FluidSearchProps>(function FluidSearch(
  { filters, filterLabel, filterTitle, closeLabel, open, defaultOpen, onOpenChange, ...props },
  ref,
) {
  return (
    <InputField
      {...props}
      ref={ref}
      type="search"
      presentation="liquid"
      filters={{
        content: filters,
        label: filterLabel,
        title: filterTitle,
        closeLabel,
        open,
        defaultOpen,
        onOpenChange,
      }}
    />
  );
});

/** @deprecated Use Input with `status` and `message`. */
export const AdaptiveValidation = React.forwardRef<HTMLInputElement, AdaptiveValidationProps>(
  function AdaptiveValidation({ status = 'idle', ...props }, ref) {
    return <InputField {...props} status={status} presentation="validation" ref={ref} />;
  },
);
