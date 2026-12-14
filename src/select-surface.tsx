'use client';

import * as React from 'react';
import { fillet } from './core/index.js';
import { useMotion } from './motion.js';
import { FusionPair } from './fusion.js';
import { JointPaint } from './joint-paint.js';

export const gap = 14;
const R = 24;
const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

export function ramp(from: number, to: number, t: number) {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return u * u * (3 - 2 * u);
}

// Measure the paint box only on resize. All paths below use local CSS pixels.
function useSize() {
  const ref = React.useRef<SVGSVGElement>(null);
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  useLayout(() => {
    const svg = ref.current;
    if (!svg) return;
    const measure = () => {
      const { width, height } = svg.getBoundingClientRect();
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);
  return { ref, ...size };
}

export function FieldSurface({ progress }: { progress: number }) {
  const { ref, width: w } = useSize();
  const { radius } = useMotion();
  const x2 = w - R;
  const x1 = Math.max(R, x2 - (52 - 12 * progress));
  return (
    <svg ref={ref} aria-hidden="true" className="mp-select-field-surface">
      {w < 2 * R + 42 ? (
        <rect width="100%" height="100%" rx={R} />
      ) : (
        <>
          <path d={`M${R} 0 H${x1 + 1} V48 H${R} A24 24 0 0 1 24 0Z`} />
          <FusionPair
            x1={x1}
            y1={R}
            r1={R}
            x2={x2}
            y2={R}
            r2={R}
            radius={Math.min(18, Math.max(10, radius * 0.8))}
            fill="currentColor"
          />
        </>
      )}
    </svg>
  );
}

/**
 * A droplet grows out of the trigger's trailing disk. Keep its outside
 * corner circular. The inside tangent flattens into the long edge of the
 * sheet as it widens. The exact same geometry runs backwards on dismissal.
 */
export function ChoiceSurface({ progress }: { progress: number }) {
  const { ref, width: w, height: h } = useSize();
  const { fusionBlur, radius } = useMotion();
  const p = Math.min(1, Math.max(0, progress));
  const cx = w - R;
  const cy = -gap - R;
  const spread = ramp(0.08, 0.67, p);
  const top = -gap + gap * ramp(0.1, 0.72, p);
  const height = Math.max(0, Math.min(h + 6, (h + gap) * Math.min(1.045, progress) - gap - top));
  const corner = Math.min(R, height / 2, w / 2);
  const left = Math.max(0, (cx - corner) * (1 - spread));
  const right = Math.min(w, cx + corner + (R - corner) * spread);
  const tension = 4 * Math.sin(Math.PI * p);
  const jointRadius = Math.min(19, Math.max(12, radius)) + tension;
  const join = (r: number) => fillet(cx, cy, R, cx, top + r, r, jointRadius);
  const outer = join(corner);
  // A very wide tangent circle approaches a plane without a discontinuity.
  const inner = join(corner + Math.max(0, cx - corner - left) ** 2 / 2);
  const arc = `A${jointRadius} ${jointRadius} 0 0 0`;
  const point = ({ x, y }: { x: number; y: number }) => `${x} ${y}`;
  const neck =
    outer &&
    inner &&
    `M${point(outer.points[0])} ${arc} ${point(outer.points[1])} L${point(inner.points[2])} ${arc} ${point(inner.points[3])} Z`;
  const blur = fusionBlur * (0.5 + 0.6 * Math.sin(Math.PI * p)) * ramp(0, 0.12, p);
  return (
    <svg ref={ref} className="mp-select-sheet" aria-hidden="true" data-extent={p.toFixed(3)}>
      {w > 0 && h > 0 && height > 0 && (
        <JointPaint
          x={cx}
          y={(top - gap) / 2}
          ux={0}
          uy={1}
          span={17}
          crossSpan={56}
          sigma={neck ? blur : 0}
          bounds={{ x: -24, y: cy - 8, width: w + 48, height: h - cy + 40 }}
        >
          {neck && <path data-mp-bridge="" d={neck} />}
          <rect data-mp-sheet="" x={left} y={top} width={right - left} height={height} rx={corner} />
        </JointPaint>
      )}
    </svg>
  );
}
