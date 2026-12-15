'use client';

import * as React from 'react';
import { feedbackKeyboard } from './feedback.js';
import { Accordion as BaseAccordion } from '@base-ui/react/accordion';
import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import { Radio as BaseRadio } from '@base-ui/react/radio';
import { RadioGroup as BaseRadioGroup } from '@base-ui/react/radio-group';
import { Switch as BaseSwitch } from '@base-ui/react/switch';
import { proximity, stepSpring } from './core/index.js';
import { useMotion, useSpring } from './motion.js';
import { useSurfaceTravel } from './use-surface-travel.js';
import { useFormReset, useRadioState } from './form-state.js';
import { cornerStyle } from './corners.js';

const join = (...classes: Array<string | undefined | false>) => classes.filter(Boolean).join(' ');

// One listener serves all magnetic controls. It runs only on pointer movement,
// and the native button remains the sole interactive target.
type MagneticPointer = (event: PointerEvent | null) => void;
const magneticPointers = new Set<MagneticPointer>();
const notifyMagneticPointers = (event: PointerEvent) => {
  magneticPointers.forEach((listener) => listener(event.pointerType === 'touch' ? null : event));
};
const resetMagneticPointers = () => magneticPointers.forEach((listener) => listener(null));
const leaveMagneticWindow = (event: PointerEvent) => {
  if (event.relatedTarget === null) resetMagneticPointers();
};
function subscribeMagneticPointer(listener: MagneticPointer): () => void {
  if (typeof window === 'undefined') return () => {};
  magneticPointers.add(listener);
  if (magneticPointers.size === 1) {
    window.addEventListener('pointermove', notifyMagneticPointers, { passive: true });
    window.addEventListener('pointerout', leaveMagneticWindow);
    window.addEventListener('pointercancel', resetMagneticPointers);
    window.addEventListener('blur', resetMagneticPointers);
    window.addEventListener('scroll', resetMagneticPointers, true);
  }
  return () => {
    magneticPointers.delete(listener);
    if (magneticPointers.size === 0) {
      window.removeEventListener('pointermove', notifyMagneticPointers);
      window.removeEventListener('pointerout', leaveMagneticWindow);
      window.removeEventListener('pointercancel', resetMagneticPointers);
      window.removeEventListener('blur', resetMagneticPointers);
      window.removeEventListener('scroll', resetMagneticPointers, true);
    }
  };
}

function prepareCheckboxReset(label: HTMLLabelElement | null, target: boolean) {
  const input = label?.querySelector('input[type="checkbox"]');
  if (!(input instanceof HTMLInputElement)) return;
  const previous = input.checked;
  input.defaultChecked = target;
  input.checked = previous;
}

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

/** Compact buttons suit dense toolbars. The default keeps a 44px minimum height. */
export type ButtonSize = 'default' | 'compact';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export interface IconButtonProps extends Omit<ButtonProps, 'children' | 'aria-label' | 'aria-labelledby'> {
  /** Accessible name for the icon-only action. */
  label: string;
  children: React.ReactNode;
}

export interface MagneticButtonProps extends ButtonProps {
  /** Relative strength of the attraction, from 0 to 1. Defaults to the provider setting. */
  strength?: number;
}

interface ButtonBaseProps extends MagneticButtonProps {
  magnetic: boolean;
}

