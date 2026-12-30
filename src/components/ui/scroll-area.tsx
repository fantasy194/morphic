'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import { useMotion } from '../../motion/provider.js';
import { cn } from '../../lib/utils.js';
import { MaterialOutline } from '../../primitives/material-outline.js';
import { cornerStyle } from '../../lib/geometry/corners.js';

const useLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect;
type Edges = { top: boolean; bottom: boolean; start: boolean; end: boolean };
const noEdges: Edges = { top: false, bottom: false, start: false, end: false };
type Orientation = 'vertical' | 'horizontal' | 'both';

export interface ScrollEdgesProps {
  /** A native scroll viewport inside the same positioned frame as these edges. */
  viewport: HTMLElement | null;
  /** Actual sticky elements inside the viewport, when its own content supplies them. */
  stickyHeader?: HTMLElement | null;
  stickyFooter?: HTMLElement | null;
  orientation?: Orientation;
  className?: string;
}

// A native viewport is often transparent over a card, a sidebar or the page.
// Resolve its backing color only when the surface changes, never per scroll.
function backingColor(view: HTMLElement) {
  const tints: string[] = [];
  let base = 'var(--mp-panel)';
  for (let node: HTMLElement | null = view; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor;
    if (!color || color === 'transparent' || /\/\s*0%?\)$/.test(color)) continue;
    const layer = /^rgba\((.+),\s*([\d.]+)\)$/.exec(color);
    if (layer) {
      if (!Number(layer[2])) continue;
      // Reusing a translucent tint directly would paint it twice at the seam
      // and let passing text show through the sticky slots.
      if (CSS.supports('color', 'color-mix(in srgb, black, white)')) {
        tints.push(`rgb(${layer[1]}) ${Number(layer[2]) * 100}%`);
        continue;
      }
    }
    base = color;
    break;
  }
  return tints.reduceRight((under, tint) => `color-mix(in srgb, ${tint}, ${under})`, base);
}

/** Decorative cues for an existing native viewport. Place beside it in a positioned frame. */
export function ScrollEdges(props: ScrollEdgesProps) {
  return <ScrollEdgeOverlay {...props} />;
}

