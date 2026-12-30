'use client';

import { useMorphicDensity } from '../../primitives/density.js';
import { MaterialOutline, RoundOutline } from '../../primitives/material-outline.js';
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';
import { proximity } from '../../core/index.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { useIntrinsicSize } from '../../hooks/intrinsic-size.js';
import { LoadingIndicator } from './loading.js';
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

/**
 * Button styling for a Button or a standalone native element, such as a Link.
 * The internal material option paints the animated button-surface slot instead
 * of the element. Standalone elements supply their own semantics and behavior.
 */
export const buttonVariants = cva(
  'mp-button mp:relative mp:isolate mp:box-border mp:gap-2 mp:border mp:border-solid mp:cursor-pointer mp:font-emphasis mp:text-center mp:no-underline mp:font-control',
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
        default: 'mp:min-h-control mp:text-control mp:leading-control',
        compact: 'mp-button--compact mp:min-h-control-sm mp:text-control-sm mp:leading-control',
      },
      icon: { true: 'mp-icon-button mp:p-0', false: '' },
      // The layers share a grid cell and center their own contents. Centering
      // the layers themselves leaves tall or wrapped targets partly unpainted.
      material: {
        true: 'mp:inline-grid mp:items-stretch mp:grid-cols-[minmax(0,1fr)] mp:grid-rows-[minmax(0,1fr)]',
        false: 'mp:inline-flex mp:items-center mp:justify-center',
      },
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
      { size: 'default', icon: true, class: 'mp:w-control mp:min-w-control mp:h-control' },
      { size: 'compact', icon: true, class: 'mp:w-control-sm mp:min-w-control-sm mp:h-control-sm' },
    ],
    defaultVariants: { variant: 'primary', size: 'default', icon: false, material: false },
  },
);

const buttonLayerVariants = cva(
  'mp:[grid-area:1/1] mp:box-border mp:inline-flex mp:items-center mp:justify-center mp:gap-2 mp:min-h-control mp:px-[1.1rem] mp:py-[0.65rem] mp:pointer-events-none',
  {
    variants: {
      size: { default: '', compact: 'mp:min-h-control-sm mp:px-3 mp:py-[0.4rem]' },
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
  const outline =
    (variant === 'secondary' || variant === 'outline') && (round || style?.borderRadius == null);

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
        'mp:p-0 mp:border-0 mp:bg-transparent',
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
      >
        {outline &&
          (round || iconLabel != null ? (
            <RoundOutline />
          ) : (
            <MaterialOutline border radius={size === 'compact' ? 12 : 14} exponent={superellipse} />
          ))}
      </span>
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