const ButtonBase = React.forwardRef<HTMLButtonElement, ButtonBaseProps>(function ButtonBase(
  {
    magnetic,
    variant = 'primary',
    size = 'default',
    strength,
    type = 'button',
    disabled,
    className,
    style,
    children,
    onPointerDown,
    onPointerUp,
    onPointerCancel,
    onPointerMove,
    onPointerLeave,
    onKeyDown,
    onKeyUp,
    onBlur,
    ...props
  },
  ref,
) {
  const { attraction, reducedMotion, superellipse } = useMotion();
  const elementRef = React.useRef<HTMLButtonElement>(null);
  React.useImperativeHandle(ref, () => elementRef.current as HTMLButtonElement, []);
  const [pressed, setPressed] = React.useState(false);
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });
  const quiet = (props as Record<string, unknown>)['data-mp-feedback'] === 'off';
  const scale = useSpring(pressed && !disabled && !reducedMotion && !quiet ? 0.96 : 1);
  const x = useSpring(offset.x, { precision: 0.01 });
  const y = useSpring(offset.y, { precision: 0.01 });
  const round =
    typeof style?.borderRadius === 'string' && /^50%(?:\s+50%){0,3}$/.test(style.borderRadius.trim());

  React.useEffect(() => {
    if (disabled || reducedMotion || !magnetic) {
      setOffset({ x: 0, y: 0 });
      if (disabled) setPressed(false);
    }
  }, [disabled, reducedMotion, magnetic]);

  React.useEffect(() => {
    if (!magnetic || disabled || reducedMotion) return;
    let previousX = 0;
    let previousY = 0;
    return subscribeMagneticPointer((event) => {
      const box = event && elementRef.current?.getBoundingClientRect();
      let nextX = 0;
      let nextY = 0;
      if (event && box) {
        const dx = event.clientX - box.left - box.width / 2;
        const dy = event.clientY - box.top - box.height / 2;
        const range = Math.max(box.width, box.height) / 2 + 50;
        const requestedStrength = Number.isFinite(strength) ? (strength as number) : attraction;
        const pull = proximity(Math.hypot(dx, dy), range) * Math.max(0, Math.min(1, requestedStrength));
        nextX = Math.max(-12, Math.min(12, dx * pull));
        nextY = Math.max(-12, Math.min(12, dy * pull));
      }
      if (Math.abs(nextX - previousX) < 0.01 && Math.abs(nextY - previousY) < 0.01) return;
      previousX = nextX;
      previousY = nextY;
      setOffset({ x: nextX, y: nextY });
    });
  }, [magnetic, disabled, reducedMotion, strength, attraction]);

  return (
    <button
      {...props}
      ref={elementRef}
      type={type}
      disabled={disabled}
      style={{ ...cornerStyle(superellipse), ...style }}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      data-mp-pressed={pressed && !disabled ? '' : undefined}
      data-mp-round={round || (props as Record<string, unknown>)['data-mp-round'] != null ? '' : undefined}
      className={join(
        'mp-button',
        `mp-button--${variant}`,
        size === 'compact' && 'mp-button--compact',
        magnetic && 'mp-button--magnetic',
        className,
      )}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (!event.defaultPrevented && event.button === 0 && !disabled) setPressed(true);
      }}
      onPointerUp={(event) => {
        setPressed(false);
        onPointerUp?.(event);
      }}
      onPointerCancel={(event) => {
        setPressed(false);
        setOffset({ x: 0, y: 0 });
        onPointerCancel?.(event);
      }}
      onPointerMove={onPointerMove}
      onPointerLeave={(event) => {
        setPressed(false);
        onPointerLeave?.(event);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (!event.defaultPrevented && (event.key === ' ' || event.key === 'Enter')) setPressed(true);
      }}
      onKeyUp={(event) => {
        if (event.key === ' ' || event.key === 'Enter') setPressed(false);
        onKeyUp?.(event);
      }}
      onBlur={(event) => {
        setPressed(false);
        onBlur?.(event);
      }}
    >
      <span
        className="mp-button__surface"
        aria-hidden="true"
        style={{
          transform: `translate(${x}px, ${y}px) scale(calc(1 + (${scale} - 1) * clamp(0, var(--mp-feedback, 1), 1.5)))`,
        }}
      />
      <span className="mp-button__content">{children}</span>
    </button>
  );
});

/** A native button with a spring-driven press state. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(props, ref) {
  return <ButtonBase {...props} ref={ref} magnetic={false} />;
});

/** An icon-only native button with an explicit accessible name. */
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, children, variant = 'ghost', className, ...props },
  ref,
) {
  return (
    <ButtonBase
      {...props}
      ref={ref}
      magnetic={false}
      variant={variant}
      className={join('mp-icon-button', className)}
      aria-label={label}
      data-mp-round=""
    >
      {children}
    </ButtonBase>
  );
});

/** The visual surface follows the pointer while the native hit target remains fixed. */
export const MagneticButton = React.forwardRef<HTMLButtonElement, MagneticButtonProps>(
  function MagneticButton(props, ref) {
    return <ButtonBase {...props} ref={ref} magnetic />;
  },
);

