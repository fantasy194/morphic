'use client';

import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { fillet } from '../core/index.js';
import { FilletPaint } from './joint-paint.js';
import { useMotion, useSpring } from '../motion/provider.js';

/** Bounds in the local coordinate space of a wrapping group. */
export interface AdjacentRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface AdjacentLayout {
  width: number;
  height: number;
  rects: AdjacentRect[];
}

const emptyLayout: AdjacentLayout = { width: 0, height: 0, rects: [] };
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function sameLayout(a: AdjacentLayout, b: AdjacentLayout): boolean {
  return (
    a.width === b.width &&
    a.height === b.height &&
    a.rects.length === b.rects.length &&
    a.rects.every((rect, index) => {
      const next = b.rects[index];
      return (
        rect.x === next.x && rect.y === next.y && rect.width === next.width && rect.height === next.height
      );
    })
  );
}

interface LayoutOptions {
  selector: string;
  revision: unknown;
  spacing?: number;
  animatedParent?: boolean;
}

/** Measure material positions without putting the text or hit targets in an SVG filter. */
export function useAdjacentLayout(
  ref: RefObject<HTMLDivElement | null>,
  { selector, revision, spacing, animatedParent = false }: LayoutOptions,
): AdjacentLayout {
  const [layout, setLayout] = useState(emptyLayout);

  useClientLayoutEffect(() => {
    const group = ref.current;
    if (!group) return;
    const view = group.ownerDocument.defaultView;
    const items = Array.from(group.querySelectorAll<HTMLElement>(selector));
    let frame = 0;
    let disposed = false;

    const measure = () => {
      frame = 0;
      if (disposed) return;
      const bounds = group.getBoundingClientRect();
      const rects = items.map((item) => {
        const rect = item.getBoundingClientRect();
        return {
          x: rect.left - bounds.left,
          y: rect.top - bounds.top,
          width: rect.width,
          height: rect.height,
        };
      });
      const next = { width: bounds.width, height: bounds.height, rects };
      setLayout((current) => (sameLayout(current, next) ? current : next));
    };
    const schedule = () => {
      if (!disposed && !frame && view) frame = view.requestAnimationFrame(measure);
    };
    measure();

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(group);
    items.forEach((item) => observer?.observe(item));
    // Ancestor direction and layout classes may move items without resizing them.
    const mutations = typeof MutationObserver === 'undefined' ? null : new MutationObserver(schedule);
    for (let node: Element | null = group; node; node = node.parentElement) {
      // A token viewport animates its own height. Its style changes every frame,
      // while the wrapped row remains at its natural size. Still observe a
      // direction or class change on that viewport.
      const attributeFilter =
        animatedParent && node === group.parentElement ? ['dir', 'class'] : ['dir', 'class', 'style'];
      mutations?.observe(node, { attributes: true, attributeFilter });
    }
    view?.addEventListener('resize', schedule);
    group.ownerDocument.fonts?.ready.then(schedule).catch(() => {});
    return () => {
      disposed = true;
      observer?.disconnect();
      mutations?.disconnect();
      view?.removeEventListener('resize', schedule);
      if (frame && view) view.cancelAnimationFrame(frame);
    };
  }, [ref, selector, revision, spacing, animatedParent]);

  return layout;
}

/** Adjacent controls can touch only if their centers lie on the same row. */
export function shareRow(a: AdjacentRect, b: AdjacentRect): boolean {
  return Math.abs(a.y + a.height / 2 - b.y - b.height / 2) < 1;
}

interface AdjacentBridgeProps {
  a: AdjacentRect;
  b: AdjacentRect;
  active: boolean;
  /** A newly created tag grows its bridge, while an existing selection starts connected. */
  enterFromZero?: boolean;
  fill: string;
  attributes: { [name: `data-${string}`]: string | undefined };
}

/** Draw the same tangent connection while callers own its meaning and timing. */
export function AdjacentBridge({ a, b, active, enterFromZero, fill, attributes }: AdjacentBridgeProps) {
  const { radius, fusionBlur } = useMotion();
  const progress = Math.max(
    0,
    Math.min(1, useSpring(active ? 1 : 0, { from: enterFromZero ? 0 : undefined })),
  );
  // Sort by physical position so the same drawing works in LTR and RTL.
  const left = a.x <= b.x ? a : b;
  const right = a.x <= b.x ? b : a;
  const leftRadius = left.height / 2;
  const rightRadius = right.height / 2;
  const x1 = left.x + left.width - leftRadius;
  const x2 = right.x + rightRadius;
  const y1 = left.y + leftRadius;
  const y2 = right.y + rightRadius;
  const bridge = fillet(x1, y1, leftRadius, x2, y2, rightRadius, radius * progress);
  if (!bridge) return null;

  return (
    <FilletPaint
      {...attributes}
      bridge={bridge}
      first={{ x: x1, y: y1 }}
      second={{ x: x2, y: y2 }}
      fill={fill}
      blur={fusionBlur}
      release={1 - progress}
    />
  );
}
