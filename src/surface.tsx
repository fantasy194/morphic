'use client';

import type { CSSProperties, HTMLAttributes } from 'react';
import { cornerStyle } from './corners.js';
import { useMotion } from './motion.js';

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
      {...props}
      style={variables}
      className={['mp-surface', 'mp-surface--' + tone, bordered && 'mp-surface--bordered', className]
        .filter(Boolean)
        .join(' ')}
    />
  );
}