function ScrollEdgeOverlay({
  viewport,
  stickyHeader,
  stickyFooter,
  orientation = 'vertical',
  className,
  owner,
}: ScrollEdgesProps & { owner?: RefObject<HTMLDivElement | null> }) {
  const overlay = useRef<HTMLDivElement>(null);
  const motion = useMotion();
  const [edges, setEdges] = useState<Edges>(noEdges);

  useLayout(() => {
    const paint = overlay.current;
    if (!paint || !viewport) {
      setEdges(noEdges);
      return;
    }
    const view = viewport;
    const frame = paint.offsetParent instanceof HTMLElement ? paint.offsetParent : paint.parentElement;
    if (!frame || !frame.contains(view)) {
      setEdges(noEdges);
      return;
    }
    let scheduled = 0;
    let surfaceChanged = true;
    // Share the resolved tone with our sticky slots. For external viewports
    // only write to the overlay, leaving the host's DOM untouched.
    const surface = owner?.current ?? paint;
    const stickyInset = (
      node: HTMLElement | null | undefined,
      side: 'top' | 'bottom',
      viewTop: number,
      viewBottom: number,
      viewScale: number,
    ) => {
      if (!node || !view.contains(node)) return 0;
      const css = getComputedStyle(node);
      const raw = side === 'top' ? css.top : css.bottom;
      if (css.position !== 'sticky' || raw === 'auto' || css.visibility === 'hidden') return 0;
      const number = Number.parseFloat(raw);
      if (!Number.isFinite(number)) return 0;
      const offset = (raw.endsWith('%') ? (number / 100) * view.clientHeight : number) * viewScale;
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return 0;
      if (side === 'top' && rect.top <= viewTop + offset + 1 && rect.bottom > viewTop) {
        return Math.max(0, Math.min(viewBottom - viewTop, rect.bottom - viewTop));
      }
      if (side === 'bottom' && rect.bottom >= viewBottom - offset - 1 && rect.top < viewBottom) {
        return Math.max(0, Math.min(viewBottom - viewTop, viewBottom - rect.top));
      }
      return 0;
    };
    const measure = () => {
      scheduled = 0;
      const viewBox = view.getBoundingClientRect();
      const frameBox = frame.getBoundingClientRect();
      const frameX = frame.offsetWidth ? frameBox.width / frame.offsetWidth : 1;
      const frameY = frame.offsetHeight ? frameBox.height / frame.offsetHeight : 1;
      const viewX = view.offsetWidth ? viewBox.width / view.offsetWidth : 1;
      const viewY = view.offsetHeight ? viewBox.height / view.offsetHeight : 1;
      if (!frameX || !frameY || !viewX || !viewY) return;
      // Read the scrollport and both sticky bounds before touching the paint layer.
      const color = surfaceChanged ? backingColor(view) : null;
      surfaceChanged = false;
      const viewLeft = viewBox.left + view.clientLeft * viewX;
      const viewTop = viewBox.top + view.clientTop * viewY;
      const viewBottom = viewTop + view.clientHeight * viewY;
      const left = (viewLeft - frameBox.left) / frameX - frame.clientLeft + frame.scrollLeft;
      const top = (viewTop - frameBox.top) / frameY - frame.clientTop + frame.scrollTop;
      const { clientWidth, clientHeight } = view;
      const direction = getComputedStyle(view).direction;
      const header = stickyInset(stickyHeader, 'top', viewTop, viewBottom, viewY);
      const footer = stickyInset(stickyFooter, 'bottom', viewTop, viewBottom, viewY);
      const y = Math.max(0, view.scrollHeight - clientHeight);
      const x = Math.max(0, view.scrollWidth - clientWidth);
      const scrollY = Math.max(0, Math.min(y, view.scrollTop));
      // Modern browsers expose negative scrollLeft from RTL's start edge.
      const scrollX = Math.max(0, Math.min(x, Math.abs(view.scrollLeft)));
      if (color && surface.style.getPropertyValue('--_mp-scroll-surface') !== color) {
        surface.style.setProperty('--_mp-scroll-surface', color);
      }
      paint.style.right = 'auto';
      paint.style.bottom = 'auto';
      paint.style.left = `${left}px`;
      paint.style.top = `${top}px`;
      paint.style.width = `${(clientWidth * viewX) / frameX}px`;
      paint.style.height = `${(clientHeight * viewY) / frameY}px`;
      if (paint.dir !== direction) paint.dir = direction;
      paint.style.setProperty('--mp-scroll-header-size', `${header / frameY}px`);
      paint.style.setProperty('--mp-scroll-footer-size', `${footer / frameY}px`);
      // Let a cue grow with the amount actually out of view. A two-pixel
      // nudge should not obscure a full row. Bound writes on long lists.
      if (orientation !== 'horizontal') {
        const limit = clientHeight / 4;
        paint.style.setProperty('--_mp-hidden-top', `${Math.min(scrollY, limit)}px`);
        paint.style.setProperty('--_mp-hidden-bottom', `${Math.min(y - scrollY, limit)}px`);
      }
      if (orientation !== 'vertical') {
        const limit = clientWidth / 4;
        paint.style.setProperty('--_mp-hidden-start', `${Math.min(scrollX, limit)}px`);
        paint.style.setProperty('--_mp-hidden-end', `${Math.min(x - scrollX, limit)}px`);
      }
      const next = {
        top: orientation !== 'horizontal' && scrollY > 1,
        bottom: orientation !== 'horizontal' && y - scrollY > 1,
        start: orientation !== 'vertical' && scrollX > 1,
        end: orientation !== 'vertical' && x - scrollX > 1,
      };
      setEdges((old) =>
        old.top === next.top && old.bottom === next.bottom && old.start === next.start && old.end === next.end
          ? old
          : next,
      );
    };
    const schedule = () => {
      if (!scheduled) scheduled = requestAnimationFrame(measure);
    };
    const refreshSurface = () => {
      surfaceChanged = true;
      schedule();
    };
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    const observed = new Set<Element>();
    const observe = () => {
      const next = new Set<Element>([frame, view, ...Array.from(view.children)]);
      if (stickyHeader && view.contains(stickyHeader)) next.add(stickyHeader);
      if (stickyFooter && view.contains(stickyFooter)) next.add(stickyFooter);
      for (const node of observed)
        if (!next.has(node)) {
          resize?.unobserve(node);
          observed.delete(node);
        }
      for (const node of next)
        if (!observed.has(node)) {
          resize?.observe(node);
          observed.add(node);
        }
      schedule();
    };
    const mutation = typeof MutationObserver === 'undefined' ? null : new MutationObserver(observe);
    mutation?.observe(view, { childList: true, subtree: true, characterData: true, attributes: true });
    // Theme and direction can change without a scroll or resize.
    const ancestors = typeof MutationObserver === 'undefined' ? null : new MutationObserver(refreshSurface);
    for (let node: HTMLElement | null = view; node; node = node.parentElement)
      ancestors?.observe(node, {
        attributes: true,
        attributeFilter: ['dir', 'class', 'style', 'data-mp-theme', 'data-mp-palette'],
      });
    const scheme = window.matchMedia?.('(prefers-color-scheme: dark)');
    scheme?.addEventListener?.('change', refreshSurface);
    view.addEventListener('scroll', schedule, { passive: true });
    view.addEventListener('load', schedule, true);
    window.addEventListener('resize', refreshSurface);
    window.addEventListener('scroll', schedule, true);
    observe();
    cancelAnimationFrame(scheduled);
    measure();
    return () => {
      cancelAnimationFrame(scheduled);
      resize?.disconnect();
      mutation?.disconnect();
      ancestors?.disconnect();
      scheme?.removeEventListener?.('change', refreshSurface);
      view.removeEventListener('scroll', schedule);
      view.removeEventListener('load', schedule, true);
      window.removeEventListener('resize', refreshSurface);
      window.removeEventListener('scroll', schedule, true);
    };
  }, [viewport, stickyHeader, stickyFooter, orientation, owner]);

  return (
    <div
      data-slot="scroll-edges"
      ref={overlay}
      className={cn('mp-scroll-area__edges mp:pointer-events-none mp:absolute mp:inset-0 mp:z-2', className)}
      aria-hidden="true"
      data-mp-reduced={motion.reducedMotion || undefined}
    >
      {(['top', 'bottom', 'start', 'end'] as const).map((edge) => (
        <span
          key={edge}
          data-slot="scroll-edge"
          className={`mp-scroll-area__edge mp-scroll-area__edge--${edge} mp:absolute mp:opacity-0`}
          data-visible={edges[edge]}
        >
          {(orientation === 'both' ||
            (orientation === 'vertical'
              ? edge === 'top' || edge === 'bottom'
              : edge === 'start' || edge === 'end')) && (
            <>
              <span className="mp-scroll-area__edge-layer" />
              <span className="mp-scroll-area__edge-layer" />
              <span className="mp-scroll-area__edge-layer" />
            </>
          )}
        </span>
      ))}
    </div>
  );
}

