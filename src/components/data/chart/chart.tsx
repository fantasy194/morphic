'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type PointerEvent,
} from 'react';
import { useSpring } from '../../../motion/provider.js';
import { Icon } from '../../../primitives/icon.js';
import { Slider } from '../../ui/slider.js';
import { Tooltip } from '../../ui/tooltip.js';
import { cn } from '../../../lib/utils.js';
import { chartAxisTicks } from './chart-axis.js';
import {
  chartIndexAtPosition,
  chartLayout,
  chartPlot,
  chartRangeIndices,
  chartSegments,
  chartValue,
} from './chart-model.js';

/** One equally spaced observation. A null, undefined or non-finite value is a gap. */
export interface MorphicChartPoint {
  id: string;
  label: string;
  values: Readonly<Record<string, number | null | undefined>>;
}

/** Series share one scale and unit. IDs must be unique within a chart. */
export interface MorphicChartSeries {
  id: string;
  label: string;
  /** Any CSS color. The default uses the current Morphic palette. */
  color?: string;
}

/** Inclusive endpoints are point IDs in display order. */
export interface MorphicChartRange {
  start: string;
  end: string;
}

export interface MorphicChartMessages {
  empty: string;
  noValue: string;
  table: string;
  point: string;
  rangeStart: string;
  rangeEnd: string;
  selected: string;
  noSelection: string;
  selectPoint: string;
  selectHint: string;
  dragRangeHint: string;
  rangePreview: string;
}

const chartVariants = cva('mp-chart', {
  variants: {
    variant: { line: 'mp-chart--line', bar: 'mp-chart--bar', sparkline: 'mp-chart--sparkline' },
  },
  defaultVariants: { variant: 'line' },
});

export interface MorphicChartProps extends Omit<HTMLAttributes<HTMLElement>, 'onChange'> {
  label: string;
  points: readonly MorphicChartPoint[];
  series: readonly MorphicChartSeries[];
  /** Line, grouped zero-baseline bars, or a compact trend. */
  variant?: NonNullable<VariantProps<typeof chartVariants>['variant']>;
  /** Stack bar series separately above and below zero. Ignored for other variants. */
  stacked?: boolean;
  unit?: string;
  locale?: string | string[];
  /** The chart appends `unit` if set. Omit it to format a complete value with a pluralized unit. */
  formatValue?: (value: number) => string;
  messages?: Partial<MorphicChartMessages>;
  /** Show inclusive range controls. The selection is informational and does not filter the data. */
  selectableRange?: boolean;
  /** Allow horizontal dragging across multiple points to propose an inclusive range.
   * The range sliders remain available as the keyboard alternative. */
  dragRange?: boolean;
  range?: MorphicChartRange;
  defaultRange?: MorphicChartRange;
  onRangeChange?: (range: MorphicChartRange) => void;
  /** Enable point selection. A selection callback or selected ID also enables it. */
  selectable?: boolean;
  /** The accepted point ID. Pass null for a controlled empty selection. */
  selectedPointId?: string | null;
  defaultSelectedPointId?: string | null;
  /** Called for a deliberate click, tap or keyboard activation, including repeated activations. */
  onPointSelect?: (point: MorphicChartPoint, index: number) => void;
}

const defaultMessages: MorphicChartMessages = {
  empty: 'No data to display',
  noValue: 'No data',
  table: 'Data table',
  point: 'Point',
  rangeStart: 'Range start',
  rangeEnd: 'Range end',
  selected: 'Selected',
  noSelection: 'No point selected',
  selectPoint: 'Select point',
  selectHint:
    'Click or tap a point, use the arrow keys and press Enter or Space, or choose a row in the data table.',
  dragRangeHint: 'Drag across the chart to choose a range, or adjust its endpoints with the sliders.',
  rangePreview: 'Range preview',
};

const seriesColors = [
  'var(--mp-chart-series-1)',
  'var(--mp-chart-series-2)',
  'var(--mp-chart-series-3)',
  'var(--mp-chart-series-4)',
];
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Inspect equally spaced observations with a pointer, touch or arrow keys.
 * The table exposes every label and value, including missing observations.
 */