type SwitchRootProps = React.ComponentPropsWithoutRef<typeof BaseSwitch.Root>;

export interface SwitchProps extends Omit<
  SwitchRootProps,
  'children' | 'className' | 'render' | 'onCheckedChange'
> {
  label?: React.ReactNode;
  className?: string;
  onCheckedChange?: (checked: boolean) => void;
}

function SwitchThumb({
  checked,
  elementProps,
}: {
  checked: boolean;
  elementProps: React.ComponentPropsWithRef<'span'>;
}) {
  const frame = useSurfaceTravel(checked ? 20 : 0, 20, 20);
  const x = Math.max(-2, Math.min(42 - frame.width, frame.x));
  return (
    <span
      {...elementProps}
      data-mp-phase={frame.phase}
      style={{
        ...elementProps.style,
        transformOrigin: 'top left',
        transform: `translate(${x}px, ${frame.y}px) scale(${frame.width / 20}, ${frame.height / 20})`,
      }}
    />
  );
}

/** An accessible switch with a springing thumb and a native form value. */
export const Switch = React.forwardRef<HTMLSpanElement, SwitchProps>(function Switch(
  { label, className, onCheckedChange, disabled, checked, defaultChecked, form, ...props },
  ref,
) {
  const { reducedMotion } = useMotion();
  const labelRef = React.useRef<HTMLLabelElement>(null);
  const initial = React.useRef(Boolean(defaultChecked));
  const [uncontrolled, setUncontrolled] = React.useState(initial.current);
  const actualChecked = checked === undefined ? uncontrolled : checked;
  useFormReset(
    labelRef,
    form,
    () => prepareCheckboxReset(labelRef.current, checked === undefined ? initial.current : checked),
    () => {
      const next = checked === undefined ? initial.current : checked;
      if (checked === undefined) setUncontrolled(next);
      const input = labelRef.current?.querySelector('input[type="checkbox"]');
      if (input instanceof HTMLInputElement) input.checked = next;
    },
  );
  return (
    <label
      ref={labelRef}
      {...feedbackKeyboard}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      className={join('mp-switch', disabled && 'mp-control--disabled')}
    >
      <BaseSwitch.Root
        {...props}
        ref={ref}
        disabled={disabled}
        form={form}
        checked={actualChecked}
        onCheckedChange={(next) => {
          if (checked === undefined) setUncontrolled(next);
          onCheckedChange?.(next);
        }}
        className={join('mp-switch__root', className)}
      >
        <BaseSwitch.Thumb
          className="mp-switch__thumb"
          render={(elementProps, state) => (
            <SwitchThumb elementProps={elementProps} checked={state.checked} />
          )}
        />
      </BaseSwitch.Root>
      {label != null && <span className="mp-control__label">{label}</span>}
    </label>
  );
});

type CheckboxRootProps = React.ComponentPropsWithoutRef<typeof BaseCheckbox.Root>;

export interface CheckboxProps extends Omit<
  CheckboxRootProps,
  'children' | 'className' | 'render' | 'onCheckedChange'
> {
  label?: React.ReactNode;
  className?: string;
  onCheckedChange?: (checked: boolean) => void;
}

