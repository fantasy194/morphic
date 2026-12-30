'use client';

import * as React from 'react';
import { superellipsePath } from '../lib/geometry/superellipse.js';
import { cn } from '../lib/utils.js';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

/** Circular buttons and capsules need no path sampling or resize observer. */
export function RoundOutline() {
  return (
    <svg
      className="mp-material-outline mp-control-outline"
      data-slot="material-outline"
      data-mp-outline-ready=""
      aria-hidden="true"
      focusable="false"
    >
      <rect
        width="100%"
        height="100%"
        ry="50%"
        fill="none"
        stroke="currentColor"
        strokeWidth="var(--mp-stroke-width, 1px)"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** @internal A paint-only contour whose SVG stroke keeps fractional CSS pixels. */
export function MaterialOutline({
  radius,
  exponent,
  className,
  style,
  border = false,
}: {
  radius: number;
  exponent: number;
  /** Enhance the native border without taking over host-owned or missing edges. */
  border?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const surface = React.useRef<SVGSVGElement>(null);
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  const [superellipse, setSuperellipse] = React.useState(false);
  useLayout(() => {
    const element = surface.current;
    if (!element) return;
    setSuperellipse(typeof CSS !== 'undefined' && CSS.supports('corner-shape', 'superellipse(1)'));
    const measure = () => {
      if (border && element.parentElement) {
        const face = getComputedStyle(element.parentElement);
        if (face.borderTopStyle !== 'solid' || !Number.parseFloat(face.borderTopWidth)) {
          setSize((previous) => (previous.width ? { width: 0, height: 0 } : previous));
          return;
        }
      }
      const computed = getComputedStyle(element);
      const width = Number.parseFloat(computed.width);
      const height = Number.parseFloat(computed.height);
      if (!(width > 0 && height > 0)) return;
      setSize((previous) =>
        Math.abs(previous.width - width) < 0.1 && Math.abs(previous.height - height) < 0.1
          ? previous
          : { width, height },
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [border]);
  const path = React.useMemo(() => {
    if (!size.width || !size.height) return '';
    // Match the existing CSS fallback on engines without corner-shape.
    const n = Number.isFinite(exponent) ? Math.max(2, Math.min(5, exponent)) : 3;
    const r = Number.isFinite(radius) ? Math.max(0, radius) : 0;
    const corner = superellipse ? r : (r * 2) / n;
    return superellipsePath(size.width, size.height, superellipse ? n : 2, corner);
  }, [size, radius, exponent, superellipse]);
  return (
    <svg
      ref={surface}
      className={cn(
        'mp-material-outline mp:absolute mp:inset-0 mp:block mp:w-full mp:h-full mp:overflow-visible mp:pointer-events-none',
        border && 'mp-control-outline',
        className,
      )}
      style={style}
      viewBox={`0 0 ${size.width || 1} ${size.height || 1}`}
      data-slot="material-outline"
      data-mp-outline-ready={path ? '' : undefined}
      aria-hidden="true"
      focusable="false"
    >
      {path && (
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="var(--mp-stroke-width, 1px)"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}
