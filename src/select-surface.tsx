'use client';

import * as React from 'react';
import { fillet } from './core/index.js';
import { useMotion } from './motion.js';
import { FilletPaint, JointPaint, jointBounds } from './joint-paint.js';
import { FocusContour } from './field-focus.js';
import { superellipsePath } from './superellipse.js';

export const gap = 14;
const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

export function ramp(from: number, to: number, t: number) {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return u * u * (3 - 2 * u);
}

// Measure the paint box only on resize. All paths below use local CSS pixels.
function useSize<T extends SVGSVGElement | HTMLSpanElement = SVGSVGElement>(observePositioner = false) {
  const ref = React.useRef<T>(null);
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  useLayout(() => {
    const svg = ref.current;
    if (!svg) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const { width, height } = svg.getBoundingClientRect();
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    measure();
    // A positioner may resize in the same observer delivery. Defer the
    // resulting SVG path update until the browser has finished that batch.
    const observer = new ResizeObserver(() => {
      if (!frame) frame = requestAnimationFrame(measure);
    });
    const observed = (observePositioner ? svg.closest('.mp-select-positioner') : svg.parentElement) ?? svg;
    observer.observe(observed);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [observePositioner]);
  return { ref, ...size };
}

// The free end uses the global profile. The facing caps stay circular so
// the concave arc and the emerging sheet have known tangents.
function trigger(width: number, p: number, radius: number, size: number) {
  const scale = size / 48;
  const R = size / 2;
  const second = width - R;
  const first = Math.max(R, second - (52 - 12 * p) * scale);
  const r = Math.min(18 * scale, Math.max(10 * scale, radius * 0.8 * scale));
  const bridge = width >= 2 * R + 42 * scale ? fillet(first, R, R, second, R, R, r) : null;
  return { first, second, bridge };
}

export function FieldSurface({ progress, size = 48 }: { progress: number; size?: number }) {
  const R = size / 2;
  const { ref, width } = useSize();
  const { radius, fusionBlur, superellipse } = useMotion();
  const { first, second, bridge } = trigger(width, progress, radius, size);
  const body = bridge
    ? superellipsePath(first + R, 2 * R, superellipse, R, R, 0, 'both')
    : superellipsePath(width, 2 * R, superellipse, R);
  return (
    <svg ref={ref} aria-hidden="true" className="mp-select-field-surface">
      {bridge ? (
        <>
          <FilletPaint
            bridge={bridge}
            first={{ x: first, y: R }}
            second={{ x: second, y: R }}
            blur={fusionBlur}
          />
          <path d={body} />
          <circle cx={second} cy={R} r={R} />
        </>
      ) : (
        <path d={body} />
      )}
      <FocusContour width={width} height={size}>
        {bridge && <path d={bridge.d} />}
        <path d={body} />
        {bridge && <circle cx={second} cy={R} r={R} />}
      </FocusContour>
    </svg>
  );
}

/** A droplet leaves the trigger and returns along the same two tangencies. */
export function ChoiceSurface({ progress, size = 48 }: { progress: number; size?: number }) {
  const scale = size / 48;
  const R = size / 2;
  const offset = gap * scale;
  const { ref, width: w, height: h } = useSize<HTMLSpanElement>(true);
  const { fusionBlur, radius, superellipse } = useMotion();
  const p = Math.min(1, Math.max(0, progress));
  const cx = w - R;
  const cy = -offset - R;
  const spread = ramp(0.08, 0.67, p);
  const top = -offset + offset * ramp(0.1, 0.72, p);
  const height = Math.max(
    0,
    Math.min(h + 6 * scale, (h + offset) * Math.min(1.045, progress) - offset - top),
  );
  if (w <= 0 || h <= 0 || height <= 0) {
    return <span ref={ref} className="mp-select-sheet" aria-hidden="true" data-extent={p.toFixed(3)} />;
  }
  const corner = Math.min(R, height / 2, w / 2);
  const left = Math.max(0, (cx - corner) * (1 - spread));
  const right = Math.min(w, cx + corner + (R - corner) * spread);
  const tension = 4 * scale * Math.sin(Math.PI * p);
  const jointRadius = Math.min(19 * scale, Math.max(12 * scale, radius * scale)) + tension;
  const outer = fillet(cx, cy, R, cx, top + corner, corner, jointRadius);
  const { first, bridge } = trigger(w, p, radius, size);

  // The inner return starts at the horizontal neck's visible minimum. The
  // trailing disk alone is already covered there and would create a cusp.
  const root = bridge ? { x: (first + cx) / 2, y: cy + bridge.neck / 2 } : { x: cx, y: cy + R };
  const dx = Math.max(0, left + corner - root.x);
  const drop = top - root.y;
  // The return circle touches the trigger at root and the upper left corner
  // of the sheet. As the sheet widens, dx = 0 gives an exact semicircle
  // tangent to its straight edge.
  const innerRadius = drop / 2 + dx ** 2 / (2 * (drop + 2 * corner));
  const ratio = innerRadius / (innerRadius + corner);
  const end = {
    x: root.x + dx * ratio,
    y: root.y + innerRadius + (drop + corner - innerRadius) * ratio,
  };
  const exponent = 2 + (superellipse - 2) * ramp(0, R, root.x - left - corner);
  const point = ({ x, y }: { x: number; y: number }) => `${x} ${y}`;
  const [a, b] = outer?.points ?? [];

  return (
    <span ref={ref} className="mp-select-sheet" aria-hidden="true" data-extent={p.toFixed(3)}>
      {/* WebKit paints the drop shadow on an SVG root. Keep the join in
          its own unshadowed layer so the neck stays flush with the field. */}
      <svg className="mp-select-sheet-body">
        <path
          data-mp-sheet=""
          transform={`translate(${left} ${top})`}
          d={superellipsePath(right - left, height, exponent, corner, corner, 0, 'top')}
        />
      </svg>
      {a && b && drop > 0 && (
        <svg>
          <JointPaint
            d={`M${point(a)} A${jointRadius} ${jointRadius} 0 0 0 ${point(b)} L${point(end)} A${innerRadius} ${innerRadius} 0 0 0 ${point(root)} L${cx} ${cy} Z`}
            bounds={jointBounds([a, b, end, root])}
            blur={fusionBlur * ramp(0, 0.12, p)}
            release={Math.sin(Math.PI * p)}
          />
        </svg>
      )}
    </span>
  );
}
