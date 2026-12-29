import { superellipsePath } from './superellipse.js';

/**
 * One outline family for the rail and its moving selection. Width and height
 * are the visible bounds. The inset is measured along the outer contour's
 * normal, so the gap is even through the turns.
 */
export function selectionOutline(
  width: number,
  height: number,
  inset = 0,
  exponent = 3,
  maxRadiusX = Infinity,
): string {
  if (!(width > 0 && height > 0)) return '';
  const gap = Math.max(0, Math.min(inset, height / 3, width / 3));
  const outerRadiusY = height / 2 + gap;
  const outerRadiusX = Math.min(width / 2 + gap, outerRadiusY * 1.25, Math.max(0, maxRadiusX));
  return superellipsePath(width, height, exponent, outerRadiusX, outerRadiusY, gap);
}
