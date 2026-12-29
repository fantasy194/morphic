'use client';

import { useMorphicDensity } from './primitives/density.js';
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './lib/utils.js';
import { feedbackKeyboard } from './feedback.js';
import { Accordion as BaseAccordion } from '@base-ui/react/accordion';
import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import { Switch as BaseSwitch } from '@base-ui/react/switch';
import { proximity, stepSpring } from './core/index.js';
import { useMotion, useSpring } from './motion.js';
import { useSurfaceTravel } from './use-surface-travel.js';
import { useFormReset } from './form-state.js';
import { CheckboxGlyph, useCheckboxState } from './checkbox-core.js';
import { cornerStyle } from './corners.js';
import { useIntrinsicSize } from './intrinsic-size.js';
import { LoadingIndicator } from './loading.js';
import { Icon } from './icon.js';
import { TextTransition } from './text-transition.js';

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

/**
 * Button styling for a Button or a standalone native element, such as a Link.
 * The internal material option paints the animated button-surface slot instead
 * of the element. Standalone elements supply their own semantics and behavior.
 */
export const buttonVariants = cva(
  'mp-button mp:relative mp:isolate mp:box-border mp:inline-flex mp:items-center mp:justify-center mp:gap-2 mp:border mp:border-solid mp:cursor-pointer mp:text-[0.9rem] mp:font-[650] mp:leading-[1.2] mp:text-center mp:no-underline mp:font-control',
  {
    variants: {
      variant: {
        primary: 'mp-button--primary mp:text-primary-foreground',
        secondary: 'mp-button--secondary mp:text-foreground',
        ghost: 'mp-button--ghost mp:text-foreground',
        outline: 'mp-button--outline mp:text-foreground',
        destructive: 'mp-button--destructive mp:text-destructive',
      },
      size: {
        default: 'mp:min-h-[44px]',
        compact: 'mp-button--compact mp:min-h-[36px] mp:text-[0.8125rem]',
      },
      icon: { true: 'mp-icon-button mp:p-0', false: '' },
      material: { true: '', false: '' },
    },
    compoundVariants: [
      { variant: 'primary', material: false, class: 'mp:bg-primary mp:border-transparent' },
      { variant: 'secondary', material: false, class: 'mp:bg-secondary mp:border-border' },
      { variant: 'ghost', material: false, class: 'mp:bg-transparent mp:border-transparent' },
      { variant: 'outline', material: false, class: 'mp:bg-transparent mp:border-border' },
      {
        variant: 'destructive',
        material: false,
        class: 'mp:bg-[color-mix(in_srgb,var(--mp-danger)_12%,transparent)] mp:border-transparent',
      },
      { variant: 'primary', material: true, class: 'mp:[&_[data-slot=button-surface]]:bg-primary' },
      {
        variant: 'secondary',
        material: true,
        class:
          'mp:[&_[data-slot=button-surface]]:bg-secondary mp:[&_[data-slot=button-surface]]:border-border',
      },
      { variant: 'outline', material: true, class: 'mp:[&_[data-slot=button-surface]]:border-border' },
      {
        variant: 'destructive',
        material: true,
        class: 'mp:[&_[data-slot=button-surface]]:bg-[color-mix(in_srgb,var(--mp-danger)_12%,transparent)]',
      },
      { size: 'default', icon: false, class: 'mp:px-[1.1rem] mp:py-[0.65rem]' },
      { size: 'compact', icon: false, class: 'mp:px-3 mp:py-[0.4rem]' },
      { size: 'default', icon: true, class: 'mp:w-[44px] mp:min-w-[44px] mp:h-[44px]' },
      { size: 'compact', icon: true, class: 'mp:w-[36px] mp:min-w-[36px] mp:h-[36px]' },
    ],
    defaultVariants: { variant: 'primary', size: 'default', icon: false, material: false },
  },
);

const buttonLayerVariants = cva(
  'mp:[grid-area:1/1] mp:box-border mp:inline-flex mp:items-center mp:justify-center mp:gap-2 mp:min-h-[44px] mp:px-[1.1rem] mp:py-[0.65rem] mp:pointer-events-none',
  {
    variants: {
      size: { default: '', compact: 'mp:min-h-[36px] mp:px-3 mp:py-[0.4rem]' },
      icon: { true: 'mp:w-full mp:min-h-0 mp:h-full mp:p-0', false: '' },
    },
    defaultVariants: { size: 'default', icon: false },
  },
);

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>;

