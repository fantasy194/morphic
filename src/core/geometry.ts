/** A point in the coordinate space of the source SVG. */
export interface Point {
  x: number;
  y: number;
}

export interface Fillet {
  /** A bridge path to render together with the original disks. */
  d: string;
  /** Distance from the line of centers to either fillet-circle center. */
  h: number;
  /** Width of the neck at the line of centers. */
  neck: number;
  /** Tangencies on disk A, disk B, disk B, and disk A, in path order. */
  points: [Point, Point, Point, Point];
}

/**
 * The maximum center distance at which a pair of disks can have a positive
 * neck for this circular fillet radius. Returns 0 for invalid radii.
 */
export function threshold(r1: number, r2: number, radius: number): number {
  if (![r1, r2, radius].every(Number.isFinite) || r1 <= 0 || r2 <= 0 || radius < 0) return 0;
  return Math.sqrt(r1 * r1 + 2 * r1 * radius) + Math.sqrt(r2 * r2 + 2 * r2 * radius);
}

/**
 * Compute the exact concave circular fillet between two disks.
 *
 * Intersections of the disks expanded by `radius` are the centers of the
 * two fillet arcs. Each tangency point lies on its disk's radius towards that
 * center. The path is only the bridge. Draw it and both disks in the same fill.
 * Returns null for containment, zero/invalid radii, or a detached pair.
 */
export function fillet(
  x1: number,
  y1: number,
  r1: number,
  x2: number,
  y2: number,
  r2: number,
  radius: number,
): Fillet | null {
  if (![x1, y1, r1, x2, y2, r2, radius].every(Number.isFinite) || r1 <= 0 || r2 <= 0 || radius <= 0)
    return null;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const distance = Math.hypot(dx, dy);
  // Match the original prototype's tolerance at the containment boundary.
  if (distance <= Math.abs(r1 - r2) + 0.001) return null;

  const a = r1 + radius;
  const b = r2 + radius;
  if (distance >= a + b) return null;
  const along = (distance * distance + a * a - b * b) / (2 * distance);
  const h2 = a * a - along * along;
  if (h2 <= radius * radius || !Number.isFinite(h2)) return null;

  const h = Math.sqrt(h2);
  const ux = dx / distance;
  const uy = dy / distance;
  const nx = -uy;
  const ny = ux;
  const center = (side: number): Point => ({
    x: x1 + ux * along + side * nx * h,
    y: y1 + uy * along + side * ny * h,
  });
  const top = center(-1);
  const bottom = center(1);
  const tangent = (cx: number, cy: number, r: number, f: Point): Point => ({
    x: cx + ((f.x - cx) * r) / (r + radius),
    y: cy + ((f.y - cy) * r) / (r + radius),
  });
  const points: Fillet['points'] = [
    tangent(x1, y1, r1, top),
    tangent(x2, y2, r2, top),
    tangent(x2, y2, r2, bottom),
    tangent(x1, y1, r1, bottom),
  ];
  const fmt = (n: number) => Number(n.toFixed(3));
  const xy = (p: Point) => `${fmt(p.x)} ${fmt(p.y)}`;
  return {
    d: `M${xy(points[0])} A${radius} ${radius} 0 0 0 ${xy(points[1])} L${xy(points[2])} A${radius} ${radius} 0 0 0 ${xy(points[3])} Z`,
    h,
    neck: 2 * (h - radius),
    points,
  };
}

/** Linear attraction strength, clamped to the interval [0, 1]. */
export function proximity(distance: number, range: number): number {
  if (!Number.isFinite(distance) || !Number.isFinite(range) || range <= 0) return 0;
  return Math.max(0, Math.min(1, 1 - distance / range));
}
