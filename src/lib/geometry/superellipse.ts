export type SuperellipsePoint = { x: number; y: number };
type Point = SuperellipsePoint;
type CurvePoint = Point & { dx: number; dy: number };
export type SuperellipseCubic = [Point, Point, Point, Point];
type CurveSegment = SuperellipseCubic;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const fmt = (value: number) => String(Number(value.toFixed(4)));
const coordinates = (point: Point) => fmt(point.x) + ' ' + fmt(point.y);

/**
 * A point on the upper half of a Lamé quadrant and its derivative. The
 * normalized x coordinate is used as parameter, so endpoint tangents remain
 * finite even when the exponent exceeds two.
 */
function sample(u: number, rx: number, ry: number, exponent: number, inset: number): CurvePoint {
  const v = Math.max(0, 1 - u ** exponent) ** (1 / exponent);
  const slope = -((u / v) ** (exponent - 1));
  const gx = u ** (exponent - 1) / rx;
  const gy = v ** (exponent - 1) / ry;
  const magnitude = Math.hypot(gx, gy);
  const nx = gx / magnitude;
  const ny = gy / magnitude;
  const gxPrime = ((exponent - 1) * u ** (exponent - 2)) / rx;
  const gyPrime = ((exponent - 1) * v ** (exponent - 2) * slope) / ry;
  const magnitudePrime = (gx * gxPrime + gy * gyPrime) / magnitude;
  const nxPrime = (gxPrime - nx * magnitudePrime) / magnitude;
  const nyPrime = (gyPrime - ny * magnitudePrime) / magnitude;
  return {
    x: rx * u - inset * nx,
    y: -ry * v + inset * ny,
    dx: rx - inset * nxPrime,
    dy: -ry * slope + inset * nyPrime,
  };
}

/** The top-to-right quarter, centered at the original corner's center. */
function corner(rx: number, ry: number, exponent: number, inset: number): CurveSegment[] | null {
  const diagonal = 0.5 ** (1 / exponent);
  const perOctant = 6;
  const delta = diagonal / perOctant;
  const nodes: CurvePoint[] = [];
  for (let i = 0; i <= perOctant * 2; i++) {
    const swap = i > perOctant;
    // Mirror the integer index. Subtracting rounded floats can make the
    // final sample slightly negative, which is invalid for fractional powers.
    const u = (swap ? 2 * perOctant - i : i) * delta;
    const p = sample(u, swap ? ry : rx, swap ? rx : ry, exponent, inset);
    // The second octant walks the swapped curve backwards.
    nodes.push(swap ? { x: -p.y, y: -p.x, dx: p.dy, dy: p.dx } : p);
  }
  if (nodes.some((p) => p.dx < -1e-7 || p.dy < -1e-7)) return null;
  for (let i = 1; i < nodes.length; i++) {
    if (nodes[i].x < nodes[i - 1].x - 1e-7 || nodes[i].y < nodes[i - 1].y - 1e-7) return null;
  }

  // A Hermite control can otherwise overshoot an almost-flat endpoint by a
  // few thousandths of a pixel. Limit both neighboring slopes together so
  // the curve stays monotone and the shared tangent remains continuous.
  const limited = nodes.map((p, i) => {
    const maxSlope = (axis: 'x' | 'y') => {
      const before = i ? (p[axis] - nodes[i - 1][axis]) / delta : Infinity;
      const after = i + 1 < nodes.length ? (nodes[i + 1][axis] - p[axis]) / delta : Infinity;
      return Math.max(0, 3 * Math.min(before, after));
    };
    return { ...p, dx: clamp(p.dx, 0, maxSlope('x')), dy: clamp(p.dy, 0, maxSlope('y')) };
  });
  return limited.slice(0, -1).map((p0, i) => {
    const p1 = limited[i + 1];
    return [
      p0,
      { x: p0.x + (p0.dx * delta) / 3, y: p0.y + (p0.dy * delta) / 3 },
      { x: p1.x - (p1.dx * delta) / 3, y: p1.y - (p1.dy * delta) / 3 },
      p1,
    ];
  });
}

