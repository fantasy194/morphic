import type { CSSProperties } from 'react';

// CSS superellipse() takes log₂(n), whereas the SVG contours use n directly.
// On engines without corner-shape, reduce the circular radius as n increases.
export function cornerStyle(n: number): CSSProperties {
  return { '--mp-corner-k': Math.log2(n), '--mp-corner-scale': 2 / n } as CSSProperties;
}
