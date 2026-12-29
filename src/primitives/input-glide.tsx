'use client';

import * as React from 'react';
import { usePageActivity } from '../hooks/activity.js';
import { materialDefaults, onFrame } from '../core/index.js';
import { useMotion } from '../motion/provider.js';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const initialPhase = 0.32;
const spacing = 1.52;

/** A periodic pair of crests. The next one is already approaching the left
 * end as the previous one leaves the right, so velocity never reverses. */
export function glideFrame(width: number, height: number, phase: number, level: number) {
  const r = height / 2;
  const span = width - height;
  const a = spacing * (phase - Math.floor(phase)) - 0.26;
  const b = a + (a < 0.5 ? spacing : -spacing);
  const pulse = (distance: number) => Math.exp(-15 * distance * distance);
  const count = Math.min(512, Math.max(42, Math.ceil(span / 4)));
  let upper = '';
  let lower = '';
  let first = 0;
  let last = 0;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    // Flatten the slope at the shoulders to meet both circular end caps.
    const u = t + 0.045 * (Math.exp(-t / 0.045) - Math.exp((t - 1) / 0.045));
    const rise = level * height * 0.077 * (pulse(u - a) + pulse(u - b));
    const x = (r + span * t).toFixed(2);
    if (i === 0) first = r + rise;
    if (i === count) last = r + rise;
    upper += (i === 0 ? 'M' : 'L') + x + ' ' + (-rise).toFixed(2);
    lower = (i === count ? '' : 'L') + x + ' ' + (height + rise).toFixed(2) + lower;
  }
  const arc = (radius: number) => 'A' + radius + ' ' + radius + ' 0 0 1 ';
  return {
    d: upper + arc(last) + lower + arc(first) + r + ' ' + (r - first) + 'Z',
    origin: r + span * a,
    neighbor: r + span * b,
  };
}

interface GlideProps {
  width: number;
  height: number;
  level: number;
  period?: number;
  paused?: boolean;
  above: boolean;
  below: boolean;
}

/** Only the silhouette and two light sources move. The dot grid is fixed
 * in field coordinates and the native input never enters this SVG. */
export function InputGlide({ width, height, level, period, paused, above, below }: GlideProps) {
  const path = React.useRef<SVGPathElement>(null);
  const crest = React.useRef<SVGEllipseElement>(null);
  const neighbor = React.useRef<SVGEllipseElement>(null);
  const phase = React.useRef(initialPhase);
  const active = usePageActivity();
  const { reducedMotion, stiffness } = useMotion();
  const [visible, setVisible] = React.useState(true);
  const id = 'mp-glide-' + React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const dots = above || below;
  const seconds =
    period !== undefined && Number.isFinite(period) ? Math.min(12, Math.max(0.65, period)) : 1.28;
  const speed = Math.min(2, Math.max(0.25, Math.sqrt(stiffness / materialDefaults.stiffness)));
  const reach = Math.min(0.34 * width, 154);
  const first = React.useMemo(() => glideFrame(width, height, initialPhase, level), [width, height, level]);
  React.useEffect(() => {
    const element = path.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useLayout(() => {
    const paint = (dt: number) => {
      phase.current = (phase.current + (dt * speed) / seconds) % 1;
      const frame = glideFrame(width, height, phase.current, level);
      path.current?.setAttribute('d', frame.d);
      crest.current?.setAttribute('cx', String(frame.origin));
      neighbor.current?.setAttribute('cx', String(frame.neighbor));
    };
    paint(0);
    if (active && visible && !paused && !reducedMotion) return onFrame(paint);
  }, [active, visible, paused, reducedMotion, seconds, speed, width, height, level, dots]);

  return (
    <g className="mp-input-glide">
      {dots && (
        <>
          <defs>
            <pattern
              id={id + '-grid'}
              patternUnits="userSpaceOnUse"
              x={width / 2 - 5}
              y={2}
              width={10}
              height={10}
            >
              <circle cx={5} cy={5} r={1.25} fill="white" />
            </pattern>
            <linearGradient id={id + '-sides'} gradientUnits="userSpaceOnUse" x1={0} x2={width}>
              <stop stopColor="white" stopOpacity={0} />
              <stop offset={Math.min(0.5, 44 / width)} stopColor="white" />
              <stop offset={Math.max(0.5, 1 - 44 / width)} stopColor="white" />
              <stop offset={1} stopColor="white" stopOpacity={0} />
            </linearGradient>
            <mask id={id + '-edge'} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={52}>
              <rect width={width} height={52} fill={'url(#' + id + '-sides)'} />
            </mask>
            <mask id={id + '-dots'} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={52}>
              <rect width={width} height={52} fill={'url(#' + id + '-grid)'} mask={'url(#' + id + '-edge)'} />
            </mask>
            <radialGradient id={id + '-falloff'}>
              {[1, 0.85, 0.52, 0.23, 0.075, 0].map((opacity, index) => (
                <stop key={index} offset={index / 5} stopColor="currentColor" stopOpacity={opacity} />
              ))}
            </radialGradient>
            <g id={id + '-band'} mask={'url(#' + id + '-dots)'} fill={'url(#' + id + '-falloff)'}>
              <ellipse ref={crest} cx={first.origin} cy={6} rx={reach * 1.4} ry={48} />
              <ellipse ref={neighbor} cx={first.neighbor} cy={6} rx={reach * 1.4} ry={48} />
            </g>
          </defs>
          <g opacity={0.32 * level} data-mp-glide-dots="">
            {above && <use href={'#' + id + '-band'} transform="scale(1 -1)" />}
            {below && <use href={'#' + id + '-band'} transform={'translate(0 ' + height + ')'} />}
          </g>
        </>
      )}
      <g className="mp-input-glide__focus" fill="none">
        <use
          href={'#' + id + '-wave'}
          stroke="var(--mp-field-ink, var(--mp-focus))"
          strokeWidth="calc(2 * (var(--mp-focus-width, 2px) + var(--mp-focus-gap, 2px)))"
        />
        <use
          href={'#' + id + '-wave'}
          stroke="var(--mp-panel)"
          strokeWidth="calc(2 * var(--mp-focus-gap, 2px))"
        />
      </g>
      <path ref={path} id={id + '-wave'} data-mp-glide-wave="" d={first.d} />
    </g>
  );
}