/** A normal offset folds once its distance reaches the least curvature radius. */
function insetFolds(rx: number, ry: number, exponent: number, inset: number): boolean {
  if (inset <= 0) return false;
  if (inset >= Math.min(rx, ry)) return true;
  // This bound avoids a search for ordinary UI borders and selection gaps.
  const curvatureBound = ((exponent - 1) * Math.max(rx, ry)) / Math.min(rx, ry) ** 2;
  if (inset * curvatureBound < 0.99) return false;
  const curvature = (logRatio: number) => {
    const v = Math.exp(-Math.log1p(Math.exp(exponent * logRatio)) / exponent);
    const u = Math.exp(logRatio) * v;
    const denominator = Math.hypot(rx * v ** (exponent - 1), ry * u ** (exponent - 1));
    return (rx * ry * (exponent - 1) * (u * v) ** (exponent - 2)) / denominator ** 3;
  };
  // Curvature is unimodal along a convex Lamé quadrant. Searching in log
  // slope coordinates resolves the maximum near an axis for unequal radii.
  let low = -24;
  let high = 24;
  for (let i = 0; i < 50; i++) {
    const first = (2 * low + high) / 3;
    const second = (low + 2 * high) / 3;
    if (curvature(first) < curvature(second)) low = first;
    else high = second;
  }
  const maximum = curvature((low + high) / 2);
  return !Number.isFinite(maximum) || inset * maximum >= 1 - 1e-8;
}
export interface SuperellipseCornerSample extends Point {
  /** Unit tangent along the rendered curve, from the top toward the right. */
  tx: number;
  ty: number;
  /** Unit outward normal of the rendered curve. */
  nx: number;
  ny: number;
}

/**
 * Build reusable access to the same cubic corner rendered by superellipsePath.
 * Coordinates are relative to its center, from (0, -ry) to (rx, 0). `t` runs
 * from 0 to 1 over the cubic segments. Partial segments use de Casteljau, so
 * points, tangents and emitted path pieces meet exactly.
 */
export function createSuperellipseCorner(rx: number, ry: number, n: number) {
  if (![rx, ry].every(Number.isFinite) || rx <= 0 || ry <= 0) return null;
  const exponent = Number.isFinite(n) ? clamp(n, 2, 5) : 3;
  const all = corner(rx, ry, exponent, 0);
  if (!all) return null;
  const lerp = (a: Point, b: Point, t: number): Point => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  });
  const portion = (parameter = 1): SuperellipseCubic[] => {
    const t = Number.isFinite(parameter) ? clamp(parameter, 0, 1) : 0;
    const scaled = t * all.length;
    const whole = Math.floor(scaled);
    const result = all.slice(0, whole);
    const partial = scaled - whole;
    if (partial > 0 && whole < all.length) {
      const [a, b, c, d] = all[whole];
      const ab = lerp(a, b, partial);
      const bc = lerp(b, c, partial);
      const cd = lerp(c, d, partial);
      const abc = lerp(ab, bc, partial);
      const bcd = lerp(bc, cd, partial);
      result.push([a, ab, abc, lerp(abc, bcd, partial)]);
    }
    return result;
  };
  const at = (parameter: number): SuperellipseCornerSample => {
    const t = Number.isFinite(parameter) ? clamp(parameter, 0, 1) : 0;
    const scaled = t * all.length;
    const index = Math.min(all.length - 1, Math.floor(scaled));
    const local = scaled - index;
    const [a, b, c, d] = all[index];
    const s = 1 - local;
    const x = s ** 3 * a.x + 3 * s ** 2 * local * b.x + 3 * s * local ** 2 * c.x + local ** 3 * d.x;
    const y = s ** 3 * a.y + 3 * s ** 2 * local * b.y + 3 * s * local ** 2 * c.y + local ** 3 * d.y;
    const dx = 3 * (s ** 2 * (b.x - a.x) + 2 * s * local * (c.x - b.x) + local ** 2 * (d.x - c.x));
    const dy = 3 * (s ** 2 * (b.y - a.y) + 2 * s * local * (c.y - b.y) + local ** 2 * (d.y - c.y));
    const length = Math.hypot(dx, dy);
    const tx = length ? dx / length : 0;
    const ty = length ? dy / length : 1;
    return { x, y, tx, ty, nx: ty, ny: -tx };
  };
  return { point: at, segments: portion };
}

/**
 * Convex erosion fallback when an inset exceeds a corner's local radius of
 * curvature. Intersect the inward-shifted support lines instead of emitting
 * a self-intersecting normal-offset curve.
 */