/** Compact buttons suit dense toolbars. The default keeps a 44px minimum height. */
export type ButtonSize = 'default' | 'compact';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Let the surface and content follow a nearby pointer. The native target stays fixed. */
  magnetic?: boolean;
  /** Relative strength of magnetic attraction, from 0 to 1. Defaults to the provider setting. */
  strength?: number;
  /** Accessible name for icon-only content. Enables the circular action surface. */
  iconLabel?: string;
  /** Work is in progress. Prevents repeated activation without changing the accessible name. */
  loading?: boolean;
}

export interface IconButtonProps extends Omit<
  ButtonProps,
  'children' | 'aria-label' | 'aria-labelledby' | 'iconLabel'
> {
  /** Accessible name for the icon-only action. */
  label: string;
  children: React.ReactNode;
}

export interface MagneticButtonProps extends Omit<ButtonProps, 'magnetic'> {}

/** A native button with spring feedback, optional attraction and icon-only presentation. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    magnetic = false,
    iconLabel,
    variant: requestedVariant,
    size: requestedSize,
    strength,
    type = 'button',
    disabled,
    loading = false,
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
  const size = useMorphicDensity(requestedSize);
  const inactive = Boolean(disabled || loading);
  const variant = requestedVariant ?? (iconLabel != null ? 'ghost' : 'primary');
  const { attraction, reducedMotion, superellipse, stiffness, damping } = useMotion();
  const elementRef = React.useRef<HTMLButtonElement>(null);
  const contentRef = React.useRef<HTMLSpanElement>(null);
  React.useImperativeHandle(ref, () => elementRef.current as HTMLButtonElement, []);
  const [pressed, setPressed] = React.useState(false);
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });
  const destructive = variant === 'destructive';
  const quiet = destructive || (props as Record<string, unknown>)['data-mp-feedback'] === 'off';
  const activeMagnetic = magnetic && !destructive;
  const scale = useSpring(pressed && !inactive && !reducedMotion && !quiet ? 0.96 : 1);
  const x = useSpring(offset.x, { precision: 0.01 });
  const y = useSpring(offset.y, { precision: 0.01 });
  const round =
    typeof style?.borderRadius === 'string' && /^50%(?:\s+50%){0,3}$/.test(style.borderRadius.trim());

  useIntrinsicSize(
    elementRef,
    {
      children,
      className,
      disabled: inactive,
      reducedMotion: reducedMotion || destructive,
      stiffness,
      damping,
      style,
    },
    contentRef,
  );

  React.useEffect(() => {
    if (inactive || reducedMotion || !activeMagnetic) {
      setOffset({ x: 0, y: 0 });
      if (inactive) setPressed(false);
    }
  }, [inactive, reducedMotion, activeMagnetic]);

  React.useEffect(() => {
    if (!activeMagnetic || inactive || reducedMotion) return;
    // Re-evaluate the first position after the attraction settings change.
    let previousX = Number.NaN;
    let previousY = Number.NaN;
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
  }, [activeMagnetic, inactive, reducedMotion, strength, attraction]);

  // Keep both layers together until the return spring finishes, even if
  // the host switches magnetic off while the surface is still displaced.
  const translation = destructive ? 'translate(0px, 0px)' : `translate(${x}px, ${y}px)`;
  return (
    <button
      {...props}
      ref={elementRef}
      type={type}
      disabled={inactive}
      aria-busy={loading ? true : props['aria-busy']}
      aria-label={iconLabel ?? props['aria-label']}
      style={{ ...cornerStyle(superellipse), ...style }}
      data-slot={(props as { 'data-slot'?: string })['data-slot'] ?? 'button'}
      data-mp-button-material=""
      data-destructive={destructive ? '' : (props as { 'data-destructive'?: string })['data-destructive']}
      data-mp-feedback={destructive ? 'off' : (props as { 'data-mp-feedback'?: string })['data-mp-feedback']}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      data-mp-pressed={pressed && !inactive ? '' : undefined}
      data-mp-loading={loading ? '' : undefined}
      data-mp-round={
        round || iconLabel != null || (props as Record<string, unknown>)['data-mp-round'] != null
          ? ''
          : undefined
      }
      className={cn(
        buttonVariants({ variant, size, icon: iconLabel != null, material: true }),
        'mp:inline-grid mp:grid-cols-[minmax(0,1fr)] mp:grid-rows-[minmax(0,1fr)] mp:p-0 mp:border-0 mp:bg-transparent',
        magnetic && 'mp-button--magnetic',
        className,
      )}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (!event.defaultPrevented && event.button === 0 && !inactive) setPressed(true);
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
        data-slot="button-surface"
        className={cn(
          'mp-button__surface mp:relative mp:z-[-1] mp:w-full mp:border mp:border-solid mp:border-transparent mp:rounded-[inherit]',
          buttonLayerVariants({ size, icon: iconLabel != null }),
        )}
        aria-hidden="true"
        style={{
          transform: destructive
            ? translation
            : `${translation} scale(calc(1 + (${scale} - 1) * clamp(0, var(--mp-feedback, 1), 1.5)))`,
        }}
      />
      <span
        ref={contentRef}
        data-slot="button-content"
        className={cn('mp-button__content', buttonLayerVariants({ size, icon: iconLabel != null }))}
        style={activeMagnetic || x !== 0 || y !== 0 ? { transform: translation } : undefined}
      >
        {typeof children === 'string' && !quiet && iconLabel == null ? (
          <TextTransition>{children}</TextTransition>
        ) : (
          children
        )}
      </span>
      {loading && (
        <span
          data-slot="button-loading"
          className="mp-button__loading mp:[grid-area:1/1] mp:self-center mp:justify-self-center mp:grid mp:place-items-center mp:pointer-events-none"
        >
          <LoadingIndicator label={null} />
        </span>
      )}
    </button>
  );
});

/** An icon-only native button with an explicit accessible name. */
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, children, ...props },
  ref,
) {
  return (
    <Button {...props} ref={ref} iconLabel={label}>
      {children}
    </Button>
  );
});

