'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { onFrame, stepSpring } from '../core/index.js';
import { useMotion } from './provider.js';

const useLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const duration = 0.64;
const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));

export interface Impulse {
  active: boolean;
  phases: readonly number[];
  sample: (delayMs: number) => number;
}

const rest: Impulse = { active: false, phases: [], sample: () => 0 };

// Each arrival adds velocity to a resting spring. Delayed samples describe
// the same physical response at different distances from the source.
function response(ages: number[], damping: number): Impulse {
  const sample = (delayMs: number) => {
    let value = 0;
    for (const age of ages) {
      const s = age - clamp(delayMs, 0, 110) / 1000;
      if (s <= 0 || s >= 0.53) continue;
      const point = stepSpring({ value: 0, velocity: 35 }, 0, s, {
        stiffness: 570,
        damping: clamp(damping * 0.38, 0.22, 0.65),
      });
      value += point.value * clamp((0.53 - s) / 0.12);
    }
    return clamp(value, -0.75, 1.18);
  };
  return { active: true, phases: ages.map((age) => clamp(age / duration)), sample };
}

/** A new, accepted event can move a surface even if it was already open. */
export function useImpulse(enabled: boolean, revision?: string | number): Impulse {
  const motion = useMotion();
  const settings = useRef(motion);
  const last = useRef({ enabled, revision });
  const ages = useRef<number[]>([]);
  const stop = useRef<(() => void) | null>(null);
  const [state, setState] = useState(rest);
  useLayout(
    () => () => {
      stop.current?.();
      stop.current = null;
      ages.current = [];
    },
    [],
  );
  useLayout(() => {
    settings.current = motion;
    const fire = enabled && (!last.current.enabled || !Object.is(revision, last.current.revision));
    last.current = { enabled, revision };
    if (motion.reducedMotion) {
      stop.current?.();
      stop.current = null;
      ages.current = [];
      setState(rest);
    } else if (fire) {
      // Bound a burst while carrying through the previous deformation.
      ages.current = [0, ...ages.current.slice(0, 2)];
      setState(response(ages.current, motion.damping));
      if (!stop.current) {
        stop.current = onFrame((dt) => {
          const { stiffness, damping } = settings.current;
          const delta = dt * clamp(Math.sqrt(stiffness / 320), 0.24, 2);
          ages.current = ages.current.map((age) => age + delta).filter((age) => age < duration);
          if (ages.current.length) setState(response(ages.current, damping));
          else {
            stop.current?.();
            stop.current = null;
            setState(rest);
          }
        });
      }
    }
  }, [enabled, revision, motion]);
  return motion.reducedMotion ? rest : state;
}

function createField() {
  const points = [];
  for (let y = -96; y <= 96; y += 12) {
    for (let x = -168; x <= 168; x += 12) {
      const r = Math.hypot(x / 178, y / 106);
      if (r > 1 || r < 0.01) continue;
      points.push({ x, y, r, ux: x / (178 * r), uy: y / (106 * r), fade: clamp((1 - r) * 4.5) });
    }
  }
  return points;
}

/** Bend the local point field around an arrival, then let one crest travel out.
 * The previous crest keeps travelling when the next message arrives. */
export function Ripple({ pulse }: { pulse: Impulse }) {
  const points = useMemo(createField, []);
  const waves = pulse.phases.map((t) => ({
    crest: 0.08 + 1.26 * (1 - (1 - t) ** 1.5),
    envelope: Math.sin(Math.PI * t) ** 0.8,
  }));
  const bands = Array<string>(8).fill('');
  for (const { x, y, r, ux, uy, fade } of points) {
    let shift = 0,
      weight = 0;
    for (const { crest, envelope } of waves) {
      const distance = (r - crest) / 0.24;
      if (Math.abs(distance) > 2) continue;
      // Pull the points in, then reverse the displacement behind the crest.
      const local = Math.exp(-distance * distance * 1.4) * envelope;
      shift -= distance * local * 18;
      weight += local;
    }
    const band = Math.round(clamp(weight * fade) * bands.length) - 1;
    if (band < 0) continue;
    const offset = clamp(shift, -8, 8) * fade;
    bands[band] += `M${(x + ux * offset).toFixed(1)} ${(y + uy * offset).toFixed(1)}h.01`;
  }
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="mp-ripple"
      viewBox="-180 -110 360 220"
      preserveAspectRatio="none"
      fill="none"
      stroke="var(--mp-accent)"
      strokeWidth={2.35}
      strokeLinecap="round"
    >
      {bands.map((d, i) => d && <path key={i} d={d} opacity={(i + 1) * 0.055} />)}
    </svg>
  );
}
