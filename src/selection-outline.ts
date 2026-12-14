// A cubic superellipse x³ + y³ = 1 meets the straight sections with zero
// curvature. Two Béziers per quadrant meet at its 45° parameter. Match the
// midpoint of each octant to the curve to determine the first handle.
const diagonal = Math.cbrt(0.5);
const mid = Math.cbrt(1 - ((7 + diagonal) / 8) ** 3);
const handle = (8 * mid - 7 * diagonal + 3) / 3;

/**
 * The same continuous ends for a track and its moving selection. Width and
 * height describe the drawn box. Offset the parent curve along its normal
 * so the gap stays even where the sides turn, including on short labels.
 */
export function selectionOutline(width: number, height: number, inset = 0): string {
  if (!(width > 0 && height > 0)) return '';
  const gap = Math.max(0, Math.min(inset, height / 3, width / 3));
  const b = height / 2 + gap;
  const a = Math.min(width / 2 + gap, b * 1.25);
  const normal = gap / Math.hypot(a, b);
  const dx = diagonal * a - normal * b;
  const dy = diagonal * b - normal * a;
  const rx = a - gap;
  const ry = height / 2;
  // Both tangent handles at the diagonal point in the direction (a, b).
  const tx = dx - (ry - dy) * (a / b);
  const ty = dy - (rx - dx) * (b / a);
  const hx = rx * handle;
  const hy = ry * handle;
  // The left end is a half-turn of the right end.
  const side = (sign: 1 | -1) => {
    const x = sign === 1 ? width - rx : rx;
    const start = sign === 1 ? 0 : height;
    const end = height - start;
    const edge = x + sign * rx;
    const bend = x + sign * dx;
    const outer = x + sign * tx;
    const flat = x + sign * hx;
    return (
      `H ${x} C ${flat} ${start} ${outer} ${start} ${bend} ${ry - sign * dy}` +
      ` C ${edge} ${ry - sign * ty} ${edge} ${ry - sign * hy} ${edge} ${ry}` +
      ` C ${edge} ${ry + sign * hy} ${edge} ${ry + sign * ty} ${bend} ${ry + sign * dy}` +
      ` C ${outer} ${end} ${flat} ${end} ${x} ${end}`
    );
  };
  return `M ${rx} 0 ${side(1)} ${side(-1)} Z`;
}