/** The visual surface follows the pointer while the native hit target remains fixed. */
export const MagneticButton = React.forwardRef<HTMLButtonElement, MagneticButtonProps>(
  function MagneticButton(props, ref) {
    return <Button {...props} ref={ref} magnetic />;
  },
);

type SwitchRootProps = React.ComponentPropsWithoutRef<typeof BaseSwitch.Root>;

/** Compact switches fit 32px desktop rows, with a larger target on touch screens. */
export type SwitchSize = 'default' | 'compact';

const switchVariants = cva(
  'mp-switch mp:inline-flex mp:items-center mp:min-h-[44px] mp:text-foreground mp:cursor-pointer mp:text-[0.9rem] mp:leading-[1.4] mp:font-control',
  {
    variants: {
      size: { default: 'mp:gap-[0.55rem]', compact: 'mp-switch--compact mp:gap-1 mp:text-[0.8125rem]' },
    },
    defaultVariants: { size: 'default' },
  },
);

const switchGeometry = {
  default: { trackWidth: 48, trackHeight: 28, thumbSize: 20, inset: 4 },
  compact: { trackWidth: 32, trackHeight: 18, thumbSize: 14, inset: 2 },
} as const;

export interface SwitchProps extends Omit<
  SwitchRootProps,
  'children' | 'className' | 'render' | 'onCheckedChange' | 'size'
> {
  label?: React.ReactNode;
  className?: string;
  size?: SwitchSize;
  onCheckedChange?: (checked: boolean) => void;
  /** Keep the accepted value visible and prevent changes while work is in progress. */
  loading?: boolean;
}

