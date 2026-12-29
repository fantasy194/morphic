'use client';

import { useMorphicDensity } from '../../primitives/density.js';
import * as React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';
import { feedbackKeyboard } from '../../motion/feedback.js';
import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import { useMotion } from '../../motion/provider.js';
import { CheckboxGlyph, useCheckboxState } from '../../primitives/checkbox-core.js';
import { cornerStyle } from '../../lib/geometry/corners.js';

type CheckboxRootProps = React.ComponentPropsWithoutRef<typeof BaseCheckbox.Root>;

const checkboxVariants = cva(
  'mp-checkbox mp:inline-flex mp:items-center mp:text-foreground mp:cursor-pointer mp:text-control mp:leading-label mp:font-control',
  {
    variants: {
      size: {
        default: 'mp:min-h-control mp:gap-[0.2rem]',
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
          size === 'compact' ? 'mp:w-[28px] mp:h-[28px]' : 'mp:w-control mp:h-control',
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
