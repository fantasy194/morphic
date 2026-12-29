'use client';

import { InputGroupContext } from '../../../primitives/input-group-context.js';
import { useMorphicDensity } from '../../../primitives/density.js';
import * as React from 'react';
import { Popover } from '@base-ui/react/popover';
import { fillet } from '../../../core/index.js';
import { cornerStyle } from '../../../lib/geometry/corners.js';
import { useFormReset } from '../../../hooks/form-state.js';
import { FilletPaint } from '../../../primitives/joint-paint.js';
import { FocusContour } from '../../../primitives/field-focus.js';
import { InputGlide } from '../../../primitives/input-glide.js';
import { Icon } from '../../../primitives/icon.js';
import { FieldLabel } from '../field-label.js';
import { Tooltip } from '../tooltip.js';
import { useMotion, useSpring } from '../../../motion/provider.js';
import { feedbackKeyboard } from '../../../motion/feedback.js';
import { usePortalSettings } from '../../../hooks/portal-settings.js';
import { ChoiceSourceOutline, ChoiceSurface, gap } from '../../../primitives/choice-surface.js';
import { superellipsePath } from '../../../lib/geometry/superellipse.js';
import { cva } from 'class-variance-authority';
import { cn } from '../../../lib/utils.js';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

type TextInputAttributes = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'children' | 'defaultValue' | 'value' | 'onChange' | 'size' | 'type'
> & { type?: 'text' | 'search' | 'email' | 'url' | 'tel' | 'password' };
const present = (node: React.ReactNode) => node != null && node !== false && node !== '';

type NativeInputValue = React.InputHTMLAttributes<HTMLInputElement>['value'];

const fieldVariants = cva('mp-liquid-field mp:grid mp:min-w-0 mp:font-control mp:text-foreground', {
  variants: {
    density: { default: 'mp:gap-2', compact: 'mp:gap-[5px]' },
  },
  defaultVariants: { density: 'default' },
});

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

/** Customize the travelling crest without starting or cancelling a request. */
export interface InputLoadingOptions {
  /** Show a trail above and below the field where there is no label or help text. */
  dots?: boolean;
  /** Seconds between waves at normal speed. Defaults to 1.28, clamped to 0.65–12. */
  period?: number;
  /** Freeze the current wave while keeping the input busy and editable. */
  paused?: boolean;
}

/** A native input with optional, independently controlled material responses. */
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** A 32px field for dense layouts. Native size remains a numeric character count. */
  density?: 'default' | 'compact';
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
  /** Show pending work. Pass false to settle. Input value and cancellation belong to the host. */
  loading?: boolean | InputLoadingOptions;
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
  return <Icon name="x" size={19} />;
}

function SearchIcon() {
  return <Icon name="search" size={19} />;
}

function FiltersIcon() {
  return <Icon name="sliders-horizontal" size={19} />;
}