function SwitchThumb({
  checked,
  loading,
  geometry,
  elementProps,
}: {
  checked: boolean;
  loading: boolean;
  geometry: (typeof switchGeometry)[SwitchSize];
  elementProps: React.ComponentPropsWithRef<'span'>;
}) {
  const { trackWidth, thumbSize, inset } = geometry;
  const travel = trackWidth - thumbSize - inset * 2;
  const frame = useSurfaceTravel(checked ? travel : 0, thumbSize, thumbSize);
  // Leave half the inset on each side even at the peak of the spring.
  const overshoot = inset / 2;
  const x = Math.max(-overshoot, Math.min(travel + overshoot - (frame.width - thumbSize), frame.x));
  return (
    <span
      {...elementProps}
      data-mp-phase={frame.phase}
      style={{
        ...elementProps.style,
        transformOrigin: 'top left',
        transform: `translate(${x}px, ${frame.y}px) scale(${frame.width / thumbSize}, ${frame.height / thumbSize})`,
      }}
    >
      {loading && <LoadingIndicator label={null} />}
    </span>
  );
}

/** An accessible switch with a springing thumb and a native form value. */
export const Switch = React.forwardRef<HTMLSpanElement, SwitchProps>(function Switch(
  {
    label,
    className,
    size: requestedSize,
    onCheckedChange,
    disabled,
    loading = false,
    checked,
    defaultChecked,
    form,
    ...props
  },
  ref,
) {
  const size = useMorphicDensity(requestedSize);
  const { reducedMotion } = useMotion();
  const geometry = switchGeometry[size] ?? switchGeometry.default;
  const labelRef = React.useRef<HTMLLabelElement>(null);
  const initial = React.useRef(Boolean(defaultChecked));
  const [uncontrolled, setUncontrolled] = React.useState(initial.current);
  const actualChecked = checked === undefined ? uncontrolled : checked;
  const inactive = Boolean(disabled || loading);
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
      data-slot="switch-container"
      {...feedbackKeyboard}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      data-mp-loading={loading ? '' : undefined}
      className={cn(switchVariants({ size }), inactive && 'mp-control--disabled')}
      style={
        {
          '--mp-switch-track-width': `${geometry.trackWidth}px`,
          '--mp-switch-track-height': `${geometry.trackHeight}px`,
          '--mp-switch-thumb-size': `${geometry.thumbSize}px`,
          '--mp-switch-inset': `${geometry.inset}px`,
        } as React.CSSProperties
      }
    >
      <BaseSwitch.Root
        {...props}
        ref={ref}
        data-slot={(props as { 'data-slot'?: string })['data-slot'] ?? 'switch'}
        disabled={inactive}
        aria-busy={loading ? true : props['aria-busy']}
        form={form}
        checked={actualChecked}
        onCheckedChange={(next) => {
          if (checked === undefined) setUncontrolled(next);
          onCheckedChange?.(next);
        }}
        className={cn(
          'mp-switch__root mp:relative mp:box-border mp:inline-flex mp:flex-none mp:items-center mp:justify-center mp:h-[44px] mp:p-0 mp:border-0 mp:bg-transparent mp:cursor-[inherit]',
          className,
        )}
      >
        <BaseSwitch.Thumb
          data-slot="switch-thumb"
          className="mp-switch__thumb"
          render={(elementProps, state) => (
            <SwitchThumb
              elementProps={elementProps}
              checked={state.checked}
              loading={loading}
              geometry={geometry}
            />
          )}
        />
      </BaseSwitch.Root>
      {label != null && <span className="mp-control__label">{label}</span>}
    </label>
  );
});

type CheckboxRootProps = React.ComponentPropsWithoutRef<typeof BaseCheckbox.Root>;

const checkboxVariants = cva(
  'mp-checkbox mp:inline-flex mp:items-center mp:text-foreground mp:cursor-pointer mp:text-[0.9rem] mp:leading-[1.4] mp:font-control',
  {
    variants: {
      size: {
        default: 'mp:min-h-[44px] mp:gap-[0.2rem]',
        compact: 'mp-checkbox--compact mp:min-h-[28px] mp:gap-2',
      },
    },
    defaultVariants: { size: 'default' },
  },
);

export interface CheckboxProps extends Omit<
  CheckboxRootProps,
  'children' | 'className' | 'render' | 'onCheckedChange' | 'checked'
> {
  label?: React.ReactNode;
  className?: string;
  /** Show the label to assistive technology without occupying table space. */
  hideLabel?: boolean;
  /** The compact presentation fits dense rows while keeping the same behavior. */
  size?: 'default' | 'compact';
  /** A group of choices may be partially selected. */
  checked?: boolean | 'mixed';
  onCheckedChange?: (checked: boolean) => void;
}

