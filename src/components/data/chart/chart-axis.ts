/** Choose evenly distributed labels without moving them away from their points. */
export function chartAxisTicks(
  centers: readonly number[],
  textWidths: readonly number[],
  plotWidth: number,
  edge: number,
  gap = 8,
) {
  const count = centers.length;
  if (!count || !(plotWidth > 0)) return { indices: [] as number[], maxWidths: [] as number[] };
  const maxWidths = centers.map((center) =>
    Math.max(0, Math.min(plotWidth, 2 * (Math.min(center, 1 - center) * plotWidth + edge))),
  );
  const widths = textWidths.map((value, index) => Math.min(Math.max(0, value) + 2, maxWidths[index]));
  if (count === 1) return { indices: [0], maxWidths };
  let shortest = Infinity;
  for (const width of widths) shortest = Math.min(shortest, width);
  const maximum = Math.min(count, Math.floor(plotWidth / (Math.max(1, shortest) + gap)) + 1);
  for (let length = maximum; length >= 2; length--) {
    const indices = Array.from({ length }, (_, index) => Math.round((index * (count - 1)) / (length - 1)));
    let right = -Infinity;
    let fits = true;
    for (const index of indices) {
      const center = centers[index] * plotWidth;
      const left = center - widths[index] / 2;
      if (left - right < gap) {
        fits = false;
        break;
      }
      right = center + widths[index] / 2;
    }
    if (fits) return { indices, maxWidths };
  }
  const last = count - 1;
  const distance = (centers[last] - centers[0]) * plotWidth;
  if (distance <= gap + 2) return { indices: [Math.floor(last / 2)], maxWidths };
  const cap = Math.max(0, distance - gap);
  maxWidths[0] = Math.min(maxWidths[0], cap);
  maxWidths[last] = Math.min(maxWidths[last], cap);
  return { indices: [0, last], maxWidths };
}
