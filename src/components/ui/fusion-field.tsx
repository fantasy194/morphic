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
import { fillet, threshold } from '../../core/index.js';
import { FusionPair } from '../../primitives/fusion.js';
import { Icon } from '../../primitives/icon.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { cn } from '../../lib/utils.js';

export interface FusionFieldReading {
  /** The animated center distance in the SVG coordinate system. */
  distance: number;
  /** Disk overlap, independent of whether a fillet or filter joins their edges. */
  overlap: 'none' | 'partial' | 'full';
  /** Null when detached, fully contained or using the filter. */
  neck: number | null;
}
export interface FusionFieldProps {
  label: string;
  /** Center distance in model units, clamped between `minDistance` and 215. */
  value?: number;
  defaultValue?: number;
  /** Minimum center distance in model units, from 0 to 215. Defaults to 34. */
  minDistance?: number;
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

const minimumDistance = (value: number) =>
  Number.isFinite(value) ? Math.min(215, Math.max(0, Math.round(value))) : 34;
const clamp = (value: number, minimum: number) =>
  Number.isFinite(value) ? Math.min(215, Math.max(minimum, Math.round(value))) : Math.max(minimum, 102);
const center = 181.5;
const largeRadius = 52;
const smallRadius = 43;
const containment = largeRadius - smallRadius;

function smoothstep(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function pointerX(event: PointerEvent<SVGSVGElement>) {
  const matrix = event.currentTarget.getScreenCTM();
  return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()).x : 0;
}
function Grab({ x, opacity = 1 }: { x: number; opacity?: number }) {
  return (
    <g
      transform={`translate(${x}, 79)`}
      opacity={opacity}
      data-mp-fusion-grip=""
      color="var(--mp-fusion-mark, var(--mp-motion-ink, var(--mp-accent-ink)))"
      aria-hidden="true"
    >
      <circle className="mp-fusion-field__contact" r={13} fill="currentColor" />
      <Icon name="grip-vertical" size={20} x={-10} y={-10} strokeWidth={2.5} />
    </g>
  );
}

/** Drag either side of a pair to inspect the current material at a given distance. */
export const FusionField = forwardRef<SVGSVGElement, FusionFieldProps>(function FusionField(
  {
    label,
    value,
    defaultValue = 102,
    minDistance = 34,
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
  const minimum = minimumDistance(minDistance);
  const [local, setLocal] = useState(() => clamp(defaultValue, minimum));
  const distance = clamp(value ?? local, minimum);
  const setDistance = (next: number) => {
    const clamped = clamp(next, minimum);
    if (value === undefined) setLocal(clamped);
    onValueChange?.(clamped);
  };
  const geometry = renderer === 'geometry';
  const [dragging, setDragging] = useState(false);
  const [gripSide, setGripSide] = useState<-1 | 1>(-1);
  // A programmatically focused SVG can match :focus-visible even on a mouse press.
  const [pointerFocus, setPointerFocus] = useState(false);
  const drag = useRef<{
    id: number;
    x: number;
    distance: number;
    original: number;
    originalSide: -1 | 1;
    sign: number;
    target: SVGSVGElement;
  } | null>(null);
  const d = Math.max(
    Math.min(24, minimum),
    Math.min(224, useSpring(distance, { immediate: dragging, precision: 0.02 })),
  );
  const a = center - d / 2,
    b = a + d;
  // In the opt-in overlap range the smaller disk is hidden inside the larger
  // one. Let its grip emerge from the first grip only as the disk reappears.
  const secondGrip = minimum < 34 ? smoothstep((d - containment) / 20) : 1;
  const secondFilterDisk = minimum < 34 ? smoothstep((d - containment) / 12) : 1;
  const dragRight = minimum < 34 && gripSide > 0;
  // Keep the held grip under the pointer even before a second one appears.
  const heldGrip = dragRight ? b : a;
  const otherGrip = heldGrip + (dragRight ? -d : d) * secondGrip;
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
      setGripSide(grab.originalSide);
      if (!disabled) setDistance(grab.original);
    }
  };
  return (
    <>
      <svg
        data-slot="fusion-field"
        {...props}
        ref={ref}
        className={cn('mp-fusion-field mp:block mp:box-border mp:w-full', className)}
        data-mp-feedback-reduced={reducedMotion ? '' : undefined}
        data-pointer-focus={pointerFocus ? '' : undefined}
        data-dragging={dragging && !disabled ? '' : undefined}
        viewBox="0 0 354 158"
        role="slider"
        aria-label={label}
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        aria-valuemin={minimum}
        aria-valuemax={215}
        aria-valuenow={distance}
        aria-valuetext={distance + ' px'}
        onPointerDown={(event) => {
          if (disabled || drag.current || event.button !== 0 || !event.isPrimary) return;
          setPointerFocus(true);
          const x = pointerX(event);
          const sign = distance <= containment && d <= containment ? 0 : x < center ? -1 : 1;
          if (minimum < 34 && sign !== 0) setGripSide(sign);
          drag.current = {
            id: event.pointerId,
            target: event.currentTarget,
            x,
            // Grabbing a fully merged target while its spring is settling must
            // not turn a click into a new, non-zero distance.
            distance: sign === 0 ? distance : d,
            original: distance,
            originalSide: gripSide,
            sign,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.focus({ preventScroll: true });
          setDistance(sign === 0 ? distance : d);
          setDragging(true);
        }}
        onPointerMove={(event) => {
          const grab = drag.current;
          if (disabled || !grab || grab.id !== event.pointerId) return;
          const delta = pointerX(event) - grab.x;
          if (grab.sign === 0 && Math.abs(delta) > 0.01) setGripSide(delta > 0 ? 1 : -1);
          setDistance(grab.distance + 2 * (grab.sign === 0 ? Math.abs(delta) : grab.sign * delta));
        }}
        onPointerUp={(event) => {
          if (disabled || event.pointerId !== drag.current?.id) return;
          finish();
          const cutoff = threshold(largeRadius, smallRadius, radius);
          if (geometry && attraction && Math.abs(distance - cutoff) < attraction * 10) {
            setDistance(cutoff - 15 * attraction);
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
            Home: minimum,
            End: 215,
          };
          if (Object.hasOwn(next, event.key)) {
            event.preventDefault();
            if (!drag.current) setDistance(next[event.key]);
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
            <circle cx={a} cy="79" r={largeRadius + 10 + attraction * 13} />
            {secondGrip > 0 && (
              <circle cx={b} cy="79" r={smallRadius + 10 + attraction * 13} opacity={secondGrip} />
            )}
            {secondGrip > 0 && <path d={`M${a} 79H${b}`} opacity={secondGrip} />}
          </g>
        )}
        {geometry ? (
          <FusionPair x1={a} y1={79} r1={largeRadius} x2={b} y2={79} r2={smallRadius} fill={paint} />
        ) : (
          <g fill={paint} filter={`url(#${id})`}>
            <circle cx={a} cy="79" r={largeRadius} />
            {secondFilterDisk > 0 && <circle cx={b} cy="79" r={smallRadius} opacity={secondFilterDisk} />}
          </g>
        )}
        <Grab x={heldGrip} />
        {secondGrip > 0 && <Grab x={otherGrip} opacity={secondGrip} />}
      </svg>
      {children?.({
        distance: d,
        overlap: d <= containment ? 'full' : d < largeRadius + smallRadius ? 'partial' : 'none',
        neck: geometry ? (fillet(a, 79, largeRadius, b, 79, smallRadius, radius)?.neck ?? null) : null,
      })}
    </>
  );
});
