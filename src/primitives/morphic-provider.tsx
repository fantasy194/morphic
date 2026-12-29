'use client';

import { forwardRef, type ComponentPropsWithoutRef, type CSSProperties } from 'react';
import { MotionProvider, useMotion, type MotionSettings } from '../motion/provider.js';
import { cn } from '../lib/utils.js';
import { DensityContext, useMorphicDensity, type MorphicDensity } from './density.js';
import { cornerStyle } from '../lib/geometry/corners.js';

/** Named palettes in the same order as the appearance picker. */
export const morphicPalettes = ['violet', 'blue', 'teal', 'aqua', 'cyan', 'amber', 'rose', 'slate'] as const;
export type MorphicPalette = (typeof morphicPalettes)[number];
export type MorphicMode = 'light' | 'dark' | 'system';

export interface MorphicProviderProps extends ComponentPropsWithoutRef<'div'> {
  /** Inherit the enclosing palette if omitted. */
  palette?: MorphicPalette | 'shadcn';
  /** Set a default for controls without overriding their own density or size. */
  density?: MorphicDensity;
  /** System follows the local media query, without a script or storage. */
  mode?: MorphicMode;
  /** Override only the motion settings that differ in this subtree. */
  motion?: Partial<MotionSettings>;
  /** Override a role locally, including on portals opened inside this scope. */
  style?: CSSProperties & Partial<Record<`--mp-${string}`, string | number>>;
}

/** Scope a palette, color scheme and motion preferences to one part of the page. */
export const MorphicProvider = forwardRef<HTMLDivElement, MorphicProviderProps>(function MorphicProvider(
  { motion, ...props },
  ref,
) {
  return (
    <MotionProvider {...motion}>
      <ThemeScope {...props} ref={ref} />
    </MotionProvider>
  );
});

const ThemeScope = forwardRef<HTMLDivElement, MorphicProviderProps>(function ThemeScope(
  { palette, mode, density, className, children, style, ...props },
  ref,
) {
  const { superellipse, reducedMotion } = useMotion();
  const effectiveDensity = useMorphicDensity(density);
  return (
    <DensityContext.Provider value={effectiveDensity}>
      <div
        data-slot="morphic-provider"
        data-mp-theme={mode}
        data-mp-palette={palette}
        data-mp-density={effectiveDensity}
        data-mp-feedback-reduced={reducedMotion ? '' : undefined}
        {...props}
        ref={ref}
        style={{ ...cornerStyle(superellipse), ...style }}
        className={cn('mp:font-sans mp:text-foreground', className)}
      >
        {children}
      </div>
    </DensityContext.Provider>
  );
});
