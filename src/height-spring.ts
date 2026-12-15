'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import { useSpring } from './motion.js';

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