function StatusIcon({ status }: { status: ValidationStatus }) {
  return (
    <Icon name={status === 'valid' ? 'check' : status === 'invalid' ? 'circle-alert' : 'clock'} size={19} />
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

function useMaterialSize(ref: React.RefObject<SVGSVGElement | null>, controlSize: number) {
  const [size, setSize] = React.useState({ width: 320, height: controlSize });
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
  controlSize,
  fluid = true,
  width: explicitWidth,
  loading,
  above,
  below,
  connected,
  connectionProgress,
  stacked,
}: {
  amount: number;
  actionWidth: number;
  controlSize: number;
  fluid?: boolean;
  width?: number;
  loading?: InputProps['loading'];
  above: boolean;
  below: boolean;
  connected: boolean;
  connectionProgress: number;
  stacked: boolean;
}) {
  const surface = React.useRef<SVGSVGElement>(null);
  const { width, height } = useMaterialSize(surface, controlSize);
  const scale = controlSize / 48;
  const { radius, fusionBlur, superellipse } = useMotion();
  // While a filter panel is attached, its real circular anchor owns the
  // edge. A second row of controls also needs the normal field corners.
  const canGlide = !connected && !stacked && width > height;
  const progress = useSpring(loading && canGlide ? 1 : 0, { damping: 1, immediate: !canGlide });
  const join = clamp(progress * 2, 0, 1);
  const level = clamp(progress * 2 - 1, 0, 1);
  const p = clamp(amount, 0, 1) * (1 - join);
  // Keep the previous options through the return so a disabled trail cannot
  // flash on when an options object is replaced with false.
  const previous = React.useRef<InputLoadingOptions | undefined>(undefined);
  const settings = loading ? (typeof loading === 'object' ? loading : undefined) : previous.current;
  useLayout(() => {
    if (loading) previous.current = settings;
  }, [loading, settings]);
  const limit = Math.min(controlSize / 2, height / 2, width / 2);
  const restRadius = Math.min(stacked ? 16 : 16 * scale, limit);
  const normalRadius = restRadius + (limit - restRadius) * clamp((p - 0.15) * 4, 0, 1);
  const r = normalRadius + (height / 2 - normalRadius) * join;
  const tailRadius = limit;
  const centerY = height / 2;
  const tailWidth = clamp(
    actionWidth,
    Math.min(controlSize, width),
    Math.max(controlSize, width - 36 * scale),
  );
  const contraction = Math.min(tailWidth + 4 * scale, Math.max(0, width - 2 * r));
  const bodyWidth = Math.max(2 * r, width - contraction * p);
  const first = bodyWidth - r;
  const second = width - tailWidth + tailRadius;
  const arc = Math.min(18, Math.max(10, radius * 0.8)) * scale;
  const bridge = first < second ? fillet(first, centerY, r, second, centerY, tailRadius, arc) : null;
  // Round just the joining end before it reaches the action's circular cap.
  const bodyPath = superellipsePath(
    bodyWidth,
    height,
    superellipse + (2 - superellipse) * Math.max(join, stacked ? connectionProgress : 0),
    r,
    r,
    0,
    {
      progress: fluid ? p / 0.15 : 0,
    },
  );
  const tailPath = superellipsePath(
    tailWidth,
    tailRadius * 2,
    superellipse + (2 - superellipse) * connectionProgress,
    tailRadius,
    tailRadius,
    0,
    'both',
  );
  const outline = (
    <>
      {bridge && <path d={bridge.d} />}
      <path d={bodyPath} />
      {p > 0 &&
        (tailWidth <= controlSize ? (
          <circle cx={second} cy={centerY} r={tailRadius} />
        ) : (
          <path transform={`translate(${width} ${centerY - tailRadius}) scale(-1 1)`} d={tailPath} />
        ))}
    </>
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
      {connected && (
        <ChoiceSourceOutline width={width} height={height} className="mp-fluid-search__edge">
          {outline}
        </ChoiceSourceOutline>
      )}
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
        (tailWidth <= controlSize ? (
          <circle data-mp-tail="" cx={second} cy={centerY} r={tailRadius} />
        ) : (
          <path
            data-mp-tail=""
            transform={`translate(${width} ${centerY - tailRadius}) scale(-1 1)`}
            d={tailPath}
          />
        ))}
      {level > 0 && (
        <InputGlide
          width={width}
          height={height}
          level={level}
          period={settings?.period}
          paused={settings?.paused || !loading}
          above={above && settings?.dots !== false}
          below={below && settings?.dots !== false}
        />
      )}
      <FocusContour width={width} height={height}>
        {outline}
      </FocusContour>
    </svg>
  );
});

