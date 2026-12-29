'use client';

import { createContext } from 'react';
import type { MorphicDensity } from './density.js';

/** @internal Shared layout between a composed group and the native field. */
export interface InputGroupLayout {
  density: MorphicDensity;
  start: number;
  end: number;
  stacked: boolean;
}

/** @internal The composed and simple inputs use the same field implementation. */
export const InputGroupContext = createContext<InputGroupLayout | null>(null);
