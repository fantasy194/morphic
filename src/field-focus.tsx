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
  /** Horizontal center of the short focus mark in local SVG pixels. */
  centerX?: number;
  className?: string;
}

/**
 * A focus mark and a uniform wash over a union of filled shapes. In forced
 * colors the same union supplies a single external outline.
 */
export function FocusContour({ width, height, children, gap = 0, centerX, className }: FocusContourProps) {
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
  const center =
    typeof centerX === 'number' && Number.isFinite(centerX)
      ? Math.max(0, Math.min(width, centerX))
      : width / 2;
  const span = `clamp(18px, ${Math.max(0, width) * 0.2}px, var(--mp-focus-span, 44px))`;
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
      <rect
        className="mp-focus-contour__mark"
        fill="var(--mp-focus)"
        style={
          {
            x: `calc(${center}px - ${span} / 2)`,
            y: `calc(${height}px - var(--mp-focus-size, 4px))`,
            width: span,
            height: 'var(--mp-focus-size, 4px)',
            rx: 'var(--mp-focus-size, 4px)',
          } as React.CSSProperties
        }
      />
    </g>
  );
}
