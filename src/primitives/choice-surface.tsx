'use client';

import * as React from 'react';
import { fillet } from '../core/index.js';
import { useMotion } from '../motion/provider.js';
import { FilletPaint, JointPaint, jointBounds } from './joint-paint.js';
import { FocusContour } from './field-focus.js';
import { superellipsePath } from '../lib/geometry/superellipse.js';

export const gap = 14;
// The masks remove the inner half, leaving the shared one-pixel edge.
// The mask removes the inside half of a centered stroke.
const outlineStroke = 'calc(2 * var(--mp-stroke-width, 1px))';
const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

export function ramp(from: number, to: number, t: number) {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return u * u * (3 - 2 * u);
}

// Measure the paint box only on resize. All paths below use local CSS pixels.
function useSize<T extends SVGSVGElement | HTMLSpanElement = SVGSVGElement>(observePositioner = false) {
  const ref = React.useRef<T>(null);
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  useLayout(() => {
    const svg = ref.current;
    if (!svg) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const { width, height } = svg.getBoundingClientRect();
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    measure();
    // A positioner may resize in the same observer delivery. Defer the
    // resulting SVG path update until the browser has finished that batch.
    const observer = new ResizeObserver(() => {
      if (!frame) frame = requestAnimationFrame(measure);
    });
    const observed = (observePositioner ? svg.closest('.mp-select-positioner') : svg.parentElement) ?? svg;
    observer.observe(observed);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [observePositioner]);
  return { ref, ...size };
}

// The free end uses the global profile. The facing caps stay circular so
// the concave arc and the emerging sheet have known tangents.
function trigger(width: number, p: number, radius: number, size: number) {
  const scale = size / 48;
  const R = size / 2;
  const second = width - R;
  const first = Math.max(R, second - (52 - 12 * p) * scale);
  const r = Math.min(18 * scale, Math.max(10 * scale, radius * 0.8 * scale));
  const bridge = width >= 2 * R + 42 * scale ? fillet(first, R, R, second, R, R, r) : null;
  return { first, second, bridge };
}

/** The source's outer edge, with an opening updated by the attached sheet. */
export function ChoiceSourceOutline({
  width,
  height,
  children,
  className,
}: {
  width: number;
  height: number;
  children: React.ReactNode;
  className?: string;
}) {
  const id = `mp-choice-source-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const box = { x: -4, y: -4, width: width + 8, height: height + 8 };
  return (
    <g
      className={className}
      fill="none"
      stroke="var(--mp-floating-outline, var(--mp-line))"
      strokeWidth={outlineStroke}
    >
      <defs>
        <mask
          id={id}
          maskUnits="userSpaceOnUse"
          maskContentUnits="userSpaceOnUse"
          {...box}
          style={{ maskType: 'luminance' }}
        >
          <rect {...box} fill="white" stroke="none" />
          <rect data-mp-choice-cut="" x="0" y="0" width="0" height="0" fill="black" stroke="none" />
        </mask>
      </defs>
      <g mask={`url(#${id})`}>{children}</g>
    </g>
  );
}

// Run on the sheet itself. A child layout effect runs before the parent
// span's ref attaches and can miss the first collision-driven side change.
function useChoiceSourceCut({
  sourceRef,
  sheetRef,
  leftFromEnd,
  rightFromEnd,
}: {
  sourceRef?: React.RefObject<HTMLElement | null>;
  sheetRef: React.RefObject<HTMLSpanElement | null>;
  leftFromEnd: number;
  rightFromEnd: number;
}) {
  const current = React.useRef({ leftFromEnd, rightFromEnd });
  const update = React.useCallback(() => {
    const trigger = sourceRef?.current;
    const side = sheetRef.current
      ?.closest('.mp-select-positioner, .mp-fluid-search__positioner')
      ?.getAttribute('data-side');
    if (trigger && (side === 'top' || side === 'bottom') && trigger.dataset.mpSheetSide !== side)
      trigger.dataset.mpSheetSide = side;
    const scope = trigger?.closest('.mp-liquid-field__control') ?? trigger;
    const cut = scope?.querySelector<SVGRectElement>('[data-mp-choice-cut]');
    const svg = cut?.ownerSVGElement;
    if (!cut || !svg) return;
    const viewBox = svg.viewBox.baseVal;
    const width = viewBox.width || parseFloat(getComputedStyle(svg).width);
    const height = viewBox.height || parseFloat(getComputedStyle(svg).height);
    if (!(Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0)) {
      cut.setAttribute('width', '0');
      return;
    }
    const scale = svg.getBoundingClientRect().width / width || 1;
    const start = current.current.leftFromEnd / scale;
    const end = current.current.rightFromEnd / scale;
    const top = side === 'top';
    cut.setAttribute('x', String(width - Math.max(start, end)));
    cut.setAttribute('y', String(top ? -4 : height / 2));
    cut.setAttribute('width', String(Math.abs(start - end)));
    cut.setAttribute('height', String(height / 2 + 4));
  }, [sheetRef, sourceRef]);
  useLayout(() => {
    current.current = { leftFromEnd, rightFromEnd };
    update();
  }, [update, leftFromEnd, rightFromEnd]);
  useLayout(() => {
    const trigger = sourceRef?.current;
    const positioner = sheetRef.current?.closest('.mp-select-positioner, .mp-fluid-search__positioner');
    const observer =
      positioner && typeof MutationObserver !== 'undefined' ? new MutationObserver(update) : null;
    if (positioner) observer?.observe(positioner, { attributes: true, attributeFilter: ['data-side'] });
    return () => {
      observer?.disconnect();
      trigger?.removeAttribute('data-mp-sheet-side');
      const scope = trigger?.closest('.mp-liquid-field__control') ?? trigger;
      scope?.querySelector<SVGRectElement>('[data-mp-choice-cut]')?.setAttribute('width', '0');
    };
  }, [sheetRef, sourceRef, update]);
}

function useStackedSource(
  sourceRef: React.RefObject<HTMLElement | null> | undefined,
  sheetRef: React.RefObject<HTMLSpanElement | null>,
  stacked: boolean,
) {
  const [bounds, setBounds] = React.useState<{
    width: number;
    height: number;
    end: number;
    bottom: number;
  }>();
  useLayout(() => {
    if (!stacked) return;
    const trigger = sourceRef?.current;
    const source = trigger?.closest<HTMLElement>('.mp-liquid-field__control');
    const positioner = sheetRef.current?.closest<HTMLElement>(
      '.mp-select-positioner, .mp-fluid-search__positioner',
    );
    const view = trigger?.ownerDocument.defaultView;
    if (!trigger || !source || !positioner || !view) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const a = source.getBoundingClientRect();
      const b = positioner.getBoundingClientRect();
      const rtl = view.getComputedStyle(trigger).direction === 'rtl';
      const top = positioner.getAttribute('data-side') === 'top';
      const next = {
        width: a.width,
        height: a.height,
        end: rtl ? b.left - a.left : a.right - b.right,
        bottom: top ? b.bottom - a.top : a.bottom - b.top,
      };
      if (!(next.width > 0 && next.height > 0 && Object.values(next).every(Number.isFinite))) return;
      setBounds((previous) =>
        previous &&
        (Object.keys(next) as (keyof typeof next)[]).every(
          (key) => Math.abs(previous[key] - next[key]) < 0.01,
        )
          ? previous
          : next,
      );
    };
    const schedule = () => {
      if (!frame) frame = view.requestAnimationFrame(measure);
    };
    measure();
    const resize = typeof view.ResizeObserver === 'undefined' ? null : new view.ResizeObserver(schedule);
    resize?.observe(source);
    resize?.observe(trigger);
    const changes = typeof view.MutationObserver === 'undefined' ? null : new view.MutationObserver(schedule);
    changes?.observe(positioner, { attributes: true, attributeFilter: ['style', 'data-side'] });
    view.addEventListener('resize', schedule);
    return () => {
      resize?.disconnect();
      changes?.disconnect();
      view.removeEventListener('resize', schedule);
      view.cancelAnimationFrame(frame);
    };
  }, [sourceRef, sheetRef, stacked]);
  return stacked ? bounds : undefined;
}

