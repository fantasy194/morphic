'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMotion } from './provider.js';
import { onFrame } from '../core/index.js';
import {
  createSurfaceTravel,
  retargetSurfaceTravel,
  stepSurfaceTravel,
  surfaceFrame,
  type SurfaceFrame,
  type SurfaceTravel,
} from './surface-travel.js';

const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** The shared pure controller owns motion; React subscribes only while active. */
export function useSurfaceTravel(left: number, width: number, height: number): SurfaceFrame {
  const motion = useMotion();
  const engine = useRef<SurfaceTravel>(createSurfaceTravel({ x: left, y: 0, width, height }));
  const [frame, setFrame] = useState(() => surfaceFrame(engine.current));
  const settings = useRef(motion);
  const stop = useRef<(() => void) | null>(null);

  useClientLayoutEffect(() => {
    return () => {
      stop.current?.();
      stop.current = null;
    };
  }, []);

  useClientLayoutEffect(() => {
    settings.current = motion;
    // The height is shared by every choice on a horizontal rail. A new height
    // means the rail itself resized. Fit the new geometry before paint so that
    // a thumb or highlight cannot overflow while the former spring settles.
    const immediate = motion.reducedMotion || Math.abs(height - engine.current.target.height) > 0.01;
    const next = retargetSurfaceTravel(engine.current, { x: left, y: 0, width, height }, immediate);
    if (next !== engine.current) {
      engine.current = next;
      setFrame(surfaceFrame(next));
    }
    if (immediate) {
      stop.current?.();
      stop.current = null;
      return;
    }
    if (engine.current.phase === 'rest' || stop.current) return;
    stop.current = onFrame((delta) => {
      engine.current = stepSurfaceTravel(engine.current, delta, settings.current);
      setFrame(surfaceFrame(engine.current));
      if (engine.current.phase === 'rest') {
        stop.current?.();
        stop.current = null;
      }
    });
  }, [height, left, motion, width]);
  return frame;
}
