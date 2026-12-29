'use client';

import { FilletPaint } from './joint-paint.js';
import { fillet } from '../core/index.js';
import { useMotion } from '../motion/provider.js';

export interface FusionPairProps {
  x1: number;
  y1: number;
  r1: number;
  x2: number;
  y2: number;
  r2: number;
  /** Fillet radius in SVG units. Defaults to the shared material radius. */
  radius?: number;
  /** Local edge softness. Use 0 for only the analytic outline. */
  fusionBlur?: number;
  fill?: string;
  className?: string;
}

/** Paint two related disks inside an SVG. Render sharp icons and targets as siblings. */
export function FusionPair({
  x1,
  y1,
  r1,
  x2,
  y2,
  r2,
  radius,
  fusionBlur,
  fill = 'currentColor',
  className,
}: FusionPairProps) {
  const material = useMotion();
  const r = radius ?? material.radius;
  const softness = Number.isFinite(fusionBlur) ? Math.min(10, Math.max(0, fusionBlur!)) : material.fusionBlur;
  const bridge = fillet(x1, y1, r1, x2, y2, r2, r);
  if (!(r1 > 0 && r2 > 0 && [x1, y1, x2, y2, r1, r2].every(Number.isFinite))) return null;
  const d = Math.hypot(x2 - x1, y2 - y1);
  return (
    <g
      data-slot="fusion-pair"
      className={className}
      aria-hidden="true"
      pointerEvents="none"
      fill={fill}
      data-mp-fusion={bridge || d < r1 + r2 ? 'joined' : 'apart'}
    >
      {bridge && (
        <FilletPaint bridge={bridge} first={{ x: x1, y: y1 }} second={{ x: x2, y: y2 }} blur={softness} />
      )}
      {(r1 > r2 || d > r2 - r1) && <circle cx={x1} cy={y1} r={r1} />}
      {(r2 >= r1 || d > r1 - r2) && <circle cx={x2} cy={y2} r={r2} />}
    </g>
  );
}
