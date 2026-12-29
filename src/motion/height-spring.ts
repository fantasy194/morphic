'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSpring, useSpringEffect } from './provider.js';

const useLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// Let CSS size the first render (including a restored draft). Only subsequent
// changes have a previous height to animate from. A reversal keeps its velocity.
export function useHeightSpring(measured: number | undefined): number | undefined {
  const [ready, setReady] = useState(false);
  const height = useSpring(measured ?? 0, { immediate: !ready, precision: 0.05 });
  const available = measured !== undefined;
  useLayout(() => {
    setReady(available);
  }, [available]);
  return available ? Math.max(0, height) : undefined;
}

/** Measure an unconstrained child, animate its parent. Reading in local CSS
 * pixels keeps ancestor transforms out of the feedback loop. */
export function useIntrinsicHeight(enabled = true) {
  const ref = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<number>();
  const [ready, setReady] = useState(false);
  const [snap, setSnap] = useState(false);
  useLayout(() => {
    const node = ref.current;
    if (!node || !enabled || typeof ResizeObserver === 'undefined') {
      setTarget(undefined);
      return;
    }
    const measure = () => setTarget(node.offsetHeight);
    measure();
    // A positioner may also be observing the parent in this delivery batch.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [enabled]);
  // Write from the spring's frame, outside an overlay positioner's observer
  // delivery. A React state update per frame can otherwise be flushed by the
  // positioner while the browser is still observing that very same box.
  const available = enabled && target !== undefined;
  useSpringEffect(
    available ? target : 0,
    (height) => {
      const node = viewport.current;
      if (!node) return;
      if (available) node.style.setProperty('--mp-intrinsic-height', Math.max(0, height) + 'px');
      else node.style.removeProperty('--mp-intrinsic-height');
      node.toggleAttribute('data-resizing', available && height !== target);
    },
    { immediate: !available || !ready || snap, precision: 0.05 },
  );
  useLayout(() => {
    setReady(available);
  }, [available]);
  useLayout(() => {
    if (snap) setSnap(false);
  }, [snap]);

  // When a newly inserted field gets focus, expose it before the next paint.
  function revealFocus() {
    const node = ref.current;
    if (!node || !available || node.offsetHeight <= (viewport.current?.offsetHeight ?? 0)) return;
    setTarget(node.offsetHeight);
    setSnap(true);
  }
  return { ref, viewport, revealFocus };
}
