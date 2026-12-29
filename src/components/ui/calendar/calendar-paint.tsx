'use client';

import * as React from 'react';
import { fillet } from '../../../core/index.js';
import { FilletPaint } from '../../../primitives/joint-paint.js';
import { useMotion, useSpring, useSpringEffect } from '../../../motion/provider.js';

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
  if (reducedMotion || progress === null || progress <= 0 || progress >= 0.7) return null;
  const p = progress;
  const blur = Math.min(fusionBlur, 5) * 0.64;
  const positions = yearly ? cells.slice(0, 12) : cells;
  return (
    <svg
      className="mp-cal-flight mp-cal-drops"
      aria-hidden="true"
      viewBox="0 0 308 292"
      style={{ opacity: clamp((0.7 - p) / 0.15) }}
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

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

/** Translate only the incoming numerals; their buttons and hit areas stay put. */
export function CalendarSlide({
  direction,
  stage,
}: {
  direction: -1 | 1;
  stage: React.RefObject<HTMLDivElement | null>;
}) {
  const { stiffness, damping, reducedMotion } = useMotion();
  useLayout(() => {
    const node = stage.current;
    return () => {
      node?.style.removeProperty('--mp-cal-slide');
      node?.style.removeProperty('--mp-cal-slide-alpha');
    };
  }, [stage]);
  useSpringEffect(
    0,
    (value) => {
      const node = stage.current;
      if (!node) return;
      node.style.setProperty('--mp-cal-slide', value * 8 + 'px');
      node.style.setProperty('--mp-cal-slide-alpha', String(1 - Math.min(1, Math.abs(value)) * 0.25));
    },
    { from: direction, stiffness: stiffness * 1.2, damping: Math.max(1, damping), immediate: reducedMotion },
  );
  return null;
}

/** A transient copy of the material, never a copy of the labels or controls.
 * Coordinates are shared with the day grid and the twelve month previews. */
export function CalendarFlight({
  yearly,
  cells,
  month,
  stage,
}: {
  yearly: boolean;
  cells: string[];
  month: number;
  stage: React.RefObject<HTMLDivElement | null>;
}) {
  const { reducedMotion, stiffness, damping } = useMotion();
  // One spring belongs to the view, not to each click. Changing the target
  // halfway through a zoom reverses its current position and velocity.
  const target = yearly ? 0 : 1;
  const value = useSpring(target, {
    stiffness: stiffness * 0.64,
    damping: Math.max(1, damping),
    precision: 0.002,
  });
  const p = clamp(value);
  const [completion, setCompletion] = React.useState({ target, done: true });
  const reached = reducedMotion || (target === 1 ? value >= 1 : value <= 0);
  if (completion.target !== target) setCompletion({ target, done: reached });
  else if (!completion.done && reached) setCompletion({ target, done: true });
  const moving = completion.target === target ? !completion.done && !reached : !reached;
  const dots = React.useMemo(
    () =>
      cells.flatMap((day, i) => {
        if (!day) return [];
        const x = dayX(i),
          y = dayY(i) + 28;
        // The miniatures use the same 4 × 3 partition and 7 × 6 dot matrix.
        const mx = ((month % 4) + 0.5) * 77 + ((i % 7) - 3) * 8;
        const my = Math.floor(month / 4) * (292 / 3) + 37 + Math.floor(i / 7) * 8;
        return [{ day, x, y, mx, my }];
      }),
    [cells, month],
  );

  // Retire the travelling material before the destination labels appear.
  // This also makes the boundary deterministic when the direction reverses.
  const reveal = yearly ? clamp((0.25 - p) / 0.25) : clamp((p - 0.75) / 0.25);
  const opacity = yearly ? clamp((p - 0.25) / 0.2) : clamp((0.75 - p) / 0.2);
  useLayout(() => {
    const node = stage.current;
    if (!node) return;
    node.toggleAttribute('data-zooming', moving && reveal < 0.8);
    if (moving) node.style.setProperty('--mp-cal-arrive', String(reveal));
    else node.style.removeProperty('--mp-cal-arrive');
    return () => {
      node.style.removeProperty('--mp-cal-arrive');
      node.removeAttribute('data-zooming');
    };
  }, [moving, reveal, stage]);

  if (!moving) return null;
  return (
    <svg className="mp-cal-flight mp-cal-zoom" aria-hidden="true" viewBox="0 0 308 292" style={{ opacity }}>
      {dots.map(({ day, x, y, mx, my }) => {
        const arc = Math.sin(p * Math.PI);
        const size = 2 + 4 * arc;
        return <ellipse key={day} cx={mx + (x - mx) * p} cy={my + (y - my) * p} rx={size} ry={size} />;
      })}
    </svg>
  );
}
