import { createSuperellipseCorner } from './superellipse.js';

type Point = { x: number; y: number };
type Sample = Point & { nx: number; ny: number };
type Bounds = { x: number; y: number; width: number; height: number };

export interface MenuJoinInput {
  /** Source center and radii in the popup's coordinate system. */
  source: { x: number; y: number; rx: number; ry: number };
  /** Animated panel bounds in the popup's coordinate system. */
  surface: { x: number; y: number; width: number; height: number; radius: number };
  popupHeight: number;
  side: 'top' | 'bottom';
  exponent: number;
  radius: number;
  blur: number;
}

export interface MenuJoin {
  d: string;
  bounds: Bounds;
  /** Source-left, panel-left, panel-right and source-right tangencies. */
  points: [Point, Point, Point, Point];
  centers: [Point, Point];
}

const fmt = (value: number) => String(Number(value.toFixed(4)));
const point = (value: Point) => `${fmt(value.x)} ${fmt(value.y)}`;
/** Closest point on an ellipse for a point outside it. */
function ellipsePoint(x: number, y: number, rx: number, ry: number): Point | null {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const xx = rx * rx;
  const yy = ry * ry;
  if ((ax / rx) ** 2 + (ay / ry) ** 2 <= 1) return null;
  const f = (lambda: number) => ((rx * ax) / (lambda + xx)) ** 2 + ((ry * ay) / (lambda + yy)) ** 2 - 1;
  let low = 0;
  let high = Math.max(rx * ax, ry * ay, 1);
  while (f(high) > 0) high *= 2;
  for (let i = 0; i < 34; i++) {
    const mid = (low + high) / 2;
    if (f(mid) > 0) low = mid;
    else high = mid;
  }
  const lambda = (low + high) / 2;
  return {
    x: Math.sign(x) * ((xx * ax) / (lambda + xx)),
    y: Math.sign(y) * ((yy * ay) / (lambda + yy)),
  };
}

/** A circular fillet is tangent to both the source and the rendered panel. */
export function menuJoin(input: MenuJoinInput): MenuJoin | null {
  const { source, surface, radius, blur, exponent, popupHeight, side } = input;
  if (
    ![
      source.x,
      source.y,
      source.rx,
      source.ry,
      surface.x,
      surface.y,
      surface.width,
      surface.height,
      surface.radius,
      radius,
      blur,
      exponent,
      popupHeight,
    ].every(Number.isFinite) ||
    source.rx <= 0 ||
    source.ry <= 0 ||
    surface.width <= 0 ||
    surface.height <= 0 ||
    radius <= 0
  )
    return null;

  // Work with the panel below the source. Mirroring at the end also reverses
  // the arc sweep for a menu opening above its source.
  const mirror = side === 'top';
  const map = (p: Point): Point => ({ x: p.x, y: mirror ? popupHeight - p.y : p.y });
  const center = map(source);
  const top = mirror ? popupHeight - surface.y - surface.height : surface.y;
  const left = surface.x;
  const right = left + surface.width;
  const cornerRadius = Math.min(Math.max(0, surface.radius), surface.width / 2, surface.height / 2);
  const corner = createSuperellipseCorner(cornerRadius, cornerRadius, exponent);
  if (!corner) return null;
  const sideBottom = top + Math.max(cornerRadius, surface.height / 2);
  const curve = (u: number): Sample => {
    if (u <= 1) {
      return { x: left, y: sideBottom + (top + cornerRadius - sideBottom) * u, nx: -1, ny: 0 };
    }
    if (u <= 2) {
      const v = corner.point(2 - u);
      return { x: left + cornerRadius - v.x, y: top + cornerRadius + v.y, nx: -v.nx, ny: v.ny };
    }
    if (u <= 3) {
      return { x: left + cornerRadius + (right - left - 2 * cornerRadius) * (u - 2), y: top, nx: 0, ny: -1 };
    }
    if (u <= 4) {
      const v = corner.point(u - 3);
      return { x: right - cornerRadius + v.x, y: top + cornerRadius + v.y, nx: v.nx, ny: v.ny };
    }
    return { x: right, y: top + cornerRadius + (sideBottom - top - cornerRadius) * (u - 4), nx: 1, ny: 0 };
  };
  const circle = Math.abs(source.rx - source.ry) < 0.001;
  const contact = (u: number) => {
    const panel = curve(u);
    const fillet = { x: panel.x + radius * panel.nx, y: panel.y + radius * panel.ny };
    const dx = fillet.x - center.x;
    const dy = fillet.y - center.y;
    if (circle) {
      const distance = Math.hypot(dx, dy);
      const k = distance ? source.rx / distance : 0;
      return {
        error: distance - source.rx - radius,
        panel,
        fillet,
        source: { x: center.x + dx * k, y: center.y + dy * k },
      };
    }
    const nearest = ellipsePoint(dx, dy, source.rx, source.ry);
    return {
      error: nearest ? Math.hypot(dx - nearest.x, dy - nearest.y) - radius : -radius,
      panel,
      fillet,
      source: nearest ? { x: center.x + nearest.x, y: center.y + nearest.y } : center,
    };
  };
  const roots: number[] = [];
  const count = 160;
  let lastU = 0;
  let last = contact(0).error;
  for (let i = 1; i <= count; i++) {
    const u = (5 * i) / count;
    const value = contact(u).error;
    if ((last > 0 && value <= 0) || (last <= 0 && value > 0)) {
      let low = lastU;
      let high = u;
      const positive = last > 0;
      for (let j = 0; j < 30; j++) {
        const mid = (low + high) / 2;
        if (contact(mid).error > 0 === positive) low = mid;
        else high = mid;
      }
      roots.push((low + high) / 2);
    }
    lastU = u;
    last = value;
  }
  if (roots.length < 2) return null;
  const first = contact(roots[0]);
  const lastContact = contact(roots[roots.length - 1]);
  const [a, b, c, d] = [map(first.source), map(first.panel), map(lastContact.panel), map(lastContact.source)];
  const [f1, f2] = [map(first.fillet), map(lastContact.fillet)];

  const arc = (start: Point, end: Point, focus: Point) => {
    const cross = (start.x - focus.x) * (end.y - focus.y) - (start.y - focus.y) * (end.x - focus.x);
    return `A${fmt(radius)} ${fmt(radius)} 0 0 ${cross >= 0 ? 1 : 0} ${point(end)}`;
  };
  // Back the hidden chords inside each solid body. This prevents the blur
  // from exposing a straight line where a shallow bridge meets a shoulder.
  const pad = Math.max(0, blur) * 0.48;
  const toward = (from: Point, to: Point) => {
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const fraction = distance ? Math.min(1, pad / distance) : 0;
    return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction };
  };
  const bodyCenter = { x: surface.x + surface.width / 2, y: surface.y + surface.height / 2 };
  const support = (start: Point, end: Point, inside: Point) =>
    pad
      ? ` M${point(start)} L${point(toward(start, inside))} L${point(toward(end, inside))} L${point(end)} Z`
      : '';
  const dPath =
    `M${point(a)} ${arc(a, b, f1)} L${point(c)} ${arc(c, d, f2)} Z` +
    support(b, c, bodyCenter) +
    support(d, a, source);
  const points: MenuJoin['points'] = [a, b, c, d];
  const xs = [...points.map((p) => p.x), f1.x - radius, f1.x + radius, f2.x - radius, f2.x + radius];
  const ys = [...points.map((p) => p.y), f1.y - radius, f1.y + radius, f2.y - radius, f2.y + radius];
  return {
    d: dPath,
    points,
    centers: [f1, f2],
    bounds: {
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys),
    },
  };
}