interface FieldFrameProps {
  root: React.MutableRefObject<HTMLDivElement | null>;
  control: React.MutableRefObject<HTMLDivElement | null>;
  input: React.MutableRefObject<HTMLInputElement | null>;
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
  groupMetrics?: { nativeWidth: number; inputSpace: number; hasActions: boolean };
  groupStart?: number;
  searchInset?: number;
  controlSize: number;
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
  loading?: InputProps['loading'];
  connected: boolean;
  connectionProgress: number;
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
  groupMetrics,
  groupStart = 0,
  searchInset,
  controlSize,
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
  loading,
  connected,
  connectionProgress,
}: FieldFrameProps) {
  const { superellipse, reducedMotion } = useMotion();
  const { disabled, dir } = inputProps;
  return (
    <div
      ref={root}
      className={cn(fieldVariants({ density: controlSize === 32 ? 'compact' : 'default' }), rootClassName)}
      data-slot="input-field"
      data-disabled={disabled ? '' : undefined}
      data-readonly={inputProps.readOnly || undefined}
      data-mp-reduced-motion={reducedMotion ? '' : undefined}
      data-validation={status}
      data-density={controlSize === 32 ? 'compact' : undefined}
      data-stacked={stacked ? '' : undefined}
      data-mp-loading={loading ? '' : undefined}
      data-filter-connected={connected ? '' : undefined}
      dir={dir}
      style={
        {
          ...cornerStyle(superellipse),
          '--mp-input-size': controlSize + 'px',
          ...rootStyle,
        } as React.CSSProperties
      }
    >
      {label != null && (
        <FieldLabel
          className={hideLabel ? 'mp-liquid-field__sr' : 'mp-liquid-field__label mp:px-1'}
          htmlFor={inputId}
          required={inputProps.required}
          requiredIndicator={requiredIndicator}
        >
          {label}
        </FieldLabel>
      )}
      <div
        ref={control}
        className="mp-liquid-field__control mp-field__surface mp:relative mp:isolate mp:w-full mp:min-w-0"
        data-mp-group-native-width={groupMetrics?.nativeWidth}
        data-mp-group-input-space={groupMetrics?.inputSpace}
        data-mp-group-has-actions={groupMetrics?.hasActions ? '' : undefined}
      >
        <FieldMaterial
          controlSize={controlSize}
          amount={stacked ? 0 : amount}
          actionWidth={actionWidth}
          fluid={fluid && !stacked}
          width={materialWidth}
          loading={loading}
          above={label == null || !!hideLabel}
          below={!present(hint) && !present(message) && !present(error)}
          connected={connected}
          connectionProgress={connectionProgress}
          stacked={stacked}
        />
        <input
          {...inputProps}
          id={inputId}
          ref={input}
          className={cn(
            'mp-liquid-field__input mp:relative mp:box-border mp:block mp:w-full mp:min-w-0 mp:border-0 mp:bg-transparent mp:text-foreground',
            inputClassName,
          )}
          style={
            {
              '--mp-action-width': `${inputActionWidth ?? actionWidth}px`,
              '--mp-group-start': `${groupStart}px`,
              '--mp-group-inset': groupStart ? '2px' : undefined,
              '--mp-search-inset': searchInset === undefined ? undefined : `${searchInset}px`,
              ...inputStyle,
            } as React.CSSProperties
          }
          onChange={(event) => {
            const next = event.currentTarget.value;
            inputProps.onChange?.(event);
            change(next);
          }}
          aria-describedby={description}
          aria-busy={loading ? true : inputProps['aria-busy']}
          aria-invalid={invalid || inputProps['aria-invalid']}
          data-mp-layer="interaction"
          data-slot={(inputProps as { 'data-slot'?: string })['data-slot'] ?? 'input'}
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
  controlSize,
  disabled,
  dir,
  onProgress,
  sourceTailWidth,
  sourceStacked,
  sourceControl,
}: {
  config: InputFilters;
  controlSize: number;
  disabled?: boolean;
  dir?: string;
  onProgress: (progress: number) => void;
  sourceTailWidth: number;
  sourceStacked: boolean;
  sourceControl: React.RefObject<HTMLDivElement | null>;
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
  const { reducedMotion, superellipse } = useMotion();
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
            anchor={sourceStacked ? sourceControl : undefined}
            dir={portalSettings.dir ?? (rightToLeft ? 'rtl' : 'ltr')}
            sideOffset={gap * (controlSize / 48)}
            align="end"
            collisionPadding={8}
          >
            <Popover.Popup
              className="mp-popover-popup mp-fluid-search__popup"
              data-mp-theme={portalSettings.theme}
              style={{ ...cornerStyle(superellipse), ...portalSettings.style }}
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
              <ChoiceSurface
                size={controlSize}
                progress={progress}
                sourceRef={trigger}
                sourceTailWidth={sourceTailWidth}
                sourceStacked={sourceStacked}
              />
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
    density: requestedDensity,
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
    loading,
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
  const group = React.useContext(InputGroupContext);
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
  const compact = useMorphicDensity(requestedDensity ?? group?.density) === 'compact';
  const controlSize = compact ? 32 : 48;
  const groupStart = group && !group.stacked ? group.start : 0;
  const groupEnd = group && !group.stacked ? group.end : 0;
  const measured = useWidth(feedback, controlSize, status !== undefined);
  const controlWidth = useWidth(control, 320);
  const materialWidth = useInputPaintWidth(input, control);
  const statusWidth = hasStatus ? Math.max(controlSize, measured) : 0;
  // The filter stays at the material's outer edge, where its panel joins.
  // Composed end addons sit immediately inside it.
  const filterOffset = filters ? controlSize : 0;
  const endOffset = filterOffset + groupEnd;
  const clearOffset = endOffset + (endAction ? controlSize : 0);
  const statusOffset = clearOffset + (hasClear ? controlSize : 0);
  const actionWidth = Math.max(
    statusOffset + statusWidth,
    filterOffset + groupEnd + (clearable ? controlSize : 0),
  );
  const animatedActionWidth = useSpring(actionWidth);
  const hasVisibleAction = hasClear || hasStatus || !!endAction || !!filters;
  const type = inputProps.type || (filters ? 'search' : 'text');
  const search = type === 'search';
  const inputSpace = compact ? (search ? 88 : 64) : search ? 120 : 90;
  const stacked = hasVisibleAction && actionWidth > (materialWidth ?? controlWidth) - inputSpace - groupStart;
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
      controlSize={controlSize}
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
      inputActionWidth={stacked ? groupEnd : Math.max(actionWidth, animatedActionWidth)}
      groupMetrics={
        group ? { nativeWidth: actionWidth - groupEnd, inputSpace, hasActions: hasVisibleAction } : undefined
      }
      groupStart={groupStart}
      searchInset={groupStart ? 2 : undefined}
      fluid={fluid}
      stacked={stacked}
      materialWidth={materialWidth}
      loading={loading}
      connected={!!filters && filterProgress > 0.001}
      connectionProgress={filterProgress}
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
        search && !groupStart ? (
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
                    '--mp-input-space': inputSpace + 'px',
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
            <Tooltip content={endAction.title}>
              <button
                type="button"
                className="mp-liquid-field__action"
                aria-label={endAction.label}
                disabled={inputProps.disabled || endAction.disabled}
                style={{ insetInlineEnd: `${endOffset}px` }}
                onClick={endAction.onClick}
              >
                <span aria-hidden="true">{endAction.icon}</span>
              </button>
            </Tooltip>
          )}
          {filters && (
            <FilterAction
              config={filters}
              controlSize={controlSize}
              disabled={inputProps.disabled}
              dir={inputProps.dir}
              onProgress={setFilterProgress}
              sourceTailWidth={
                stacked
                  ? controlSize
                  : Math.max(
                      controlSize,
                      Math.min(animatedActionWidth, (materialWidth ?? controlWidth) - controlSize * 0.75),
                    )
              }
              sourceStacked={stacked}
              sourceControl={control}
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
