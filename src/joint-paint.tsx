'use client';

import { useId, type ReactNode } from 'react';

interface JointPaintProps {
  children: ReactNode;
  x: number;
  y: number;
  /** Unit direction of travel. The soft band runs across this axis. */
  ux: number;
  uy: number;
  span: number;
  /** Constrain a joint in a wide sheet to a small ellipse. */
  crossSpan?: number;
  sigma: number;
  bounds: { x: number; y: number; width: number; height: number };
}

/**
 * Keep the outer silhouette exact. Only the narrow band around the joint
 * trades its edge for a soft copy. Stagger the two masks so overlapping
 * opaque regions remain solid. Pass background paint only.
 */
export function JointPaint({ children, x, y, ux, uy, span, crossSpan, sigma, bounds }: JointPaintProps) {
  const key = 'mp-joint-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!(sigma > 0.08) || !(span > 0)) return <>{children}</>;
  const ref = (part: string) => `url(#${key}-${part})`;
  const gradient = {
    x1: x - ux * span,
    y1: y - uy * span,
    x2: x + ux * span,
    y2: y + uy * span,
  };
  // Limit the expensive work to a strip around the seam.
  const far = crossSpan ?? Math.hypot(bounds.width, bounds.height);
  const ellipse = `matrix(${ux * span} ${uy * span} ${-uy * far} ${ux * far} ${x} ${y})`;
  const halfW = Math.abs(ux) * span + Math.abs(uy) * far + 3 * sigma;
  const halfH = Math.abs(uy) * span + Math.abs(ux) * far + 3 * sigma;
  const left = Math.max(bounds.x, x - halfW);
  const top = Math.max(bounds.y, y - halfH);
  const width = Math.min(bounds.x + bounds.width, x + halfW) - left;
  const height = Math.min(bounds.y + bounds.height, y + halfH) - top;
  return (
    <>
      <defs>
        {crossSpan ? (
          <>
            <radialGradient
              id={key + '-outer'}
              gradientUnits="userSpaceOnUse"
              cx={0}
              cy={0}
              r={1}
              gradientTransform={ellipse}
            >
              <stop offset=".4" stopColor="white" stopOpacity="0" />
              <stop offset=".73" stopColor="white" />
            </radialGradient>
            <radialGradient
              id={key + '-inner'}
              gradientUnits="userSpaceOnUse"
              cx={0}
              cy={0}
              r={1}
              gradientTransform={ellipse}
            >
              <stop offset=".75" stopColor="white" />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </radialGradient>
          </>
        ) : (
          <>
            <linearGradient id={key + '-outer'} gradientUnits="userSpaceOnUse" {...gradient}>
              <stop offset=".14" stopColor="white" />
              <stop offset=".30" stopColor="white" stopOpacity="0" />
              <stop offset=".70" stopColor="white" stopOpacity="0" />
              <stop offset=".86" stopColor="white" />
            </linearGradient>
            <linearGradient id={key + '-inner'} gradientUnits="userSpaceOnUse" {...gradient}>
              <stop stopColor="white" stopOpacity="0" />
              <stop offset=".13" stopColor="white" />
              <stop offset=".87" stopColor="white" />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </linearGradient>
          </>
        )}
        <mask id={key + '-hard'} maskUnits="userSpaceOnUse" {...bounds} style={{ maskType: 'alpha' }}>
          <rect {...bounds} fill={ref('outer')} />
        </mask>
        <mask id={key + '-soft'} maskUnits="userSpaceOnUse" {...bounds} style={{ maskType: 'alpha' }}>
          <rect {...bounds} fill={ref('inner')} />
        </mask>
        <filter
          id={key + '-blur'}
          filterUnits="userSpaceOnUse"
          x={left}
          y={top}
          width={width}
          height={height}
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation={sigma} />
        </filter>
      </defs>
      <g mask={ref('hard')}>
        <g id={key + '-paint'}>{children}</g>
      </g>
      <g mask={ref('soft')} data-mp-seam="">
        <use href={`#${key}-paint`} filter={ref('blur')} />
      </g>
    </>
  );
}
