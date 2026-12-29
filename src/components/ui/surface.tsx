'use client';

import type { CSSProperties, HTMLAttributes } from 'react';
import { cva } from 'class-variance-authority';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { cn } from '../../lib/utils.js';
import { useMotion } from '../../motion/provider.js';

const surfaceVariants = cva('mp-surface mp:box-border mp:[min-inline-size:0] mp:text-foreground', {
  variants: {
    tone: {
      panel: 'mp-surface--panel mp:bg-card',
      muted: 'mp-surface--muted mp:bg-secondary',
      accent: 'mp-surface--accent mp:bg-accent',
      transparent: 'mp-surface--transparent mp:bg-transparent',
    },
    bordered: { true: 'mp-surface--bordered mp:border mp:border-border', false: '' },
  },
});

export interface SurfaceProps extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'article' | 'section' | 'aside';
  tone?: 'panel' | 'muted' | 'accent' | 'transparent';
  bordered?: boolean;
  /** The radius of the painted corner in CSS pixels. Curvature comes from MotionProvider. */
  radius?: number;
}

/** A non-interactive container. Padding and layout belong to the composition. */
export function Surface({
  as: Root = 'div',
  tone = 'panel',
  bordered = true,
  radius = 20,
  style,
  className,
  ...props
}: SurfaceProps) {
  const { superellipse } = useMotion();
  const variables = {
    ...cornerStyle(superellipse),
    '--mp-surface-radius': (Number.isFinite(radius) ? Math.max(0, radius) : 20) + 'px',
    ...style,
  } as CSSProperties;
  return (
    <Root
      data-slot="surface"
      {...props}
      style={variables}
      className={cn(surfaceVariants({ tone, bordered }), className)}
    />
  );
}
