'use client';

import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { cn } from '../../lib/utils.js';
import { useMotion } from '../../motion/provider.js';

const skeletonVariants = cva('mp-skeleton mp:block mp:box-border mp:bg-track', {
  variants: {
    shape: {
      text: 'mp-skeleton--text mp:[inline-size:100%] mp:[block-size:0.8em]',
      rect: 'mp-skeleton--rect mp:[inline-size:100%] mp:[block-size:4rem]',
      circle: 'mp-skeleton--circle mp:[inline-size:2.5rem] mp:[block-size:2.5rem]',
    },
  },
});

export type SkeletonShape = 'text' | 'rect' | 'circle';
export interface SkeletonProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  shape?: SkeletonShape;
}

/** A decorative placeholder. Size it with style or a class. */
export function Skeleton({ shape = 'text', className, style, ...props }: SkeletonProps) {
  const { superellipse, reducedMotion } = useMotion();
  return (
    <span
      data-slot="skeleton"
      {...props}
      aria-hidden="true"
      className={cn(skeletonVariants({ shape }), className)}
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
      data-slot="skeleton-group"
      {...props}
      className={cn('mp-skeleton-group mp:[min-inline-size:0]', className)}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <span data-slot="skeleton-group-label" className="mp-skeleton-group__sr mp:sr-only">
        {label}
      </span>
      <div
        data-slot="skeleton-group-content"
        className="mp-skeleton-group__content mp:grid mp:gap-[10px]"
        aria-hidden="true"
      >
        {children}
      </div>
    </div>
  );
}
