'use client';

import { createContext, useContext } from 'react';

/** Shared layout intent. Each control retains its own geometry and hit area. */
export type MorphicDensity = 'default' | 'compact';
export const DensityContext = createContext<MorphicDensity>('default');

/** A control's explicit density takes precedence over the nearest provider. */
export function useMorphicDensity(local?: MorphicDensity): MorphicDensity {
  const inherited = useContext(DensityContext);
  return local ?? inherited;
}