function CheckboxIndicator({
  checked,
  indeterminate,
  elementProps,
}: {
  checked: boolean;
  indeterminate: boolean;
  elementProps: React.ComponentPropsWithRef<'span'>;
}) {
  const progress = useSpring(checked || indeterminate ? 1 : 0);
  return (
    <span
      {...elementProps}
      style={{
        ...elementProps.style,
        opacity: Math.max(0, Math.min(1, progress)),
        transform: `scale(${Math.max(0, progress)})`,
      }}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
        <path
          d={indeterminate ? 'M3.5 8h9' : 'M3 8.1 6.3 11.2 13 4.6'}
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** An accessible checkbox, including indeterminate and form states. */
export const Checkbox = React.forwardRef<HTMLSpanElement, CheckboxProps>(function Checkbox(
  { label, className, onCheckedChange, disabled, checked, defaultChecked, form, style, ...props },
  ref,
) {
  const { superellipse, reducedMotion } = useMotion();
  const labelRef = React.useRef<HTMLLabelElement>(null);
  const initial = React.useRef(Boolean(defaultChecked));
  const [uncontrolled, setUncontrolled] = React.useState(initial.current);
  const actualChecked = checked === undefined ? uncontrolled : checked;
  useFormReset(
    labelRef,
    form,
    () => prepareCheckboxReset(labelRef.current, checked === undefined ? initial.current : checked),
    () => {
      const next = checked === undefined ? initial.current : checked;
      if (checked === undefined) setUncontrolled(next);
      const input = labelRef.current?.querySelector('input[type="checkbox"]');
      if (input instanceof HTMLInputElement) input.checked = next;
    },
  );
  return (
    <label
      ref={labelRef}
      {...feedbackKeyboard}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      className={join('mp-checkbox', disabled && 'mp-control--disabled')}
    >
      <BaseCheckbox.Root
        {...props}
        ref={ref}
        disabled={disabled}
        form={form}
        style={
          typeof style === 'function'
            ? (state) => ({ ...cornerStyle(superellipse), ...style(state) })
            : { ...cornerStyle(superellipse), ...style }
        }
        checked={actualChecked}
        onCheckedChange={(next) => {
          if (checked === undefined) setUncontrolled(next);
          onCheckedChange?.(next);
        }}
        className={join('mp-checkbox__root', className)}
      >
        <BaseCheckbox.Indicator
          keepMounted
          className="mp-checkbox__indicator"
          render={(elementProps, state) => (
            <CheckboxIndicator
              elementProps={elementProps}
              checked={state.checked}
              indeterminate={state.indeterminate}
            />
          )}
        />
      </BaseCheckbox.Root>
      {label != null && <span className="mp-control__label">{label}</span>}
    </label>
  );
});

export interface RadioItem {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
}

export interface RadioGroupProps {
  label: string;
  items: RadioItem[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string) => void;
  name?: string;
  form?: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  className?: string;
}

function RadioIndicator({
  checked,
  elementProps,
}: {
  checked: boolean;
  elementProps: React.ComponentPropsWithRef<'span'>;
}) {
  const progress = useSpring(checked ? 1 : 0);
  return (
    <span
      {...elementProps}
      style={{
        ...elementProps.style,
        transform: `scale(${Math.max(0, progress)})`,
        opacity: Math.max(0, Math.min(1, progress)),
      }}
    />
  );
}

/** A labelled radio group with keyboard navigation and native form values. */
export const RadioGroup = React.forwardRef<HTMLDivElement, RadioGroupProps>(function RadioGroup(
  { label, items, className, disabled, onValueChange, value, defaultValue, form, ...props },
  ref,
) {
  const { reducedMotion } = useMotion();
  const labelId = React.useId();
  const { groupRef, actualValue, select } = useRadioState(value, defaultValue, onValueChange, form);
  return (
    <div
      ref={groupRef}
      {...feedbackKeyboard}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      className={join('mp-radio-group', className)}
    >
      <div id={labelId} className="mp-radio-group__label">
        {label}
      </div>
      <BaseRadioGroup
        {...props}
        ref={ref}
        disabled={disabled}
        form={form}
        value={actualValue}
        aria-labelledby={labelId}
        className="mp-radio-group__items"
        onValueChange={(next) => select(next as string)}
      >
        {items.map((item) => (
          <label
            key={item.value}
            className={join('mp-radio', (disabled || item.disabled) && 'mp-control--disabled')}
          >
            <BaseRadio.Root value={item.value} disabled={item.disabled} className="mp-radio__root">
              <BaseRadio.Indicator
                keepMounted
                className="mp-radio__indicator"
                render={(elementProps, state) => (
                  <RadioIndicator elementProps={elementProps} checked={state.checked} />
                )}
              />
            </BaseRadio.Root>
            <span className="mp-control__label">{item.label}</span>
          </label>
        ))}
      </BaseRadioGroup>
    </div>
  );
});

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
}

/** A labelled input that connects its hint and validation message to assistive technology. */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    hint,
    error,
    id,
    className,
    style,
    'aria-describedby': describedBy,
    'aria-invalid': ariaInvalid,
    ...props
  },
  ref,
) {
  const { superellipse, reducedMotion } = useMotion();
  const generatedId = React.useId();
  const inputId = id || generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const hasHint = hint != null && hint !== false && hint !== '';
  const hasError = error != null && error !== false && error !== '';
  const description =
    [describedBy, hasHint ? hintId : undefined, hasError ? errorId : undefined].filter(Boolean).join(' ') ||
    undefined;
  return (
    <div className="mp-field" data-mp-feedback-reduced={reducedMotion ? '' : undefined}>
      {label != null && (
        <label className="mp-field__label" htmlFor={inputId}>
          {label}
        </label>
      )}
      <div className="mp-field__surface">
        <input
          {...props}
          ref={ref}
          id={inputId}
          style={{ ...cornerStyle(superellipse), ...style }}
          className={join('mp-input', className)}
          aria-invalid={hasError ? true : ariaInvalid}
          aria-describedby={description}
        />
      </div>
      {hasHint && (
        <div className="mp-field__hint" id={hintId}>
          {hint}
        </div>
      )}
      {hasError && (
        <div className="mp-field__error" id={errorId}>
          {error}
        </div>
      )}
    </div>
  );
});

