'use client';

import { useMorphicDensity } from '../../primitives/density.js';
import * as React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';
import { feedbackKeyboard } from '../../motion/feedback.js';
import { Switch as BaseSwitch } from '@base-ui/react/switch';
import { useMotion } from '../../motion/provider.js';
import { useSurfaceTravel } from '../../motion/use-surface-travel.js';
import { useFormReset } from '../../hooks/form-state.js';
import { LoadingIndicator } from './loading.js';

function prepareCheckboxReset(label: HTMLLabelElement | null, target: boolean) {
  const input = label?.querySelector('input[type="checkbox"]');
  if (!(input instanceof HTMLInputElement)) return;
  const previous = input.checked;
  input.defaultChecked = target;
  input.checked = previous;
}

type SwitchRootProps = React.ComponentPropsWithoutRef<typeof BaseSwitch.Root>;

/** Compact switches fit 32px desktop rows, with a larger target on touch screens. */
export type SwitchSize = 'default' | 'compact';

const switchVariants = cva(
  'mp-switch mp:inline-flex mp:items-center mp:min-h-control mp:text-foreground mp:cursor-pointer mp:font-control',
  {
    variants: {
      size: {
        default: 'mp:gap-[0.55rem] mp:text-control mp:leading-label',
        compact: 'mp-switch--compact mp:gap-1 mp:text-control-sm mp:leading-label',
      },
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
          'mp-switch__root mp:relative mp:box-border mp:inline-flex mp:flex-none mp:items-center mp:justify-center mp:h-control mp:p-0 mp:border-0 mp:bg-transparent mp:cursor-[inherit]',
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