/** An accessible checkbox, including indeterminate and form states. */
export const Checkbox = React.forwardRef<HTMLSpanElement, CheckboxProps>(function Checkbox(
  {
    label,
    hideLabel = false,
    size: requestedSize,
    className,
    onCheckedChange,
    disabled,
    checked,
    defaultChecked,
    indeterminate,
    form,
    style,
    ...props
  },
  ref,
) {
  const size = useMorphicDensity(requestedSize);
  const { superellipse, reducedMotion } = useMotion();
  const labelRef = React.useRef<HTMLLabelElement>(null);
  const { selected, mixed, request } = useCheckboxState(labelRef, {
    checked,
    defaultChecked,
    indeterminate,
    form,
    onCheckedChange,
  });
  return (
    <label
      ref={labelRef}
      data-slot="checkbox-container"
      {...feedbackKeyboard}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      className={cn(checkboxVariants({ size }), disabled && 'mp-control--disabled')}
    >
      <BaseCheckbox.Root
        {...props}
        ref={ref}
        data-slot={(props as { 'data-slot'?: string })['data-slot'] ?? 'checkbox'}
        disabled={disabled}
        form={form}
        style={
          typeof style === 'function'
            ? (state) => ({ ...cornerStyle(superellipse), ...style(state) })
            : { ...cornerStyle(superellipse), ...style }
        }
        checked={selected}
        indeterminate={mixed}
        onCheckedChange={request}
        className={cn(
          'mp-checkbox__root mp:relative mp:box-border mp:inline-flex mp:flex-none mp:items-center mp:justify-center mp:p-0 mp:border-0 mp:bg-transparent mp:cursor-[inherit]',
          size === 'compact' ? 'mp:w-[28px] mp:h-[28px]' : 'mp:w-[44px] mp:h-[44px]',
          className,
        )}
      >
        <BaseCheckbox.Indicator
          keepMounted
          data-slot="checkbox-indicator"
          className="mp-checkbox__indicator"
          render={(elementProps, state) => (
            <span {...elementProps}>
              <CheckboxGlyph selected={state.checked} mixed={state.indeterminate} />
            </span>
          )}
        />
      </BaseCheckbox.Root>
      {label != null && (
        <span className={cn('mp-control__label', hideLabel && 'mp-checkbox__label--hidden')}>{label}</span>
      )}
    </label>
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
    <Icon
      name="chevron-down"
      className="mp-accordion__chevron"
      size={16}
      style={{ transform: `rotate(${angle}deg)` }}
    />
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
      data-slot="accordion"
      className={cn(
        'mp-accordion mp:text-foreground mp:border mp:border-solid mp:border-border mp:font-control',
        className,
      )}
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
          data-slot="accordion-item"
          className="mp-accordion__item"
        >
          <BaseAccordion.Header
            data-slot="accordion-heading"
            className="mp-accordion__heading mp:m-0 mp:[font:inherit]"
            render={<Heading />}
          >
            <BaseAccordion.Trigger
              data-slot="accordion-trigger"
              className="mp-accordion__trigger mp:relative mp:box-border mp:flex mp:items-center mp:justify-between mp:gap-4 mp:w-full mp:min-h-[52px] mp:px-4 mp:py-[0.8rem] mp:border-0 mp:text-inherit mp:bg-transparent mp:cursor-pointer mp:[font-family:inherit] mp:[line-height:inherit] mp:text-[0.9rem] mp:font-[650] mp:text-start"
              render={(elementProps, state) => (
                <button {...elementProps}>
                  <span>{item.title}</span>
                  <AccordionChevron open={state.open} />
                </button>
              )}
            />
          </BaseAccordion.Header>
          <BaseAccordion.Panel data-slot="accordion-panel" className="mp-accordion__panel mp:overflow-hidden">
            <div
              data-slot="accordion-content"
              className="mp-accordion__content mp:px-4 mp:pb-4 mp:pt-0 mp:text-muted-foreground mp:text-[0.875rem] mp:leading-[1.55]"
            >
              {item.content}
            </div>
          </BaseAccordion.Panel>
        </BaseAccordion.Item>
      ))}
    </BaseAccordion.Root>
  );
});
