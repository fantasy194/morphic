'use client';

import * as React from 'react';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

// Keep the width independent of the positioner's own resize callback.
export function useSheetWidth(trigger: React.RefObject<HTMLButtonElement | null>, open: boolean) {
  const [width, setWidth] = React.useState<number>();
  useLayout(() => {
    const element = trigger.current;
    if (!open || !element) return;
    const view = element.ownerDocument.defaultView;
    if (!view) return;
    // Also seed the width when the owner mounts already open, without an
    // onOpenChange event in which to call prepare().
    const initialWidth = element.offsetWidth;
    setWidth((previous) => (previous === initialWidth ? previous : initialWidth));
    let frame = 0;
    let settleFrame = 0;
    let commitFrame = 0;
    let pendingWidth = 0;
    let lastVisualWidth = 0;
    let stableFrames = 0;
    const commit = (next: number) => {
      pendingWidth = next;
      if (commitFrame) return;
      // The positioning primitive temporarily unobserves its own element when
      // the anchor resizes, then observes it again in the next frame. Commit
      // after that frame so this write cannot invalidate that delivery.
      commitFrame = view.requestAnimationFrame(() => {
        commitFrame = 0;
        setWidth((previous) => (previous === pendingWidth ? previous : pendingWidth));
      });
    };
    const readWidth = () => {
      const rect = element.getBoundingClientRect();
      const dpr = view.devicePixelRatio || 1;
      return (Math.round(rect.right * dpr) - Math.round(rect.left * dpr)) / dpr;
    };
    const measure = () => {
      frame = 0;
      const next = element.offsetWidth;
      commit(next);
      stableFrames = 0;
      if (!settleFrame) settleFrame = view.requestAnimationFrame(settle);
    };
    const schedule = () => {
      if (!frame) frame = view.requestAnimationFrame(measure);
    };
    schedule();
    const resize = typeof view.ResizeObserver === 'undefined' ? null : new view.ResizeObserver(schedule);
    resize?.observe(element);
    if (!resize) view.addEventListener('resize', schedule);
    // Ancestor transforms do not cause ResizeObserver delivery. Sample only
    // while a style/class change is settling, then update the visual width.
    const settle = () => {
      settleFrame = 0;
      const next = readWidth();
      stableFrames = next === lastVisualWidth ? stableFrames + 1 : 0;
      lastVisualWidth = next;
      if (stableFrames >= 2) commit(next);
      else settleFrame = view.requestAnimationFrame(settle);
    };
    const mutations =
      typeof view.MutationObserver === 'undefined'
        ? null
        : new view.MutationObserver(() => {
            stableFrames = 0;
            if (!settleFrame) settleFrame = view.requestAnimationFrame(settle);
          });
    for (let node = element.parentElement; node; node = node.parentElement) {
      mutations?.observe(node, { attributes: true, attributeFilter: ['style', 'class'] });
    }
    return () => {
      resize?.disconnect();
      if (!resize) view.removeEventListener('resize', schedule);
      mutations?.disconnect();
      view.cancelAnimationFrame(frame);
      view.cancelAnimationFrame(settleFrame);
      view.cancelAnimationFrame(commitFrame);
    };
  }, [open, trigger]);
  return {
    width,
    prepare: () => {
      // Set a stable width in the same update that opens the portal. Falling
      // back to --anchor-width for its first frames can let positioning
      // change the observed width during a parent's scale animation.
      if (trigger.current) setWidth(trigger.current.offsetWidth);
    },
  };
}
