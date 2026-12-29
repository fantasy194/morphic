'use client';

import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { cn } from '../../lib/utils.js';
import { useMotion } from '../../motion/provider.js';
import { RollingNumber } from './rolling-number.js';
import { TextTransition } from './text-transition.js';

const countFormat: Intl.NumberFormatOptions = { useGrouping: false };

const badgeVariants = cva(
  'mp-badge mp:inline-flex mp:box-border mp:[max-inline-size:100%] mp:[min-block-size:24px] mp:items-center mp:gap-[0.35em] mp:px-[9px] mp:py-[3px] mp:align-middle mp:font-sans mp:text-[12px] mp:leading-[1.25] mp:font-semibold',
  {
    variants: {
      tone: {
        neutral: 'mp-badge--neutral mp:bg-secondary mp:text-foreground',
        accent: 'mp-badge--accent mp:bg-accent mp:text-brand',
        success: 'mp-badge--success',
        warning: 'mp-badge--warning',
        danger: 'mp-badge--danger',
      },
    },
  },
);

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  /** Decorative marker. The visible label must still describe the status. */
  dot?: boolean;
  /** Decorative icon; supply a text label or aria-label for its meaning. */
  icon?: ReactNode;
  /** A non-negative count. The full value remains available to screen readers. */
  count?: number;
  maxCount?: number;
}

/** A status or count. Interaction belongs to a separate button or link. */
export function Badge({
  tone = 'neutral',
  dot = false,
  icon,
  count,
  maxCount = 99,
  className,
  style,
  children,
  ...props
}: BadgeProps) {
  const { superellipse } = useMotion();
  const actual = count !== undefined && Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : undefined;
  const max = Number.isFinite(maxCount) && maxCount >= 0 ? Math.trunc(maxCount) : 99;
  const capped = actual !== undefined && actual > max;
  return (
    <span
      data-slot="badge"
      {...props}
      className={cn(badgeVariants({ tone }), className)}
      style={{ ...cornerStyle(superellipse), ...style } as CSSProperties}
    >
      {dot && (
        <span
          data-slot="badge-dot"
          className="mp-badge__dot mp:size-[0.55em] mp:flex-none mp:rounded-full mp:bg-current"
          aria-hidden="true"
        />
      )}
      {icon != null && (
        <span
          data-slot="badge-icon"
          className="mp-badge__icon mp:inline-flex mp:size-[1.166667em] mp:flex-none"
          aria-hidden="true"
        >
          {icon}
        </span>
      )}
      {typeof children === 'string' ? (
        <TextTransition
          data-slot="badge-label"
          className="mp-badge__label mp:[min-inline-size:0] mp:[overflow-wrap:anywhere]"
        >
          {children}
        </TextTransition>
      ) : children != null ? (
        <span
          data-slot="badge-label"
          className="mp-badge__label mp:[min-inline-size:0] mp:[overflow-wrap:anywhere]"
        >
          {children}
        </span>
      ) : null}
      {actual !== undefined && (
        <>
          <span
            data-slot="badge-count"
            className="mp-badge__count mp:font-number mp:tabular-nums"
            aria-hidden="true"
          >
            <RollingNumber value={capped ? max : actual} format={countFormat} suffix={capped ? '+' : ''} />
          </span>
          <span data-slot="badge-accessible-count" className="mp-badge__sr mp:sr-only">
            {children != null ? ' ' : ''}
            {actual}
          </span>
        </>
      )}
    </span>
  );
}

export type BadgePlacement = 'top-start' | 'top-end' | 'bottom-start' | 'bottom-end';

export interface BadgeAnchorProps extends HTMLAttributes<HTMLSpanElement> {
  /** An independently meaningful badge or action, placed over the corner. */
  badge: ReactNode;
  placement?: BadgePlacement;
}

/** Position an indicator relative to any content without changing its semantics. */
export function BadgeAnchor({
  badge,
  placement = 'top-end',
  className,
  children,
  ...props
}: BadgeAnchorProps) {
  return (
    <span
      data-slot="badge-anchor"
      {...props}
      className={cn('mp-badge-anchor mp:relative mp:inline-flex mp:align-middle', className)}
    >
      {children}
      <span
        data-slot="badge-anchor-indicator"
        className={`mp-badge-anchor__badge mp-badge-anchor__badge--${placement} mp:pointer-events-none mp:absolute mp:z-[1]`}
      >
        {badge}
      </span>
    </span>
  );
}