export function FieldSurface({ progress, size = 48 }: { progress: number; size?: number }) {
  const R = size / 2;
  const { ref, width } = useSize();
  const { radius, fusionBlur, superellipse } = useMotion();
  const { first, second, bridge } = trigger(width, progress, radius, size);
  const body = bridge
    ? superellipsePath(first + R, 2 * R, superellipse, R, R, 0, 'both')
    : superellipsePath(width, 2 * R, superellipse, R);
  return (
    <svg ref={ref} aria-hidden="true" className="mp-select-field-surface">
      {progress > 0 && (
        <ChoiceSourceOutline width={width} height={size} className="mp-select-source-outline">
          {bridge && <path d={bridge.d} />}
          <path d={body} />
          {bridge && <circle cx={second} cy={R} r={R} />}
        </ChoiceSourceOutline>
      )}
      {bridge ? (
        <>
          <FilletPaint
            bridge={bridge}
            first={{ x: first, y: R }}
            second={{ x: second, y: R }}
            blur={fusionBlur}
          />
          <path d={body} />
          <circle cx={second} cy={R} r={R} />
        </>
      ) : (
        <path d={body} />
      )}
      <FocusContour width={width} height={size}>
        {bridge && <path d={bridge.d} />}
        <path d={body} />
        {bridge && <circle cx={second} cy={R} r={R} />}
      </FocusContour>
    </svg>
  );
}

