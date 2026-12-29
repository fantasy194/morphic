'use client';

import { useId } from 'react';
import type { Fillet, Point } from '../core/index.js';

type Bounds = { x: number; y: number; width: number; height: number };

/** A tight drawing region for a fillet, in its own SVG's coordinates. */
export function jointBounds(points: Fillet['points']): Bounds {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

interface JointPaintProps {
  d: string;
  bounds: Bounds;
  /** Shared material softness in the interval [0, 10]. */
  blur: number;
  /** Increase softness briefly as the bridge thins, 0 at rest to 1 on release. */
  release?: number;
  className?: string;
  fill?: string;
}

function deviation(blur: number, release: number) {
  return blur * (0.16 + 0.3 * Math.max(0, Math.min(1, release)));
}

// When the chord is very close to the edge of its disk, blur would reveal
// that hidden straight edge as a hairline. Back the chord with just enough
// paint inside the disk to cover three standard deviations. Every new point
// is a convex combination of a tangent and its center, never outside the disk.
function underlap(start: Point, end: Point, disk: Point, pad: number) {
  const midX = (start.x + end.x) / 2 - disk.x;
  const midY = (start.y + end.y) / 2 - disk.y;
  const depth = Math.hypot(midX, midY);
  const radius = Math.hypot(start.x - disk.x, start.y - disk.y);
  const extra = pad - (radius - depth);
  if (extra <= 0 || depth === 0) return '';
  const t = Math.min(1, extra / depth);
  const xy = (p: Point, inward = 0) =>
    `${(p.x + (disk.x - p.x) * inward).toFixed(3)} ${(p.y + (disk.y - p.y) * inward).toFixed(3)}`;
  return ` M${xy(start)} L${xy(start, t)} L${xy(end, t)} L${xy(end)} Z`;
}

interface FilletPaintProps extends Omit<JointPaintProps, 'bounds' | 'd'> {
  bridge: Fillet;
  first: Point;
  second: Point;
}

/** Circle-to-circle joins share the resting edge and a softer final pinch. */
export function FilletPaint({ bridge, first, second, blur, release, ...path }: FilletPaintProps) {
  const [a, b, c, d] = bridge.points;
  const smaller = Math.min(
    Math.hypot(a.x - first.x, a.y - first.y),
    Math.hypot(b.x - second.x, b.y - second.y),
  );
  const pull = release ?? Math.max(0, 1 - bridge.neck / (smaller * 0.8)) ** 2;
  const pad = 3 * deviation(blur, pull);
  const support = pad > 0 ? underlap(b, c, second, pad) + underlap(d, a, first, pad) : '';
  return (
    <JointPaint
      {...path}
      d={bridge.d + support}
      bounds={jointBounds(bridge.points)}
      blur={blur}
      release={pull}
    />
  );
}

/**
 * Draw one bridge behind the two solid bodies, as in Filter Chips. Blurring
 * the bridge itself keeps the entire concave edge soft without cross-fading
 * two copies of the disks. Only alpha is remapped, never the fill colour.
 */
export function JointPaint({ d, bounds, blur, release = 0, ...path }: JointPaintProps) {
  const id = 'mp-joint-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const sigma = deviation(blur, release);
  if (!(sigma > 0)) return <path data-mp-bridge="" {...path} d={d} />;
  const pad = 4 * sigma + 1;
  return (
    <g data-mp-seam="">
      <defs>
        <filter
          id={id}
          filterUnits="userSpaceOnUse"
          x={bounds.x - pad}
          y={bounds.y - pad}
          width={bounds.width + 2 * pad}
          height={bounds.height + 2 * pad}
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur in="SourceGraphic" stdDeviation={sigma} />
          <feComponentTransfer>
            <feFuncA type="table" tableValues="0 0 0.08 0.22 0.36 0.5 0.64 0.78 0.92 1 1" />
          </feComponentTransfer>
        </filter>
      </defs>
      <path data-mp-bridge="" {...path} d={d} filter={`url(#${id})`} />
    </g>
  );
}