function convexInset(
  width: number,
  height: number,
  exponent: number,
  rx: number,
  ry: number,
  inset: number,
): string {
  const outerWidth = width + inset * 2;
  const outerHeight = height + inset * 2;
  const halfCoreWidth = outerWidth / 2 - rx;
  const halfCoreHeight = outerHeight / 2 - ry;
  const dual = exponent / (exponent - 1);
  const count = Math.min(1024, Math.max(256, Math.ceil(10 * Math.sqrt(Math.max(rx, ry)))));
  let polygon: Point[] = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
  for (let i = 0; i < count && polygon.length; i++) {
    const angle = (i * Math.PI * 2) / count;
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    const support =
      halfCoreWidth * Math.abs(nx) +
      halfCoreHeight * Math.abs(ny) +
      ((rx * Math.abs(nx)) ** dual + (ry * Math.abs(ny)) ** dual) ** (1 / dual) -
      inset;
    const signed = (p: Point) => (p.x - width / 2) * nx + (p.y - height / 2) * ny - support;
    const next: Point[] = [];
    for (let j = 0; j < polygon.length; j++) {
      const a = polygon[j];
      const b = polygon[(j + 1) % polygon.length];
      const da = signed(a);
      const db = signed(b);
      const inA = da <= 1e-9;
      const inB = db <= 1e-9;
      if (inA) next.push(a);
      if (inA !== inB) {
        const t = da / (da - db);
        next.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    polygon = next;
  }
  if (!polygon.length) return '';
  return (
    'M ' +
    coordinates(polygon[0]) +
    ' ' +
    polygon
      .slice(1)
      .map((p) => 'L ' + coordinates(p))
      .join(' ') +
    ' Z'
  );
}

/**
 * Draw a rounded rectangle with Lamé superellipse corners. `width` and
 * `height` are the final bounds. `rx` and `ry` are the outer radii before
 * `inset`; the resulting inner contour is offset by that distance along the
 * normal and translated back to the final 0..width by 0..height box.
 * A disk attached at the end can keep its exact upper or both circular
 * corners while the other corners follow the global exponent. Use a progress
 * between 0 and 1 to round the joining end continuously during attachment.
 *
 * Exponents are bounded to [2, 5]. Nonpositive dimensions return no path.
 */
export function superellipsePath(
  width: number,
  height: number,
  n: number,
  rx: number,
  ry = rx,
  inset = 0,
  roundEnd: 'none' | 'top' | 'both' | { progress: number } = 'none',
): string {
  if (![width, height].every(Number.isFinite) || width <= 0 || height <= 0) return '';
  const exponent = Number.isFinite(n) ? clamp(n, 2, 5) : 3;
  const gap = Number.isFinite(inset) ? Math.max(0, inset) : 0;
  const outerWidth = width + gap * 2;
  const outerHeight = height + gap * 2;
  if (![outerWidth, outerHeight].every(Number.isFinite)) return '';
  const a = Number.isFinite(rx) ? clamp(rx, 0, outerWidth / 2) : 0;
  const b = Number.isFinite(ry) ? clamp(ry, 0, outerHeight / 2) : 0;
  if (!a || !b) return 'M 0 0 H ' + fmt(width) + ' V ' + fmt(height) + ' H 0 Z';
  const segments = insetFolds(a, b, exponent, gap) ? null : corner(a, b, exponent, gap);
  if (!segments) return convexInset(width, height, exponent, a, b, gap);

  const progress =
    typeof roundEnd === 'object' && Number.isFinite(roundEnd.progress)
      ? clamp(roundEnd.progress, 0, 1)
      : roundEnd === 'both'
        ? 1
        : 0;
  const joining =
    progress > 0 && progress < 1 && exponent !== 2
      ? (corner(a, b, exponent + (2 - exponent) * progress, gap) ?? segments)
      : segments;
  const left = a - gap;
  const right = width + gap - a;
  const top = b - gap;
  const bottom = height + gap - b;
  const command = (mirrorX: boolean, mirrorY: boolean, reverse: boolean) => {
    const transform = (p: Point): Point => ({
      x: (mirrorX ? left : right) + (mirrorX ? -p.x : p.x),
      y: (mirrorY ? bottom : top) + (mirrorY ? -p.y : p.y),
    });
    const quadrant = mirrorX ? segments : joining;
    const list = reverse ? [...quadrant].reverse() : quadrant;
    return list
      .map((segment) => {
        const controls = reverse
          ? [segment[2], segment[1], segment[0]]
          : [segment[1], segment[2], segment[3]];
        return 'C ' + controls.map((p) => coordinates(transform(p))).join(' ');
      })
      .join(' ');
  };
  return (
    'M ' +
    fmt(left) +
    ' 0 H ' +
    fmt(right) +
    ' ' +
    (progress < 1 && roundEnd !== 'top'
      ? command(false, false, false)
      : `A ${fmt(left)} ${fmt(top)} 0 0 1 ${fmt(width)} ${fmt(top)}`) +
    ' V ' +
    fmt(bottom) +
    ' ' +
    (progress < 1
      ? command(false, true, true)
      : `A ${fmt(left)} ${fmt(top)} 0 0 1 ${fmt(right)} ${fmt(height)}`) +
    ' H ' +
    fmt(left) +
    ' ' +
    command(true, true, false) +
    ' V ' +
    fmt(top) +
    ' ' +
    command(true, false, true) +
    ' Z'
  );
}