/** A droplet leaves the trigger and returns along the same two tangencies. */
export function ChoiceSurface({
  progress,
  size = 48,
  sourceRef,
  sourceTailWidth = size,
  sourceStacked = false,
}: {
  progress: number;
  size?: number;
  sourceRef?: React.RefObject<HTMLElement | null>;
  sourceTailWidth?: number;
  sourceStacked?: boolean;
}) {
  const id = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const scale = size / 48;
  const R = size / 2;
  const offset = gap * scale;
  const { ref, width: w, height: h } = useSize<HTMLSpanElement>(true);
  const stackedSource = useStackedSource(sourceRef, ref, sourceStacked);
  const { fusionBlur, radius, superellipse } = useMotion();
  const p = Math.min(1, Math.max(0, progress));
  const cx = w - R;
  const cy = -offset - R;
  const spread = ramp(0.08, 0.67, p);
  const top = -offset + offset * ramp(0.1, 0.72, p);
  const height = Math.max(
    0,
    Math.min(h + 6 * scale, (h + offset) * Math.min(1.045, progress) - offset - top),
  );
  const empty = w <= 0 || h <= 0 || height <= 0 || (sourceStacked && !stackedSource);
  const corner = Math.min(R, height / 2, w / 2);
  const left = Math.max(0, (cx - corner) * (1 - spread));
  const right = Math.min(w, cx + corner + (R - corner) * spread);
  const tension = 4 * scale * Math.sin(Math.PI * p);
  const jointRadius = Math.min(19 * scale, Math.max(12 * scale, radius * scale)) + tension;
  const stackedRight = w + (stackedSource?.end ?? 0);
  const stackedBottom = stackedSource?.bottom ?? 0;
  const stackedRadius = Math.min(16, (stackedSource?.width ?? 0) / 2, (stackedSource?.height ?? 0) / 2);
  const outer = stackedSource
    ? fillet(
        stackedRight - stackedRadius,
        stackedBottom - stackedRadius,
        stackedRadius,
        cx,
        top + corner,
        corner,
        jointRadius,
      )
    : fillet(cx, cy, R, cx, top + corner, corner, jointRadius);
  const { first, bridge } = trigger(w, p, radius, size);

  // The inner return starts at the horizontal neck's visible minimum. The
  // trailing disk alone is already covered there and would create a cusp.
  const neckRoot = bridge ? { x: (first + cx) / 2, y: cy + bridge.neck / 2 } : { x: cx, y: cy + R };
  // A field with several end actions has a wide tail. Its lower edge is
  // flat at the sheet's inner contact instead of following the single-disk neck.
  const tailWidth = Number.isFinite(sourceTailWidth) ? Math.max(size, sourceTailWidth) : size;
  const tailLeftCenter = w - tailWidth + R;
  const tailDx = Math.min(0, neckRoot.x - tailLeftCenter);
  const tailY = cy + Math.sqrt(Math.max(0, R * R - tailDx * tailDx));
  const root = stackedSource
    ? { x: Math.min(neckRoot.x, stackedRight - stackedRadius), y: stackedBottom }
    : tailWidth > size
      ? { ...neckRoot, y: Math.max(neckRoot.y, tailY) }
      : neckRoot;
  const dx = Math.max(0, left + corner - root.x);
  const drop = top - root.y;
  const [a, b] = outer?.points ?? [];
  const connected = !empty && a && b && drop > 0;
  useChoiceSourceCut({
    sourceRef,
    sheetRef: ref,
    leftFromEnd: connected ? stackedRight - root.x : 0,
    rightFromEnd: connected ? stackedRight - a.x : 0,
  });
  if (empty)
    return <span ref={ref} className="mp-select-sheet" aria-hidden="true" data-extent={p.toFixed(3)} />;
  // The return circle touches the trigger at root and the upper left corner
  // of the sheet. As the sheet widens, dx = 0 gives an exact semicircle
  // tangent to its straight edge.
  const innerRadius = drop / 2 + dx ** 2 / (2 * (drop + 2 * corner));
  const ratio = innerRadius / (innerRadius + corner);
  const end = {
    x: root.x + dx * ratio,
    y: root.y + innerRadius + (drop + corner - innerRadius) * ratio,
  };
  const exponent = 2 + (superellipse - 2) * ramp(0, R, root.x - left - corner);
  const point = ({ x, y }: { x: number; y: number }) => `${x} ${y}`;
  const sheetPath = superellipsePath(right - left, height, exponent, corner, corner, 0, 'top');
  const sheetTransform = `translate(${left} ${top})`;
  const jointPath = connected
    ? `M${point(a)} A${jointRadius} ${jointRadius} 0 0 0 ${point(b)} L${point(end)} A${innerRadius} ${innerRadius} 0 0 0 ${point(root)} L${cx} ${cy} Z`
    : '';
  const sourcePath = bridge
    ? superellipsePath(first + R, size, superellipse, R, R, 0, 'both')
    : superellipsePath(w, size, superellipse, R);
  const sourceWidth = bridge ? first + R : w;
  const sourceInsetPath = superellipsePath(
    Math.max(0, sourceWidth - 2),
    Math.max(0, size - 2),
    superellipse,
    R,
    R,
    1,
    bridge ? 'both' : 'none',
  );
  const tailExponent = superellipse + (2 - superellipse) * p;
  const wideTailPath =
    tailWidth > size ? superellipsePath(tailWidth, size, tailExponent, R, R, 0, 'both') : '';
  const wideTailInset =
    tailWidth > size ? superellipsePath(tailWidth - 2, size - 2, tailExponent, R, R, 1, 'both') : '';
  const normalSource = (
    <g transform={`translate(0 ${cy - R})`}>
      <path d={sourcePath} />
      {bridge && <path d={bridge.d} />}
      {bridge && <circle cx={cx} cy={R} r={R} />}
      {wideTailPath && <path d={wideTailPath} transform={`translate(${w} 0) scale(-1 1)`} />}
    </g>
  );
  // Leave one pixel of overlap with the source fill: clipping both paints at
  // the exact same antialiased boundary otherwise exposes a hairline.
  const normalInsetSource = (
    <g transform={`translate(0 ${cy - R})`}>
      {bridge && <path d={bridge.d} fill="black" stroke="white" strokeWidth={outlineStroke} />}
      <path d={sourceInsetPath} transform="translate(1 1)" fill="black" stroke="none" />
      {bridge && <circle cx={cx} cy={R} r={Math.max(0, R - 1)} fill="black" stroke="none" />}
      {wideTailInset && (
        <path d={wideTailInset} transform={`translate(${w - 1} 1) scale(-1 1)`} fill="black" stroke="none" />
      )}
    </g>
  );
  const stackedExponent = superellipse + (2 - superellipse) * p;
  const stackedPath = stackedSource
    ? superellipsePath(stackedSource.width, stackedSource.height, stackedExponent, stackedRadius)
    : '';
  const stackedInsetPath = stackedSource
    ? superellipsePath(
        Math.max(0, stackedSource.width - 2),
        Math.max(0, stackedSource.height - 2),
        stackedExponent,
        stackedRadius,
        stackedRadius,
        1,
      )
    : '';
  const stackedTransform = stackedSource
    ? `translate(${stackedRight - stackedSource.width} ${stackedBottom - stackedSource.height})`
    : '';
  const source = stackedSource ? <path d={stackedPath} transform={stackedTransform} /> : normalSource;
  const insetSource = stackedSource ? (
    <path d={stackedInsetPath} transform={`${stackedTransform} translate(1 1)`} fill="black" stroke="none" />
  ) : (
    normalInsetSource
  );
  const box = { x: -4, y: cy - R - 4, width: w + 8, height: h - cy + R + 12 };
  const outline = `mp-choice-outline-${id}`;
  const outsideSource = `mp-choice-outside-source-${id}`;
  const maskStyle: React.CSSProperties = { maskType: 'luminance' };

  return (
    <span ref={ref} className="mp-select-sheet" aria-hidden="true" data-extent={p.toFixed(3)}>
      <svg className="mp-select-sheet-body">
        <path data-mp-sheet="" transform={sheetTransform} d={sheetPath} />
      </svg>
      {jointPath && a && b && (
        <svg>
          <defs>
            <mask
              id={outsideSource}
              maskUnits="userSpaceOnUse"
              maskContentUnits="userSpaceOnUse"
              {...box}
              style={maskStyle}
            >
              <rect {...box} fill="white" />
              {insetSource}
            </mask>
          </defs>
          <g mask={`url(#${outsideSource})`}>
            <JointPaint
              d={jointPath}
              bounds={jointBounds([a, b, end, root])}
              blur={fusionBlur * ramp(0, 0.12, p)}
              release={Math.sin(Math.PI * p)}
            />
          </g>
        </svg>
      )}
      <svg className="mp-select-sheet-outline">
        <defs>
          <mask
            id={outline}
            maskUnits="userSpaceOnUse"
            maskContentUnits="userSpaceOnUse"
            {...box}
            style={maskStyle}
          >
            <rect {...box} fill="black" />
            <g
              fill="white"
              stroke="white"
              strokeWidth={outlineStroke}
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <path d={sheetPath} transform={sheetTransform} />
              {jointPath && <path d={jointPath} />}
            </g>
            <g fill="black" stroke="none">
              <path d={sheetPath} transform={sheetTransform} />
              {jointPath && <path d={jointPath} />}
              {source}
            </g>
          </mask>
        </defs>
        <rect {...box} fill="var(--mp-floating-outline, var(--mp-line))" mask={`url(#${outline})`} />
      </svg>
    </span>
  );
}
