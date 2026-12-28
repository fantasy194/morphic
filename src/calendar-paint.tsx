'use client';

import * as React from 'react';
import { fillet } from './core/index.js';
import { FilletPaint } from './joint-paint.js';
import { useMotion, useSpringEffect } from './motion.js';

const step = 44;
const r = 18;
const dayX = (i: number) => ((i % 7) + 0.5) * step;
const dayY = (i: number) => (Math.floor(i / 7) + 0.5) * step;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

interface PaintProps {
  cells: string[];
  filled: boolean[];
  endpoints: boolean[];
  multiple: boolean;
  preview: boolean;
}

// One row can fuse. The end of Sunday must never reach across the grid
// to the start of the following week or touch a different row.
export function DateMaterial({ cells, filled, endpoints, multiple, preview }: PaintProps) {
  const { radius, fusionBlur } = useMotion();
  return (
    <svg
      className="mp-cal-material"
      viewBox="0 0 308 264"
      aria-hidden="true"
      data-preview={preview || undefined}
    >
      {cells.map((day, i) => {
        if (!day || !filled[i]) return null;
        const x = dayX(i),
          y = dayY(i);
        const join = i % 7 && filled[i - 1] ? fillet(x - step, y, r, x, y, r, radius) : null;
        const fill = multiple ? 'var(--mp-accent)' : 'var(--mp-cal-band)';
        return (
          <g key={day}>
            {join && (
              <FilletPaint
                data-calendar-join=""
                bridge={join}
                first={{ x: x - step, y }}
                second={{ x, y }}
                blur={fusionBlur}
                fill={fill}
              />
            )}
            <circle className={multiple ? 'mp-cal-mark' : undefined} cx={x} cy={y} r={r} fill={fill} />
          </g>
        );
      })}
      {/* Endpoints cover the small overlap of the adjacent tangent path. */}
      {!multiple &&
        cells.map((day, i) =>
          day && endpoints[i] ? (
            <circle
              className="mp-cal-mark"
              key={day}
              cx={dayX(i)}
              cy={dayY(i)}
              r={r}
              fill="var(--mp-accent)"
            />
          ) : null,
        )}
    </svg>
  );
}

export const UnfoldProgress = React.createContext<number | null>(null);

// Only the paint reads the moving value. The form, clocks and day buttons
// retain their identity when the same spring reverses halfway through a fold.
export function CapsuleDrops({ cells, yearly }: { cells: string[]; yearly: boolean }) {
  const progress = React.useContext(UnfoldProgress);
  const { fusionBlur, reducedMotion } = useMotion();
  const id = 'mp-cal-' + React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  if (reducedMotion || progress === null || progress <= 0 || progress >= 0.97) return null;
  const p = progress;
  const blur = Math.min(fusionBlur, 5) * 0.64;
  const positions = yearly ? cells.slice(0, 12) : cells;
  return (
    <svg
      className="mp-cal-flight mp-cal-drops"
      aria-hidden="true"
      viewBox="0 0 308 292"
      style={{ opacity: clamp((0.97 - p) / 0.26) }}
    >
      {blur > 0 && (
        <defs>
          <filter id={id} x="-8%" y="-30%" width="116%" height="145%" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation={blur} />
            <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" />
          </filter>
        </defs>
      )}
      <g filter={blur > 0 ? 'url(#' + id + ')' : undefined}>
        {positions.map((day, i) => {
          if (!yearly && !day) return null;
          const x = yearly ? 77 * ((i % 4) + 0.5) : dayX(i);
          const y = yearly ? ((Math.floor(i / 4) + 0.5) * 292) / 3 : dayY(i) + 28;
          const lag = 0.02 + (292 - y) / 930 + 0.045 * (1 + Math.cos(i * 43));
          const t = clamp((p - lag) / 0.52),
            arc = Math.sin(t * Math.PI);
          const at = t * t * (3 - 2 * t);
          const size = clamp(t * 9) * (5 + arc * (2 + Math.sin(i * 13)));
          const cx = 154 + (x - 154) * at * at + Math.sin(i * 31) * arc * 20;
          return <ellipse key={i} cx={cx} cy={-58 + (y + 58) * at} rx={size} ry={size * (1 + 0.55 * arc)} />;
        })}
      </g>
    </svg>
  );
}

export type Flight = 'toYear' | 'toMonth' | 'previous' | 'next';
const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

/** A transient copy of the material, never a copy of the labels or controls.
 * Coordinates are shared with the day grid and the twelve month previews. */
export function CalendarFlight({
  flight,
  cells,
  month,
  stage,
}: {
  flight: Flight;
  cells: string[];
  month: number;
  stage: React.RefObject<HTMLDivElement | null>;
}) {
  const { reducedMotion, stiffness } = useMotion();
  const paint = React.useRef<SVGGElement>(null);
  const [finished, setFinished] = React.useState(false);
  const slide = flight === 'previous' || flight === 'next';
  const backward = flight === 'toYear';
  const dots = React.useMemo(
    () =>
      cells.flatMap((day, i) => {
        if (!day) return [];
        const x = dayX(i),
          y = dayY(i) + 28;
        // The miniatures use the same 4 × 3 partition and 7 × 6 dot matrix.
        const mx = ((month % 4) + 0.5) * 77 + ((i % 7) - 3) * 8;
        const my = Math.floor(month / 4) * (292 / 3) + 37 + Math.floor(i / 7) * 8;
        return [{ day, x, y, mx, my, lag: (i % 7) * 0.015 }];
      }),
    [cells, month],
  );

  useLayout(() => {
    const node = stage.current;
    return () => {
      node?.style.removeProperty('--mp-cal-arrive');
    };
  }, [stage]);

  useSpringEffect(
    1,
    (value) => {
      if (finished) return;
      const layer = paint.current;
      const node = stage.current;
      if (!node) return;
      const p = clamp(value);
      if (p >= 1 || reducedMotion) {
        node.style.removeProperty('--mp-cal-arrive');
        setFinished(true);
        return;
      }
      node.style.setProperty('--mp-cal-arrive', String(clamp((p - 0.18) / 0.72)));
      if (!layer) return;
      const amount = clamp((1 - p) * 3.6);
      layer.style.opacity = String(amount * 0.65);
      for (let i = 0; i < dots.length; i++) {
        const ellipse = layer.children[i];
        const { x, y, mx, my, lag } = dots[i];
        const t = clamp((p - lag) / (1 - lag)),
          arc = Math.sin(t * Math.PI);
        const f = backward ? 1 - t : t;
        const cx = slide ? x + (flight === 'previous' ? -1 : 1) * 22 * (1 - t) : mx + (x - mx) * f;
        const cy = slide ? y : my + (y - my) * f;
        const size = slide ? 3 : 2 + 4 * arc;
        ellipse.setAttribute('cx', String(cx));
        ellipse.setAttribute('cy', String(cy));
        ellipse.setAttribute('rx', String(size));
        ellipse.setAttribute('ry', String(size));
      }
    },
    { from: 0, immediate: reducedMotion, stiffness: stiffness * (slide ? 1.4 : 0.64), precision: 0.01 },
  );

  if (finished || reducedMotion) return null;
  return (
    <svg className="mp-cal-flight" aria-hidden="true" viewBox="0 0 308 292">
      <g ref={paint}>
        {dots.map(({ day }) => (
          <ellipse key={day} />
        ))}
      </g>
    </svg>
  );
}
