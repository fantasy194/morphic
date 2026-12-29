'use client';

import * as React from 'react';
import { materialDefaults, onFrame } from '../../core/index.js';
import { usePageActivity } from '../../hooks/activity.js';
import { useMotion } from '../../motion/provider.js';
import { cn } from '../../lib/utils.js';

export interface LoadingIndicatorProps {
  /** Ring for compact controls, separating drops for larger loading areas. */
  variant?: 'ring' | 'liquid';
  /** The visible region owns progress. Pass null next to an existing status or busy label. */
  label?: string | null;
  /** Size in CSS pixels. Defaults to 16 for a ring or 100 for the liquid material. */
  size?: number;
  /** Freeze the current phase while work or its presentation is paused. */
  paused?: boolean;
  className?: string;
}

/** One indeterminate status, with the visible material independent of announcements. */
export function LoadingIndicator({
  variant = 'ring',
  label = 'Loading',
  size,
  paused = false,
  className,
}: LoadingIndicatorProps) {
  const { reducedMotion } = useMotion();
  const active = usePageActivity();
  const liquid = variant === 'liquid';
  const diameter = size != null && Number.isFinite(size) && size > 0 ? size : undefined;
  const stopped = paused || !active;
  const named = label != null && label.trim().length > 0;
  return (
    <span
      data-slot="loading-indicator"
      className={cn('mp-liquid-loader', className)}
      aria-hidden={named ? undefined : true}
      role={named ? 'status' : undefined}
      aria-label={named ? label : undefined}
    >
      {liquid ? (
        <Drops paused={stopped} size={diameter ?? 100} />
      ) : (
        <span
          data-slot="loading-indicator-ring"
          className="mp-loading"
          aria-hidden="true"
          data-still={reducedMotion || undefined}
          style={{ width: diameter, height: diameter, animationPlayState: stopped ? 'paused' : undefined }}
        />
      )}
      {named && (
        <span data-slot="loading-indicator-label" className="mp-liquid-sr-only">
          {label}
        </span>
      )}
    </span>
  );
}

export interface MetaballLoaderProps {
  paused?: boolean;
  size?: number;
  label?: string;
  className?: string;
}

/** The liquid presentation of LoadingIndicator. */
export function MetaballLoader(props: MetaballLoaderProps) {
  return <LoadingIndicator {...props} variant="liquid" />;
}

const initialPhase = 0.95;
const wave = (angle: number) => 0.5 - 0.5 * Math.cos(angle);

// Four phase-shifted drops leave a common center. The radius of the core
// falls while they separate, so a split does not look like new work arriving.
function loaderPoint(index: number, phase: number) {
  if (index === 0)
    return {
      x: 60 + 1.5 * Math.sin(phase * 2),
      y: 60 - 1.5 * Math.sin(phase),
      r: 20.5 - 6.5 * wave(phase),
    };
  const u = wave(phase - (index - 2.5) * 0.72);
  const travel = u * u * (3 - 2 * u);
  const distance = 11 + 28 * travel;
  const angle = phase * 0.25 + ((index - 1) * Math.PI) / 2 + Math.PI / 4 + 0.18 * travel;
  return {
    x: 60 + Math.cos(angle) * distance,
    y: 60 + Math.sin(angle) * distance,
    r: 10 - 1.9 * travel,
  };
}

/** A bounded SVG-filtered loading indicator. Text stays outside the filter. */
function Drops({ paused, size }: { paused: boolean; size: number }) {
  const { reducedMotion, fusionBlur, stiffness } = useMotion();
  const rootRef = React.useRef<SVGSVGElement>(null);
  const circles = React.useRef<Array<SVGCircleElement | null>>([]);
  const phase = React.useRef(initialPhase);
  const [visible, setVisible] = React.useState(true);
  const token = React.useId().replace(/[^A-Za-z0-9_-]/g, '');
  const filterId = 'mp-loader-filter-' + token;
  const maskId = 'mp-loader-mask-' + token;
  React.useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  React.useEffect(() => {
    if (paused || reducedMotion || !visible) return;
    const rate = Math.min(2, Math.max(0.25, Math.sqrt(stiffness / materialDefaults.stiffness)));
    return onFrame((dt) => {
      phase.current = (phase.current + dt * ((2 * Math.PI) / 3.4) * rate) % (Math.PI * 8);
      circles.current.forEach((circle, i) => {
        if (!circle) return;
        const point = loaderPoint(i, phase.current);
        circle.setAttribute('cx', String(point.x));
        circle.setAttribute('cy', String(point.y));
        circle.setAttribute('r', String(point.r));
      });
    });
  }, [paused, reducedMotion, visible, stiffness]);
  return (
    <svg
      data-slot="loading-indicator-liquid"
      ref={rootRef}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <filter id={filterId} x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
          <feColorMatrix
            in="blur"
            type="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 25 -10"
            result="shape"
          />
          <feGaussianBlur in="shape" stdDeviation={fusionBlur * 0.12} />
        </filter>
        <mask
          id={maskId}
          x="0"
          y="0"
          width="120"
          height="120"
          maskUnits="userSpaceOnUse"
          style={{ maskType: 'alpha' }}
        >
          <g fill="white" filter={`url(#${filterId})`}>
            {Array.from({ length: 5 }, (_, i) => loaderPoint(i, initialPhase)).map((circle, i) => (
              <circle
                key={i}
                ref={(node) => {
                  circles.current[i] = node;
                }}
                cx={circle.x}
                cy={circle.y}
                r={circle.r}
              />
            ))}
          </g>
        </mask>
      </defs>
      <circle cx="60" cy="60" r="48" fill="var(--mp-soft)" />
      <rect width="120" height="120" fill="var(--mp-accent)" mask={`url(#${maskId})`} />
    </svg>
  );
}