export interface ScrollAreaProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Accessible name of the focusable, native scrolling viewport. */
  label: string;
  /** The axes that receive edge cues. The viewport uses the browser's native scrollbars. */
  orientation?: Orientation;
  /** Paint and clip the frame to a shared superellipse outline. */
  bordered?: boolean;
  /** The outlined frame's corner radius in CSS pixels. Defaults to 16. */
  radius?: number;
  /** Content pinned to the top of the viewport. */
  header?: ReactNode;
  /** Content pinned to the bottom of the viewport. */
  footer?: ReactNode;
  /** Override the slot boundary with an actual sticky element inside the viewport. */
  stickyHeader?: HTMLElement | null;
  stickyFooter?: HTMLElement | null;
  viewportProps?: Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'role' | 'aria-label' | 'tabIndex'> & {
    /** Defaults to 0. Use -1 when focusable items already provide keyboard access to the whole list. */
    tabIndex?: 0 | -1;
  };
  viewportRef?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

/** A bounded native scroll area. Size the outer frame; put content in its viewport. */
export function ScrollArea({
  label,
  orientation = 'vertical',
  bordered = false,
  radius = 16,
  header,
  footer,
  stickyHeader,
  stickyFooter,
  viewportProps,
  viewportRef,
  children,
  className,
  style,
  ...props
}: ScrollAreaProps) {
  const root = useRef<HTMLDivElement>(null);
  const motion = useMotion();
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const [head, setHead] = useState<HTMLDivElement | null>(null);
  const [foot, setFoot] = useState<HTMLDivElement | null>(null);
  const refCleanup = useRef<(() => void) | null>(null);
  const captureViewport = useCallback(
    (node: HTMLDivElement | null) => {
      setViewport(node);
      if (!node && refCleanup.current) {
        refCleanup.current();
        refCleanup.current = null;
      } else if (typeof viewportRef === 'function') {
        const cleanup = viewportRef(node);
        if (typeof cleanup === 'function') refCleanup.current = cleanup;
      } else if (viewportRef) viewportRef.current = node;
    },
    [viewportRef],
  );

  const { className: viewportClassName, tabIndex = 0, ...restViewport } = viewportProps ?? {};
  const frameRadius = Number.isFinite(radius) ? Math.max(0, radius) : 16;
  return (
    <div
      data-slot="scroll-area"
      {...props}
      ref={root}
      data-mp-reduced={motion.reducedMotion || undefined}
      data-mp-bordered={bordered ? '' : undefined}
      className={cn('mp-scroll-area mp:relative mp:box-border mp:flex mp:min-h-0 mp:min-w-0', className)}
      style={
        bordered
          ? ({
              ...cornerStyle(motion.superellipse),
              '--mp-frame-radius': `${frameRadius}px`,
              ...style,
            } as CSSProperties)
          : style
      }
    >
      <div
        data-slot="scroll-area-viewport"
        {...restViewport}
        ref={captureViewport}
        className={cn(
          'mp-scroll-area__viewport mp:min-h-0 mp:min-w-0 mp:flex-[1_1_auto] mp:overflow-auto mp:overscroll-contain',
          viewportClassName,
        )}
        role="region"
        aria-label={label}
        tabIndex={tabIndex}
        data-orientation={orientation}
      >
        <div
          data-slot="scroll-area-content"
          className="mp-scroll-area__content mp:flex mp:min-h-full mp:min-w-full mp:flex-col"
          data-orientation={orientation}
        >
          {header != null && (
            <div
              data-slot="scroll-area-header"
              ref={setHead}
              className="mp-scroll-area__header mp:sticky mp:top-0 mp:z-1 mp:flex-none"
            >
              {header}
            </div>
          )}
          <div data-slot="scroll-area-body" className="mp-scroll-area__body mp:min-w-0 mp:flex-[1_0_auto]">
            {children}
          </div>
          {footer != null && (
            <div
              data-slot="scroll-area-footer"
              ref={setFoot}
              className="mp-scroll-area__footer mp:sticky mp:bottom-0 mp:z-1 mp:flex-none"
            >
              {footer}
            </div>
          )}
        </div>
      </div>
      <ScrollEdgeOverlay
        owner={root}
        viewport={viewport}
        stickyHeader={stickyHeader ?? head}
        stickyFooter={stickyFooter ?? foot}
        orientation={orientation}
      />
      {bordered && (
        <MaterialOutline className="mp-frame-outline" radius={frameRadius} exponent={motion.superellipse} />
      )}
    </div>
  );
}
