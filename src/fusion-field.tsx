'use client';

import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { fillet, threshold } from './core/index.js';
import { FusionPair } from './fusion.js';
import { useMotion, useSpring } from './motion.js';

export interface FusionFieldReading {
  /** The animated center distance in the SVG coordinate system. */
  distance: number;
  /** A geometric measurement only. Null when apart or using the filter. */
  neck: number | null;
}
export interface FusionFieldProps {
  label: string;
  /** Center distance in model units, clamped to 34–215. */
  value?: number;
  defaultValue?: number;
  /** Requests a change. Escape and pointer cancellation request the starting value. */
  onValueChange?: (value: number) => void;
  renderer?: 'geometry' | 'filter';
  showFields?: boolean;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  id?: string;
  'aria-describedby'?: string;
  /** Optional motion readout rendered beside the SVG. */
  children?: (reading: FusionFieldReading) => ReactNode;
}

const clamp = (value: number) =>
  Number.isFinite(value) ? Math.min(215, Math.max(34, Math.round(value))) : 102;
const center = 181.5;

function pointerX(event: PointerEvent<SVGSVGElement>) {
  const matrix = event.currentTarget.getScreenCTM();
  return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()).x : 0;
}
function Grab({ x }: { x: number }) {
  return (
    <g
      transform={`translate(${x}, 79)`}
      fill="var(--mp-fusion-mark, var(--mp-motion-ink, var(--mp-accent-ink)))"
      aria-hidden="true"
    >
      <circle className="mp-fusion-field__contact" r={13} />
      {[-1, 1].map((col) =>
        [-1, 0, 1].map((row) => <circle key={col + ':' + row} cx={col * 2.55} cy={row * 5} r={1.22} />),
      )}
    </g>
  );
}

/** Drag either side of a pair to inspect the current material at a given distance. */
export const FusionField = forwardRef<SVGSVGElement, FusionFieldProps>(function FusionField(
  {
    label,
    value,
    defaultValue = 102,
    onValueChange,
    renderer = 'geometry',
    showFields = false,
    disabled = false,
    className,
    children,
    ...props
  },
  ref,
) {
  const { radius, attraction, fusionBlur, reducedMotion } = useMotion();
  const [local, setLocal] = useState(() => clamp(defaultValue));
  const distance = clamp(value ?? local);
  const setDistance = (next: number) => {
    if (value === undefined) setLocal(next);
    onValueChange?.(next);
  };
  const geometry = renderer === 'geometry';
  const [dragging, setDragging] = useState(false);
  // A programmatically focused SVG can match :focus-visible even on a mouse press.
  const [pointerFocus, setPointerFocus] = useState(false);
  const drag = useRef<{
    id: number;
    x: number;
    distance: number;
    original: number;
    sign: number;
    target: SVGSVGElement;
  } | null>(null);
  const d = Math.max(24, Math.min(224, useSpring(distance, { immediate: dragging, precision: 0.02 })));
  const a = center - d / 2,
    b = a + d;
  const id = 'mp-field-' + useId().replace(/[^\w-]/g, '');
  const paint = 'var(--mp-fusion-fill, var(--mp-motion, var(--mp-accent)))';
  const finish = () => {
    const grab = drag.current;
    drag.current = null;
    if (grab?.target.hasPointerCapture(grab.id)) grab.target.releasePointerCapture(grab.id);
    setDragging(false);
  };
  useEffect(() => {
    if (disabled && drag.current) finish();
  }, [disabled]);
  const cancel = (pointer?: number) => {
    const grab = drag.current;
    if (grab && (pointer === undefined || pointer === grab.id)) {
      finish();
      if (!disabled) setDistance(grab.original);
    }
  };
  return (
    <>
      <svg
        {...props}
        ref={ref}
        className={['mp-fusion-field', className].filter(Boolean).join(' ')}
        data-mp-feedback-reduced={reducedMotion ? '' : undefined}
        data-pointer-focus={pointerFocus ? '' : undefined}
        data-dragging={dragging && !disabled ? '' : undefined}
        viewBox="0 0 354 158"
        role="slider"
        aria-label={label}
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        aria-valuemin={34}
        aria-valuemax={215}
        aria-valuenow={distance}
        aria-valuetext={distance + ' px'}
        onPointerDown={(event) => {
          if (disabled || drag.current || event.button !== 0 || !event.isPrimary) return;
          setPointerFocus(true);
          const x = pointerX(event);
          drag.current = {
            id: event.pointerId,
            target: event.currentTarget,
            x,
            distance: d,
            original: distance,
            sign: x < center ? -1 : 1,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.focus({ preventScroll: true });
          setDistance(clamp(d));
          setDragging(true);
        }}
        onPointerMove={(event) => {
          const grab = drag.current;
          if (disabled || !grab || grab.id !== event.pointerId) return;
          setDistance(clamp(grab.distance + 2 * grab.sign * (pointerX(event) - grab.x)));
        }}
        onPointerUp={(event) => {
          if (disabled || event.pointerId !== drag.current?.id) return;
          finish();
          const cutoff = threshold(52, 43, radius);
          if (geometry && attraction && Math.abs(distance - cutoff) < attraction * 10) {
            setDistance(clamp(cutoff - 15 * attraction));
          }
        }}
        onPointerCancel={(event) => cancel(event.pointerId)}
        onLostPointerCapture={(event) => cancel(event.pointerId)}
        onBlur={() => {
          setPointerFocus(false);
          cancel();
        }}
        onKeyDown={(event) => {
          if (disabled) return;
          setPointerFocus(false);
          if (event.key === 'Escape') {
            cancel();
            return;
          }
          const step = event.shiftKey ? 10 : 2;
          const next: Record<string, number> = {
            ArrowDown: distance - step,
            ArrowLeft: distance - step,
            ArrowUp: distance + step,
            ArrowRight: distance + step,
            Home: 34,
            End: 215,
          };
          if (Object.hasOwn(next, event.key)) {
            event.preventDefault();
            if (!drag.current) setDistance(clamp(next[event.key]));
          }
        }}
      >
        {!geometry && (
          <defs>
            <filter id={id} x="-30%" y="-45%" width="160%" height="190%" colorInterpolationFilters="sRGB">
              <feGaussianBlur stdDeviation={radius * 0.2 + 2.4} />
              <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 25 -11" />
              <feGaussianBlur stdDeviation={fusionBlur * 0.35} />
            </filter>
          </defs>
        )}
        {showFields && (
          <g
            fill="none"
            className="mp-fusion-field__orbits"
            stroke={paint}
            strokeWidth=".65"
            strokeDasharray="2 3"
          >
            <circle cx={a} cy="79" r={52 + 10 + attraction * 13} />
            <circle cx={b} cy="79" r={43 + 10 + attraction * 13} />
            <path d={`M${a} 79H${b}`} />
          </g>
        )}
        {geometry ? (
          <FusionPair x1={a} y1={79} r1={52} x2={b} y2={79} r2={43} fill={paint} />
        ) : (
          <g fill={paint} filter={`url(#${id})`}>
            <circle cx={a} cy="79" r="52" />
            <circle cx={b} cy="79" r="43" />
          </g>
        )}
        <Grab x={a} />
        <Grab x={b} />
      </svg>
      {children?.({
        distance: d,
        neck: geometry ? (fillet(a, 79, 52, b, 79, 43, radius)?.neck ?? null) : null,
      })}
    </>
  );
});
