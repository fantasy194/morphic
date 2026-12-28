'use client';

import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cornerStyle } from './corners.js';
import { useMotion } from './motion.js';

export type SkeletonShape = 'text' | 'rect' | 'circle';
export interface SkeletonProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  shape?: SkeletonShape;
}

/** A decorative placeholder. Size it with style or a class. */
export function Skeleton({ shape = 'text', className, style, ...props }: SkeletonProps) {
  const { superellipse, reducedMotion } = useMotion();
  return (
    <span
      {...props}
      aria-hidden="true"
      className={['mp-skeleton', `mp-skeleton--${shape}`, className].filter(Boolean).join(' ')}
      data-mp-reduced-motion={reducedMotion ? '' : undefined}
      style={{ ...cornerStyle(superellipse), ...style } as CSSProperties}
    />
  );
}

export interface SkeletonGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** One localized description for all decorative placeholders in this group. */
  label?: string;
  children: ReactNode;
}

/** Announce loading once while keeping every placeholder out of the accessibility tree. */
export function SkeletonGroup({ label = 'Loading', className, children, ...props }: SkeletonGroupProps) {
  return (
    <div
      {...props}
      className={['mp-skeleton-group', className].filter(Boolean).join(' ')}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="mp-skeleton-group__sr">{label}</span>
      <div className="mp-skeleton-group__content" aria-hidden="true">
        {children}
      </div>
    </div>
  );
}
