'use client';

import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cornerStyle } from './corners.js';
import { useMotion } from './motion.js';
import { RollingNumber } from './rolling-number.js';
import { TextTransition } from './text-transition.js';

const countFormat: Intl.NumberFormatOptions = { useGrouping: false };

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
      {...props}
      className={['mp-badge', `mp-badge--${tone}`, className].filter(Boolean).join(' ')}
      style={{ ...cornerStyle(superellipse), ...style } as CSSProperties}
    >
      {dot && <span className="mp-badge__dot" aria-hidden="true" />}
      {icon != null && (
        <span className="mp-badge__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      {typeof children === 'string' ? (
        <TextTransition className="mp-badge__label">{children}</TextTransition>
      ) : children != null ? (
        <span className="mp-badge__label">{children}</span>
      ) : null}
      {actual !== undefined && (
        <>
          <span className="mp-badge__count" aria-hidden="true">
            <RollingNumber value={capped ? max : actual} format={countFormat} suffix={capped ? '+' : ''} />
          </span>
          <span className="mp-badge__sr">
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
    <span {...props} className={['mp-badge-anchor', className].filter(Boolean).join(' ')}>
      {children}
      <span className={`mp-badge-anchor__badge mp-badge-anchor__badge--${placement}`}>{badge}</span>
    </span>
  );
}
