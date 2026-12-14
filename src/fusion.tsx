'use client';

import { JointPaint } from './joint-paint.js';
import { fillet, threshold } from './core/index.js';
import { useMotion } from './motion.js';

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
  const dx = x2 - x1,
    dy = y2 - y1;
  const d = Math.hypot(dx, dy);
  const ux = d ? dx / d : 1,
    uy = d ? dy / d : 0;
  const smaller = Math.min(r1, r2);
  // Project the two actual tangencies onto the line of centers. A fixed
  // fraction of the disk radius would also soften the convex shoulders.
  const project = (point: { x: number; y: number }) => (point.x - x1) * ux + (point.y - y1) * uy;
  const start = bridge ? project(bridge.points[0]) : 0;
  const end = bridge ? project(bridge.points[1]) : 0;
  const along = (start + end) / 2;
  const span = Math.min(smaller * 0.85, (end - start) / 2);
  const gap = d - threshold(r1, r2, r);
  const edge = Math.min(1, Math.max(0, 1 + Math.min(0, gap) / (smaller * 1.35)));
  const visible = Math.min(1, Math.max(0, (d - Math.abs(r1 - r2)) / (smaller * 1.2)));
  const sigma =
    Math.min(smaller * 0.18, span * 0.6, softness * Math.min(1, smaller / 31) * (0.52 + 0.72 * edge)) *
    visible;
  const padding = sigma * 4 + 1;
  const left = Math.min(x1 - r1, x2 - r2) - padding;
  const top = Math.min(y1 - r1, y2 - r2) - padding;
  const bounds = {
    x: left,
    y: top,
    width: Math.max(x1 + r1, x2 + r2) + padding - left,
    height: Math.max(y1 + r1, y2 + r2) + padding - top,
  };
  return (
    <g
      className={className}
      aria-hidden="true"
      pointerEvents="none"
      fill={fill}
      data-mp-fusion={bridge || d < r1 + r2 ? 'joined' : 'apart'}
    >
      <JointPaint
        x={x1 + along * ux}
        y={y1 + along * uy}
        ux={ux}
        uy={uy}
        span={span}
        sigma={sigma}
        bounds={bounds}
      >
        {bridge && <path data-mp-bridge="" d={bridge.d} />}
        {(r1 > r2 || d > r2 - r1) && <circle cx={x1} cy={y1} r={r1} />}
        {(r2 >= r1 || d > r1 - r2) && <circle cx={x2} cy={y2} r={r2} />}
      </JointPaint>
    </g>
  );
}