export function MorphicChart({
  label,
  points,
  series,
  variant = 'line',
  stacked = false,
  unit,
  locale = 'en-US',
  formatValue,
  messages,
  selectableRange = false,
  dragRange = false,
  range,
  defaultRange,
  onRangeChange,
  selectable = false,
  selectedPointId,
  defaultSelectedPointId,
  onPointSelect,
  className,
  style,
  ...props
}: MorphicChartProps) {
  const text = { ...defaultMessages, ...messages };
  const seriesColor = (item: MorphicChartSeries, index: number) =>
    item.color ?? (series.length === 1 ? 'var(--mp-accent)' : seriesColors[index % seriesColors.length]);
  const formatter = useMemo(() => new Intl.NumberFormat(locale, { maximumSignificantDigits: 21 }), [locale]);
  const valueText = (value: number | null | undefined) => {
    const number = chartValue(value);
    return number === null
      ? text.noValue
      : `${formatValue ? formatValue(number) : formatter.format(number)}${unit ? ` ${unit}` : ''}`;
  };
  const layout = useMemo(
    () => chartLayout(points, series, variant === 'bar', stacked),
    [points, series, variant, stacked],
  );
  const tickLabels = useMemo(() => {
    const prefix = (overflow: number) => (overflow > 0 ? '≥ ' : overflow < 0 ? '≤ ' : '');
    const suffix = unit ? ` ${unit}` : '';
    const full = layout.ticks.map(
      (tick) =>
        `${prefix(tick.overflow)}${formatValue ? formatValue(tick.value) : formatter.format(tick.value)}${suffix}`,
    );
    if (formatValue)
      return layout.ticks.map((tick, index) => ({ ...tick, label: full[index], full: full[index] }));
    const magnitudes = layout.ticks.map((tick) => Math.abs(tick.value)).filter((value) => value > 0);
    const max = Math.max(0, ...magnitudes);
    const min = Math.min(Infinity, ...magnitudes);
    const notation = max >= 1e15 || min < 0.001 ? 'scientific' : max >= 10000 ? 'compact' : undefined;
    if (!notation)
      return layout.ticks.map((tick, index) => ({ ...tick, label: full[index], full: full[index] }));
    let axisFormatter = new Intl.NumberFormat(locale, { notation, maximumSignificantDigits: 6 });
    let compact = layout.ticks.map(
      (tick) => `${prefix(tick.overflow)}${axisFormatter.format(tick.value)}${suffix}`,
    );
    if (new Set(compact).size !== compact.length) {
      axisFormatter = new Intl.NumberFormat(locale, { notation: 'scientific', maximumSignificantDigits: 17 });
      compact = layout.ticks.map(
        (tick) => `${prefix(tick.overflow)}${axisFormatter.format(tick.value)}${suffix}`,
      );
    }
    return layout.ticks.map((tick, index) => ({ ...tick, label: compact[index], full: full[index] }));
  }, [layout.ticks, locale, formatter, formatValue, unit]);
  const segments = useMemo(
    () => series.map((item) => chartSegments(points, item.id, layout.x, layout.y)),
    [points, series, layout],
  );
  const [activeId, setActiveId] = useState<string | undefined>(() => points[points.length - 1]?.id);
  const [direct, setDirect] = useState(false);
  const [localRange, setLocalRange] = useState(defaultRange);
  const [rangePreview, setRangePreview] = useState<MorphicChartRange | null>(null);
  const [localSelectedPointId, setLocalSelectedPointId] = useState<string | null>(
    defaultSelectedPointId ?? null,
  );
  const hintId = useId();
  const axisRef = useRef<HTMLDivElement>(null);
  const [axisMeasurement, setAxisMeasurement] = useState<{
    edge: number;
    indices: number[];
    maxWidths: number[];
  } | null>(null);
  const drag = useRef<{
    pointerId: number;
    previousId: string | undefined;
    startId: string;
    startX: number;
    startY: number;
    moved: boolean;
    selectingRange: boolean;
    scrolling: boolean;
    pointerType: string;
  } | null>(null);
  const lastActivation = useRef(-Infinity);
  const plotRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const gesture = drag.current;
    if (!gesture || (!layout.empty && points.some((point) => point.id === gesture.startId))) return;
    drag.current = null;
    setRangePreview(null);
    setActiveId(gesture.previousId);
    lastActivation.current = performance.now();
    const plot = plotRef.current;
    if (plot?.hasPointerCapture(gesture.pointerId)) plot.releasePointerCapture(gesture.pointerId);
  }, [layout.empty, points]);
  const activeIndex = Math.max(
    0,
    points.findIndex((point) => point.id === activeId),
  );
  const active = points[activeIndex];
  const selectionEnabled =
    selectable ||
    onPointSelect !== undefined ||
    selectedPointId !== undefined ||
    defaultSelectedPointId !== undefined;
  const canSelectPoint = selectionEnabled && (selectedPointId === undefined || onPointSelect !== undefined);
  const acceptedPointId = selectedPointId === undefined ? localSelectedPointId : selectedPointId;
  const selectedPointIndex = points.findIndex((point) => point.id === acceptedPointId);
  const acceptedPoint = points[selectedPointIndex];
  const targetX = active ? layout.x(activeIndex) : chartPlot.left;
  const indicatorX = useSpring(targetX, { immediate: direct || layout.empty });
  const selected = chartRangeIndices(points, range ?? localRange);
  const dragRangeEnabled = dragRange && points.length > 1;
  const showRange = (selectableRange || dragRangeEnabled) && points.length > 1;
  const previewStart = rangePreview ? points.findIndex((point) => point.id === rangePreview.start) : -1;
  const previewEnd = rangePreview ? points.findIndex((point) => point.id === rangePreview.end) : -1;
  const hasPreview = previewStart >= 0 && previewEnd >= 0 && previewStart !== previewEnd;
  const preview = hasPreview
    ? { start: Math.min(previewStart, previewEnd), end: Math.max(previewStart, previewEnd) }
    : null;
  const rangeHintId = `${hintId}-range`;
  const stackClipId = (index: number) => `mp-chart-stack-${hintId.replace(/[^a-zA-Z0-9_-]/g, '')}-${index}`;
  const describedBy =
    [canSelectPoint ? hintId : '', dragRangeEnabled && !layout.empty ? rangeHintId : '']
      .filter(Boolean)
      .join(' ') || undefined;
  const fallbackAxisIndices =
    points.length > 2
      ? [0, Math.floor((points.length - 1) / 2), points.length - 1]
      : points.length === 2
        ? [0, 1]
        : points.length === 1
          ? [0]
          : [];
  const axisIndices = (axisMeasurement?.indices ?? fallbackAxisIndices).filter(
    (index) => index < points.length,
  );
  useClientLayoutEffect(() => {
    const axis = axisRef.current;
    if (!axis || !points.length || variant === 'sparkline') return;
    const context = document.createElement('canvas').getContext('2d');
    let disposed = false;
    const update = () => {
      if (disposed) return;
      const computed = getComputedStyle(axis);
      if (context)
        context.font = `${computed.fontStyle} ${computed.fontWeight} ${computed.fontSize} ${computed.fontFamily}`;
      const fontSize = Number.parseFloat(computed.fontSize) || 11;
      const spacing = Number.parseFloat(computed.letterSpacing) || 0;
      const widths = points.map((point) => {
        const label = point.label.replace(/\s+/g, ' ');
        return (
          (context?.measureText(label).width ?? Array.from(label).length * fontSize * 0.75) +
          Math.max(0, Array.from(label).length - 1) * spacing
        );
      });
      const edge = Math.min(36, Math.max(14, Math.ceil(Math.max(widths[0], widths[widths.length - 1]) / 2)));
      const currentEdge = Number.parseFloat(computed.getPropertyValue('--mp-chart-edge')) || 14;
      const plotWidth = Math.max(0, axis.getBoundingClientRect().width + 2 * (currentEdge - edge));
      if (!plotWidth) return;
      const result = chartAxisTicks(
        points.map((_, index) => layout.x(index) / 1000),
        widths,
        plotWidth,
        edge,
      );
      setAxisMeasurement((previous) => {
        if (
          previous &&
          previous.edge === edge &&
          previous.indices.length === result.indices.length &&
          previous.indices.every(
            (index, i) =>
              index === result.indices[i] &&
              Math.abs(previous.maxWidths[index] - result.maxWidths[index]) < 0.5,
          )
        )
          return previous;
        return { edge, ...result };
      });
    };
    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(axis);
    if (!observer) window.addEventListener('resize', update);
    document.fonts?.addEventListener('loadingdone', update);
    void document.fonts?.ready.then(update);
    return () => {
      disposed = true;
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', update);
      document.fonts?.removeEventListener('loadingdone', update);
    };
  }, [points, variant, layout]);
  const valuesDescription = active
    ? `${active.label}, ${series.map((item) => `${item.label}: ${valueText(active.values[item.id])}`).join(', ')}${selectedPointIndex === activeIndex ? `, ${text.selected}` : ''}`
    : text.empty;

  const indexFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !points.length) return -1;
    return chartIndexAtPosition((event.clientX - rect.left) / rect.width, points.length);
  };
  const setIndexFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const index = indexFromPointer(event);
    if (index >= 0) setActiveId(points[index].id);
  };
  const selectPoint = (index: number) => {
    const point = points[index];
    if (!canSelectPoint || !point) return;
    if (selectedPointId === undefined) setLocalSelectedPointId(point.id);
    onPointSelect?.(point, index);
  };
  const changeRange = (start: number, end: number) => {
    const next = { start: points[Math.min(start, end)].id, end: points[Math.max(start, end)].id };
    if (range === undefined) setLocalRange(next);
    onRangeChange?.(next);
  };

  return (
    <section
      data-slot="chart"
      {...props}
      aria-label={label}
      style={{ ...style, '--mp-chart-edge': `${axisMeasurement?.edge ?? 14}px` } as CSSProperties}
      className={cn(
        chartVariants({ variant }),
        'mp:min-w-0 mp:w-full mp:text-foreground mp:[font:inherit]',
        className,
      )}
    >
      {series.length > 1 && (
        <ul
          data-slot="chart-legend"
          className="mp-chart-legend mp:flex mp:flex-wrap mp:gap-x-[18px] mp:gap-y-[6px] mp:p-0 mp:mt-0 mp:mb-[12px] mp:mx-0 mp:list-none mp:text-muted-foreground mp:text-[12px]"
          aria-label={label}
        >
          {series.map((item, index) => (
            <li
              key={item.id}
              data-slot="chart-legend-item"
              className="mp:inline-flex mp:items-center mp:gap-[6px]"
              style={
                {
                  '--mp-chart-series': seriesColor(item, index),
                } as CSSProperties
              }
            >
              <span
                data-slot="chart-legend-mark"
                className={`mp-chart-legend-mark mp-chart-pattern-${index % 4}`}
                aria-hidden="true"
              />
              {item.label}
            </li>
          ))}
        </ul>
      )}
      {layout.empty ? (
        <div
          data-slot="chart-empty"
          className="mp-chart-empty mp:grid mp:place-items-center mp:min-h-[var(--mp-chart-height)] mp:p-[12px] mp:text-muted-foreground mp:bg-secondary mp:[border:1px_solid_var(--mp-line)] mp:rounded-[10px] mp:text-[13px] mp:text-center"
        >
          {text.empty}
        </div>
      ) : (
        <>
          <div
            data-slot="chart-readout"
            className="mp-chart-readout mp:flex mp:flex-wrap mp:items-baseline mp:gap-x-[12px] mp:gap-y-[4px] mp:min-h-[2.3em] mp:text-muted-foreground mp:text-[12px] mp:leading-[1.45]"
            aria-hidden="true"
          >
            <strong className="mp:text-foreground mp:text-[13px]">{active?.label}</strong>
            <span>
              {series
                .map(
                  (item) =>
                    `${series.length > 1 ? `${item.label}: ` : ''}${valueText(active?.values[item.id])}`,
                )
                .join(' · ')}
            </span>
          </div>
          <div data-slot="chart-area" className="mp-chart-area mp:grid mp:gap-x-[12px] mp:min-w-0">
            {variant !== 'sparkline' && (
              <div
                data-slot="chart-scale"
                className="mp-chart-scale mp:grid mp:[place-items:start_end] mp:w-max mp:max-w-[6rem] mp:min-w-[2.5rem] mp:h-[var(--mp-chart-height)] mp:text-muted-foreground mp:text-[11px] mp:text-end mp:font-number mp:tabular-nums"
                aria-hidden="true"
              >
                {[...tickLabels].reverse().map((tick) => (
                  <Tooltip
                    key={`${tick.overflow}:${tick.value}`}
                    content={tick.full}
                    overflowOnly={tick.full === tick.label}
                    side="right"
                  >
                    <span
                      data-slot="chart-scale-tick"
                      className="mp-chart-scale-tick mp:relative mp:min-w-0 mp:max-w-full mp:overflow-hidden mp:text-ellipsis mp:whitespace-nowrap"
                      data-chart-tick={`${tick.overflow}:${tick.value}`}
                      style={{ top: `${tick.y / 1.8}%` }}
                    >
                      {tick.label}
                    </span>
                  </Tooltip>
                ))}
              </div>
            )}
            <div
              ref={plotRef}
              data-slot="chart-plot"
              className="mp-chart-plot mp:relative mp:min-w-0 mp:h-[var(--mp-chart-height)] mp:[touch-action:pan-y] mp:[outline:none]"
              role={points.length > 1 ? 'slider' : canSelectPoint ? 'button' : undefined}
              tabIndex={points.length > 1 || canSelectPoint ? 0 : undefined}
              aria-label={
                points.length > 1 ? label : canSelectPoint ? `${label}: ${valuesDescription}` : undefined
              }
              aria-valuemin={points.length > 1 ? 1 : undefined}
              aria-valuemax={points.length > 1 ? points.length : undefined}
              aria-valuenow={points.length > 1 ? activeIndex + 1 : undefined}
              aria-valuetext={points.length > 1 ? valuesDescription : undefined}
              aria-current={
                points.length === 1 && canSelectPoint && selectedPointIndex === 0 ? 'true' : undefined
              }
              aria-describedby={describedBy}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && drag.current) {
                  event.preventDefault();
                  const gesture = drag.current;
                  drag.current = null;
                  lastActivation.current = event.timeStamp;
                  setActiveId(gesture.previousId);
                  setRangePreview(null);
                  if (event.currentTarget.hasPointerCapture(gesture.pointerId))
                    event.currentTarget.releasePointerCapture(gesture.pointerId);
                  return;
                }
                if (canSelectPoint && (event.key === 'Enter' || event.key === ' ')) {
                  event.preventDefault();
                  lastActivation.current = event.timeStamp;
                  selectPoint(activeIndex);
                  return;
                }
                const next =
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? points.length - 1
                      : event.key === 'ArrowLeft' || event.key === 'ArrowDown'
                        ? Math.max(0, activeIndex - 1)
                        : event.key === 'ArrowRight' || event.key === 'ArrowUp'
                          ? Math.min(points.length - 1, activeIndex + 1)
                          : null;
                if (next === null) return;
                event.preventDefault();
                setDirect(false);
                setActiveId(points[next].id);
              }}
              onPointerDown={(event) => {
                if (event.button !== 0 || points.length === 0 || (points.length === 1 && !canSelectPoint))
                  return;
                if (drag.current) return;
                const startIndex = indexFromPointer(event);
                if (startIndex < 0) return;
                drag.current = {
                  pointerId: event.pointerId,
                  previousId: active?.id,
                  startId: points[startIndex].id,
                  startX: event.clientX,
                  startY: event.clientY,
                  moved: false,
                  selectingRange: false,
                  scrolling: false,
                  pointerType: event.pointerType,
                };
                setRangePreview(null);
                setDirect(true);
                event.currentTarget.focus({ preventScroll: true });
                try {
                  event.currentTarget.setPointerCapture(event.pointerId);
                } catch {
                  /* Synthetic pointers need not be capturable. */
                }
                setIndexFromPointer(event);
              }}
              onPointerMove={(event) => {
                const gesture = drag.current;
                if (gesture && gesture.pointerId !== event.pointerId) return;
                if (gesture) {
                  const dx = Math.abs(event.clientX - gesture.startX);
                  const dy = Math.abs(event.clientY - gesture.startY);
                  if (Math.hypot(dx, dy) > 6) gesture.moved = true;
                  if (
                    dragRangeEnabled &&
                    gesture.pointerType === 'touch' &&
                    !gesture.selectingRange &&
                    dy > 6 &&
                    dy > dx
                  ) {
                    gesture.scrolling = true;
                    setRangePreview(null);
                    setActiveId(gesture.previousId);
                  }
                  if (gesture.scrolling) return;
                  if (dragRangeEnabled) {
                    const start = points.findIndex((point) => point.id === gesture.startId);
                    const end = indexFromPointer(event);
                    if (start < 0 || end < 0) {
                      gesture.scrolling = true;
                      setRangePreview(null);
                      setActiveId(gesture.previousId);
                      return;
                    }
                    if (dx > 6 && dx > dy && start !== end) gesture.selectingRange = true;
                    if (gesture.selectingRange) {
                      const next = start === end ? null : { start: points[start].id, end: points[end].id };
                      setRangePreview((previous) =>
                        previous?.start === next?.start && previous?.end === next?.end ? previous : next,
                      );
                    }
                  }
                }
                if (
                  points.length < 2 ||
                  (event.pointerType !== 'mouse' && drag.current?.pointerId !== event.pointerId)
                )
                  return;
                setDirect(true);
                setIndexFromPointer(event);
              }}
              onPointerUp={(event) => {
                const gesture = drag.current;
                if (gesture?.pointerId !== event.pointerId) return;
                const rect = event.currentTarget.getBoundingClientRect();
                const inside =
                  event.clientX >= rect.left &&
                  event.clientX <= rect.right &&
                  event.clientY >= rect.top &&
                  event.clientY <= rect.bottom;
                const index = indexFromPointer(event);
                lastActivation.current = event.timeStamp;
                const dx = Math.abs(event.clientX - gesture.startX);
                const dy = Math.abs(event.clientY - gesture.startY);
                const moved = gesture.moved || Math.hypot(dx, dy) > 6;
                const start = points.findIndex((point) => point.id === gesture.startId);
                const scrolling =
                  gesture.scrolling ||
                  (dragRangeEnabled &&
                    gesture.pointerType === 'touch' &&
                    !gesture.selectingRange &&
                    dy > 6 &&
                    dy > dx);
                const selectRange =
                  dragRangeEnabled &&
                  !scrolling &&
                  start >= 0 &&
                  index >= 0 &&
                  start !== index &&
                  (gesture.selectingRange || (dx > 6 && dx > dy));
                if (selectRange) {
                  setActiveId(points[index].id);
                  changeRange(start, index);
                } else if (!scrolling && inside && !moved && points[index]?.id === gesture.startId)
                  selectPoint(index);
                else if (scrolling) setActiveId(gesture.previousId);
                setRangePreview(null);
                drag.current = null;
                if (event.currentTarget.hasPointerCapture(event.pointerId))
                  event.currentTarget.releasePointerCapture(event.pointerId);
              }}
              onPointerCancel={(event) => {
                if (drag.current?.pointerId !== event.pointerId) return;
                lastActivation.current = event.timeStamp;
                setActiveId(drag.current.previousId);
                setRangePreview(null);
                drag.current = null;
                if (event.currentTarget.hasPointerCapture(event.pointerId))
                  event.currentTarget.releasePointerCapture(event.pointerId);
              }}
              onLostPointerCapture={(event) => {
                if (drag.current?.pointerId !== event.pointerId) return;
                lastActivation.current = event.timeStamp;
                setActiveId(drag.current.previousId);
                setRangePreview(null);
                drag.current = null;
              }}
              onClick={(event) => {
                // Assistive technologies may activate a custom slider without pointer events.
                if (!drag.current && event.detail === 0 && event.timeStamp - lastActivation.current > 500) {
                  lastActivation.current = event.timeStamp;
                  selectPoint(activeIndex);
                }
              }}
            >
              {selectionEnabled && selectedPointIndex >= 0 && (
                <>
                  <span
                    className="mp-chart-selected"
                    aria-hidden="true"
                    style={{
                      left: `${(layout.x(selectedPointIndex) - layout.step / 2) / 10}%`,
                      width: `${layout.step / 10}%`,
                    }}
                  />
                  <span
                    className="mp-chart-selected-mark"
                    aria-hidden="true"
                    style={{
                      left: `${layout.x(selectedPointIndex) / 10}%`,
                      width: `min(18px, ${layout.step * 0.045}%)`,
                    }}
                  />
                </>
              )}
              <svg
                data-slot="chart-graphic"
                className="mp:block mp:relative mp:z-[1] mp:w-full mp:h-full mp:overflow-visible"
                viewBox="0 0 1000 180"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                {variant === 'bar' && stacked && layout.stacks && (
                  <defs>
                    {layout.stacks.map((stack, index) => {
                      let lower = 0;
                      let upper = 0;
                      for (const segment of stack) {
                        if (!segment) continue;
                        lower = Math.min(lower, segment.from, segment.to);
                        upper = Math.max(upper, segment.from, segment.to);
                      }
                      const top = layout.yScaled(upper);
                      const bottom = layout.yScaled(lower);
                      const barWidth = Math.min(60, layout.step * 0.72);
                      return (
                        <clipPath key={points[index].id} id={stackClipId(index)}>
                          <rect
                            x={layout.x(index) - barWidth / 2}
                            y={top}
                            width={barWidth}
                            height={Math.max(0, bottom - top)}
                            rx={Math.min(8, barWidth / 2, Math.max(0, bottom - top) / 2)}
                          />
                        </clipPath>
                      );
                    })}
                  </defs>
                )}
                {showRange && (
                  <rect
                    className="mp-chart-selection"
                    x={layout.x(selected.start) - layout.step / 2}
                    y={chartPlot.top}
                    width={(selected.end - selected.start + 1) * layout.step}
                    height={chartPlot.bottom - chartPlot.top}
                  />
                )}
                {preview && (
                  <rect
                    className="mp-chart-range-preview"
                    x={layout.x(preview.start) - layout.step / 2}
                    y={chartPlot.top}
                    width={(preview.end - preview.start + 1) * layout.step}
                    height={chartPlot.bottom - chartPlot.top}
                    rx="16"
                  />
                )}
                {layout.ticks.map((tick) => (
                  <line
                    key={`${tick.overflow}:${tick.value}`}
                    className={tick.zero ? 'mp-chart-zero' : 'mp-chart-grid'}
                    data-chart-tick={`${tick.overflow}:${tick.value}`}
                    x1={chartPlot.left}
                    x2={chartPlot.right}
                    y1={tick.y}
                    y2={tick.y}
                  />
                ))}
                {series.map((item, seriesIndex) => {
                  const color = seriesColor(item, seriesIndex);
                  if (variant === 'bar') {
                    const barWidth = Math.min(
                      60,
                      (layout.step * 0.72) / (stacked ? 1 : Math.max(1, series.length)),
                    );
                    return (
                      <g key={item.id} className="mp-chart-bars" style={{ color }}>
                        {points.map((point, index) => {
                          const value = chartValue(point.values[item.id]);
                          if (value === null) return null;
                          const segment = layout.stacks?.[index]?.[seriesIndex];
                          const fromY = segment ? layout.yScaled(segment.from) : layout.zero;
                          const toY = segment ? layout.yScaled(segment.to) : layout.y(value);
                          const x = stacked
                            ? layout.x(index) - barWidth / 2
                            : layout.x(index) -
                              (barWidth * series.length) / 2 +
                              (seriesIndex + 0.05) * barWidth;
                          const visibleWidth = barWidth * (stacked ? 1 : 0.9);
                          return value === 0 ? (
                            <line
                              key={point.id}
                              x1={x}
                              x2={x + visibleWidth}
                              y1={fromY}
                              y2={fromY}
                              stroke="currentColor"
                              strokeWidth="2"
                              vectorEffect="non-scaling-stroke"
                            />
                          ) : (
                            <rect
                              key={point.id}
                              className={stacked ? 'mp-chart-bar-segment' : undefined}
                              x={x}
                              y={Math.min(toY, fromY)}
                              width={visibleWidth}
                              height={Math.abs(fromY - toY)}
                              rx={
                                stacked ? undefined : Math.min(8, visibleWidth / 2, Math.abs(fromY - toY) / 2)
                              }
                              clipPath={stacked ? `url(#${stackClipId(index)})` : undefined}
                            />
                          );
                        })}
                      </g>
                    );
                  }
                  return (
                    <g
                      key={item.id}
                      className={`mp-chart-line mp-chart-pattern-${seriesIndex % 4}`}
                      style={{ color }}
                    >
                      {segments[seriesIndex].map((segment, index) =>
                        segment.length === 1 ? null : (
                          <polyline
                            key={index}
                            points={segment.map((point) => `${point.x},${point.y}`).join(' ')}
                          />
                        ),
                      )}
                    </g>
                  );
                })}
                <line
                  className="mp-chart-indicator"
                  x1={indicatorX}
                  x2={indicatorX}
                  y1={chartPlot.top}
                  y2={chartPlot.bottom}
                />
              </svg>
              {variant !== 'bar' &&
                series.flatMap((item, index) =>
                  segments[index].map((segment, segmentIndex) =>
                    segment.length === 1 ? (
                      <span
                        aria-hidden="true"
                        className="mp-chart-dot"
                        key={`${item.id}-${segmentIndex}`}
                        style={{
                          left: `${segment[0].x / 10}%`,
                          top: `${segment[0].y / 1.8}%`,
                          color: seriesColor(item, index),
                        }}
                      />
                    ) : null,
                  ),
                )}
              {series.map((item, index) => {
                const value = chartValue(active?.values[item.id]);
                const segment = layout.stacks?.[activeIndex]?.[index];
                const markerY = segment
                  ? layout.yScaled((segment.from + segment.to) / 2)
                  : value === null
                    ? 0
                    : layout.y(value);
                const barWidth = Math.min(60, (layout.step * 0.72) / Math.max(1, series.length));
                const markerX =
                  variant === 'bar' && !stacked
                    ? targetX - (barWidth * series.length) / 2 + (index + 0.5) * barWidth
                    : targetX;
                return value === null ? null : (
                  <span
                    aria-hidden="true"
                    key={item.id}
                    className="mp-chart-point"
                    style={{
                      left: `${markerX / 10}%`,
                      top: `${markerY / 1.8}%`,
                      color: seriesColor(item, index),
                    }}
                  />
                );
              })}
            </div>
            {variant !== 'sparkline' && (
              <div
                ref={axisRef}
                data-slot="chart-axis"
                className="mp-chart-axis mp:relative mp:h-[1.4em] mp:text-muted-foreground mp:text-[11px] mp:leading-[1.4]"
                aria-hidden="true"
              >
                {axisIndices.map((index) => {
                  const position = layout.x(index) / 10;
                  const edge = 2 * Math.min(position, 100 - position);
                  const placement = {
                    left: `${position}%`,
                    transform: 'translateX(-50%)',
                    maxWidth:
                      axisMeasurement?.maxWidths[index] !== undefined
                        ? `${axisMeasurement.maxWidths[index]}px`
                        : `min(100%, calc(${edge}% + var(--mp-chart-edge) + var(--mp-chart-edge)))`,
                  };
                  return (
                    <Tooltip key={points[index].id} content={points[index].label} overflowOnly>
                      <span
                        data-slot="chart-axis-tick"
                        className="mp:absolute mp:max-w-[30%] mp:overflow-hidden mp:text-ellipsis mp:whitespace-nowrap"
                        data-chart-index={index}
                        style={placement}
                      >
                        {points[index].label}
                      </span>
                    </Tooltip>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
      {showRange && (
        <div data-slot="chart-range" className="mp-chart-range mp:grid mp:gap-[14px] mp:mt-[16px]">
          {dragRangeEnabled && !layout.empty && (
            <p
              id={rangeHintId}
              data-slot="chart-range-hint"
              className="mp-chart-range-hint mp:m-0 mp:text-muted-foreground mp:text-[12px] mp:leading-[1.4]"
            >
              {text.dragRangeHint}
            </p>
          )}
          <Slider
            label={text.rangeStart}
            min={0}
            max={selected.end}
            value={selected.start}
            formatValue={(index) => points[index].label}
            aria-valuetext={points[selected.start].label}
            onValueChange={(start) => changeRange(start, selected.end)}
          />
          <Slider
            label={text.rangeEnd}
            min={selected.start}
            max={points.length - 1}
            value={selected.end}
            formatValue={(index) => points[index].label}
            aria-valuetext={points[selected.end].label}
            onValueChange={(end) => changeRange(selected.start, end)}
          />
          {preview && (
            <p
              data-slot="chart-range-preview"
              className="mp-chart-range-preview-label mp:m-0 mp:text-[12px] mp:leading-[1.4] mp:text-foreground mp:font-[600]"
              aria-hidden="true"
            >
              {text.rangePreview}: {points[preview.start].label} – {points[preview.end].label}
            </p>
          )}
        </div>
      )}
      {selectionEnabled && points.length > 0 && (
        <div
          data-slot="chart-selection-info"
          className="mp-chart-selection-info mp:grid mp:gap-[3px] mp:mt-[14px] mp:text-muted-foreground mp:text-[12px] mp:leading-[1.4]"
        >
          {canSelectPoint && <p id={hintId}>{text.selectHint}</p>}
          <p role="status" aria-atomic="true">
            {acceptedPoint ? `${text.selected}: ${acceptedPoint.label}` : text.noSelection}
          </p>
        </div>
      )}
      <details
        data-slot="chart-table"
        className="mp-chart-table mp:mt-[14px] mp:text-muted-foreground mp:text-[12px]"
      >
        <summary>
          <Icon name="chevron-right" size={16} />
          {text.table}
        </summary>
        <div data-slot="chart-table-scroll" className="mp-chart-table-scroll mp:overflow-x-auto mp:mt-[10px]">
          <table>
            <caption>{label}</caption>
            <thead>
              <tr>
                <th scope="col">{text.point}</th>
                {series.map((item) => (
                  <th scope="col" key={item.id}>
                    {item.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {points.map((point, index) => (
                <tr key={point.id}>
                  <th scope="row">
                    {canSelectPoint ? (
                      <button
                        type="button"
                        className="mp-chart-table-point"
                        aria-label={`${text.selectPoint}: ${point.label}`}
                        aria-current={index === selectedPointIndex ? 'true' : undefined}
                        onClick={() => selectPoint(index)}
                      >
                        {point.label}
                      </button>
                    ) : (
                      point.label
                    )}
                  </th>
                  {series.map((item) => (
                    <td key={item.id}>{valueText(point.values[item.id])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