export interface AccordionItem {
  value: string;
  title: React.ReactNode;
  content: React.ReactNode;
  disabled?: boolean;
}

export interface AccordionProps {
  items: AccordionItem[];
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  className?: string;
  /** Heading level for each disclosure trigger. Defaults to 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
}

function AccordionChevron({ open }: { open: boolean }) {
  const angle = useSpring(open ? 180 : 0, { precision: 0.1 });
  return (
    <svg
      aria-hidden="true"
      className="mp-accordion__chevron"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      style={{ transform: `rotate(${angle}deg)` }}
    >
      <path
        d="m3.5 6 4.5 4 4.5-4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// The panel owns its natural height and mount lifecycle in Base UI. Sample the
// same spring into CSS so there is no React render per frame of layout. Stop
// at the first crossing to avoid making the document taller than the content.
function panelTiming(stiffness: number, damping: number) {
  const positions = [0];
  const start = { value: 0, velocity: 0 };
  for (let i = 1; i <= 48; i++) {
    const { value } = stepSpring(start, 1, i * 0.016, { stiffness, damping });
    positions.push(value);
    if (value >= 0.999) break;
  }
  const last = positions[positions.length - 1];
  if (!(last > 0)) return undefined;
  const stops = positions.map((value) => Number((value / last).toFixed(4)));
  return {
    '--mp-panel-time': `${(positions.length - 1) * 16}ms`,
    '--mp-panel-curve': `linear(${stops.join(',')})`,
  } as React.CSSProperties;
}

/** A list of independent disclosure panels. */
export const Accordion = React.forwardRef<HTMLDivElement, AccordionProps>(function Accordion(
  { items, className, onValueChange, headingLevel = 3, ...props },
  ref,
) {
  const { reducedMotion, stiffness, damping, superellipse } = useMotion();
  const timing = React.useMemo(
    () => (reducedMotion ? undefined : panelTiming(stiffness, damping)),
    [reducedMotion, stiffness, damping],
  );
  const Heading = `h${headingLevel}` as 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  return (
    <BaseAccordion.Root
      {...props}
      ref={ref}
      className={join('mp-accordion', className)}
      style={{ ...cornerStyle(superellipse), ...timing }}
      onValueChange={(value) => onValueChange?.(value as string[])}
      data-mp-reduced={reducedMotion ? '' : undefined}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      {...feedbackKeyboard}
    >
      {items.map((item) => (
        <BaseAccordion.Item
          key={item.value}
          value={item.value}
          disabled={item.disabled}
          className="mp-accordion__item"
        >
          <BaseAccordion.Header className="mp-accordion__heading" render={<Heading />}>
            <BaseAccordion.Trigger
              className="mp-accordion__trigger"
              render={(elementProps, state) => (
                <button {...elementProps}>
                  <span>{item.title}</span>
                  <AccordionChevron open={state.open} />
                </button>
              )}
            />
          </BaseAccordion.Header>
          <BaseAccordion.Panel className="mp-accordion__panel">
            <div className="mp-accordion__content">{item.content}</div>
          </BaseAccordion.Panel>
        </BaseAccordion.Item>
      ))}
    </BaseAccordion.Root>
  );
});
