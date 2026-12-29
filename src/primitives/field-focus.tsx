'use client';

import * as React from 'react';

export interface FocusContourProps {
  /** Width and height of the owning SVG's local coordinate system. */
  width: number;
  height: number;
  /** Solid geometry in the owning SVG's coordinate system. */
  children: React.ReactNode;
  /** Distance from the material to the solid ring. Defaults to zero. */
  gap?: number | string;
  className?: string;
}

/**
 * A uniform focus wash over a union of filled shapes. In forced colors the
 * same union supplies a single external outline.
 */
export function FocusContour({ width, height, children, gap = 0, className }: FocusContourProps) {
  const generated = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const ring = `mp-focus-ring-${generated}`;
  const wash = `mp-focus-wash-${generated}`;
  const pad = 64;
  const box = {
    x: -pad,
    y: -pad,
    width: Math.max(0, width) + 2 * pad,
    height: Math.max(0, height) + 2 * pad,
  };
  const inner = 'calc(2 * var(--mp-focus-contour-gap, 0px))';
  const edge = 'calc(2 * (var(--mp-focus-contour-gap, 0px) + var(--mp-focus-width, 2px)))';
  const maskStyle: React.CSSProperties = { maskType: 'luminance', forcedColorAdjust: 'none' };
  const shapeStyle = (color: string, strokeWidth: string): React.CSSProperties => ({
    fill: color,
    stroke: color,
    strokeWidth,
    strokeLinejoin: 'round',
    strokeLinecap: 'round',
  });
  return (
    <g
      className={['mp-focus-contour', className].filter(Boolean).join(' ')}
      data-mp-focus-contour=""
      style={{ '--mp-focus-contour-gap': typeof gap === 'number' ? `${gap}px` : gap } as React.CSSProperties}
    >
      <defs>
        <mask
          id={ring}
          maskUnits="userSpaceOnUse"
          maskContentUnits="userSpaceOnUse"
          {...box}
          style={maskStyle}
        >
          <rect {...box} fill="black" />
          <g style={shapeStyle('white', edge)}>{children}</g>
          <g style={shapeStyle('black', inner)}>{children}</g>
        </mask>
        <mask
          id={wash}
          maskUnits="userSpaceOnUse"
          maskContentUnits="userSpaceOnUse"
          {...box}
          style={maskStyle}
        >
          <rect {...box} fill="black" />
          <g fill="white" stroke="none">
            {children}
          </g>
        </mask>
      </defs>
      <rect {...box} className="mp-focus-contour__wash" fill="var(--mp-focus)" mask={`url(#${wash})`} />
      <rect {...box} className="mp-focus-contour__ring" fill="var(--mp-focus)" mask={`url(#${ring})`} />
    </g>
  );
}
