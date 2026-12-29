/** Pure layout calculations for equally spaced observations. */
export interface ChartDatum {
  id: string;
  label: string;
  values: Readonly<Record<string, number | null | undefined>>;
}

export interface ChartSeriesDatum {
  id: string;
  label: string;
  color?: string;
}

export const chartPlot = { left: 8, right: 992, top: 8, bottom: 172 } as const;
const width = chartPlot.right - chartPlot.left;
const height = chartPlot.bottom - chartPlot.top;

/** Map a pointer in the SVG viewport to its nearest equal-width bucket. */
export function chartIndexAtPosition(fraction: number, count: number) {
  if (!Number.isFinite(fraction) || count <= 0) return -1;
  const position = (fraction * 1000 - chartPlot.left) / width;
  return Math.max(0, Math.min(count - 1, Math.floor(position * count)));
}

export function chartValue(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Choose evenly spaced decimal ticks without subtracting extreme raw values. */
function chartTickScale(lower: number, upper: number, scale: number) {
  const span = upper - lower;
  const rough = span / 4;
  const logScale = Math.log10(scale);
  const power = Math.floor(Math.log10(rough) + logScale);
  const magnitude = 10 ** (power - logScale);
  const fraction = rough / magnitude;
  const factor = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  const step = magnitude * factor;
  const first = Math.floor(lower / step + 1e-10);
  const last = Math.ceil(upper / step - 1e-10);
  if (
    !Number.isFinite(step) ||
    step <= 0 ||
    !Number.isSafeInteger(first) ||
    !Number.isSafeInteger(last) ||
    last <= first ||
    last - first > 10
  ) {
    return { lower, upper, positions: [lower, lower + span / 2, upper], precision: 17 };
  }
  const positions = Array.from({ length: last - first + 1 }, (_, index) => {
    const value = (first + index) * step;
    return Math.abs(value) <= step * 1e-10 ? 0 : value;
  });
  return {
    lower: positions[0],
    upper: positions[positions.length - 1],
    positions,
    precision: Math.min(17, Math.max(12, Math.ceil(-Math.log10(step)) + 3)),
  };
}

export function chartLayout(
  points: readonly ChartDatum[],
  series: readonly ChartSeriesDatum[],
  bars: boolean,
  stacked = false,
) {
  let min = Infinity;
  let max = -Infinity;
  for (const point of points) {
    for (const item of series) {
      const value = chartValue(point.values[item.id]);
      if (value !== null) {
        min = Math.min(min, value);
        max = Math.max(max, value);
      }
    }
  }
  const empty = min === Infinity;
  if (empty) min = max = 0;
  // Scale before subtracting so a domain such as [-1e308, 1e308] stays finite.
  const scale = Math.max(Math.abs(min), Math.abs(max)) || 1;
  let lower = min / scale;
  let upper = max / scale;
  const finiteTick = (number: number) => Math.max(-Number.MAX_VALUE, Math.min(Number.MAX_VALUE, number));
  // Normalize before accumulating. This keeps segment geometry finite even if
  // the mathematical sum exceeds the largest representable JavaScript number.
  const stacks =
    bars && stacked
      ? points.map((point) => {
          let positive = 0;
          let negative = 0;
          return series.map((item) => {
            const value = chartValue(point.values[item.id]);
            if (value === null) return null;
            const from = value < 0 ? negative : positive;
            const to = from + value / scale;
            if (value < 0) negative = to;
            else positive = to;
            return { from, to };
          });
        })
      : null;
  if (stacks) {
    lower = 0;
    upper = 0;
    for (const stack of stacks) {
      for (const segment of stack) {
        if (!segment) continue;
        lower = Math.min(lower, segment.from, segment.to);
        upper = Math.max(upper, segment.from, segment.to);
      }
    }
    min = finiteTick(lower * scale);
    max = finiteTick(upper * scale);
  } else if (bars) {
    min = Math.min(0, min);
    max = Math.max(0, max);
    lower = Math.min(0, lower);
    upper = Math.max(0, upper);
  }
  if (lower === upper) {
    if (bars && lower === 0) {
      upper = 1;
    } else {
      const pad = Math.max(0.1, Math.abs(lower) * 0.1);
      lower -= pad;
      upper += pad;
    }
  }
  const tickScale = chartTickScale(lower, upper, scale);
  lower = tickScale.lower;
  upper = tickScale.upper;
  const x = (index: number) => chartPlot.left + ((index + 0.5) / Math.max(1, points.length)) * width;
  const yScaled = (value: number) => chartPlot.bottom - ((value - lower) / (upper - lower)) * height;
  const y = (value: number) => yScaled(value / scale);
  const step = width / Math.max(1, points.length);
  const lowerTick = lower * scale;
  const upperTick = upper * scale;
  const seenTicks = new Set<string>();
  const ticks = tickScale.positions.flatMap((position) => {
    const raw = position * scale;
    const overflow = raw === Infinity ? 1 : raw === -Infinity ? -1 : 0;
    const value = overflow ? finiteTick(raw) : Number(raw.toPrecision(tickScale.precision));
    const key = `${overflow}:${value}`;
    if (seenTicks.has(key)) return [];
    // Rounded labels must sit at the position of the value they display. This
    // matters for subnormal numbers, where several candidates round together.
    const tickY = yScaled(overflow ? position : value / scale);
    if (tickY < chartPlot.top - 0.01 || tickY > chartPlot.bottom + 0.01) return [];
    seenTicks.add(key);
    return [
      { value, overflow, y: Math.max(chartPlot.top, Math.min(chartPlot.bottom, tickY)), zero: value === 0 },
    ];
  });
  return {
    min,
    max,
    tickMin: finiteTick(lowerTick),
    tickMax: finiteTick(upperTick),
    tickMinOverflow: lowerTick === -Infinity,
    tickMaxOverflow: upperTick === Infinity,
    ticks,
    empty,
    x,
    y,
    yScaled,
    stacks,
    step,
    zero: y(0),
  };
}

/** Separate paths preserve gaps instead of suggesting values were observed. */
export function chartSegments(
  points: readonly ChartDatum[],
  seriesId: string,
  x: (index: number) => number,
  y: (value: number) => number,
) {
  const segments: { x: number; y: number }[][] = [];
  let segment: { x: number; y: number }[] = [];
  points.forEach((point, index) => {
    const value = chartValue(point.values[seriesId]);
    if (value === null) {
      if (segment.length) segments.push(segment);
      segment = [];
    } else {
      segment.push({ x: x(index), y: y(value) });
    }
  });
  if (segment.length) segments.push(segment);
  return segments;
}

export function chartRangeIndices(points: readonly ChartDatum[], range?: { start: string; end: string }) {
  const last = Math.max(0, points.length - 1);
  const start = range ? points.findIndex((point) => point.id === range.start) : 0;
  const end = range ? points.findIndex((point) => point.id === range.end) : last;
  const safeStart = start < 0 ? 0 : start;
  const safeEnd = end < 0 ? last : end;
  return { start: Math.min(safeStart, safeEnd), end: Math.max(safeStart, safeEnd) };
}
