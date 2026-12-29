'use client';

import * as React from 'react';
import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { useMotion } from '../../motion/provider.js';
import { usePortalSettings } from '../../hooks/portal-settings.js';
import { cn } from '../../lib/utils.js';

export interface TooltipProps {
  /** A single focusable element. Custom components must forward their ref and props. */
  children: React.ReactElement<{ 'aria-describedby'?: string; className?: string }>;
  /** Supplemental, non-interactive information. The trigger still needs its own accessible name. */
  content: React.ReactNode;
  /** Preferred side; the popup can flip to fit the viewport. */
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  /** Show only if the trigger or one of its descendants clips content. */
  overflowOnly?: boolean;
  /** Hover delay in milliseconds. Focus opens without this delay. */
  delay?: number;
  /** Follow a hovering pointer. Keyboard focus uses the trigger as the anchor. */
  followCursor?: boolean;
  /** Classes for the composed trigger and the portalled popup parts. */
  classNames?: { trigger?: string; positioner?: string; popup?: string };
}

type CursorPoint = { x: number; y: number };

function hasClippedContent(target: HTMLElement): boolean {
  return [target, ...target.querySelectorAll<HTMLElement>('*')].some((element) => {
    const horizontal = element.scrollWidth > element.clientWidth;
    const vertical = element.scrollHeight > element.clientHeight;
    if (!horizontal && !vertical) return false;
    const style = getComputedStyle(element);
    return (
      (horizontal && (style.overflowX !== 'visible' || style.textOverflow === 'ellipsis')) ||
      (vertical && (style.overflowY !== 'visible' || Number.parseInt(style.webkitLineClamp, 10) > 0))
    );
  });
}

/** A hover- and focus-accessible description, positioned outside clipping containers. */
export function Tooltip({
  children,
  content,
  side = 'top',
  align = 'center',
  overflowOnly = false,
  delay = 400,
  followCursor = false,
  classNames,
}: TooltipProps) {
  const [open, setOpen] = React.useState(false);
  const openRef = React.useRef(false);
  const [tracking, setTracking] = React.useState(false);
  const [point, setPoint] = React.useState<CursorPoint | null>(null);
  const pendingPoint = React.useRef<CursorPoint | null>(null);
  const pointerFrame = React.useRef<number | null>(null);
  const dismissed = React.useRef(false);
  const waitingForMove = React.useRef(false);
  const openedByHover = React.useRef(false);
  const lastPointer = React.useRef<CursorPoint | null>(null);
  const hoverTimer = React.useRef<number | null>(null);
  const removePendingListeners = React.useRef<(() => void) | null>(null);
  const tooltipId = React.useId();
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const setTriggerRef = React.useCallback((element: HTMLElement | null) => {
    triggerRef.current = element;
  }, []);
  const { reducedMotion, superellipse } = useMotion();
  const portalSettings = usePortalSettings(triggerRef, open);
  const hasContent = content !== undefined && content !== null && content !== false && content !== '';
  const description =
    [children.props['aria-describedby'], open && hasContent ? tooltipId : undefined]
      .filter(Boolean)
      .join(' ') || undefined;

  const clearPoint = React.useCallback(() => {
    if (pointerFrame.current !== null) cancelAnimationFrame(pointerFrame.current);
    pointerFrame.current = null;
    pendingPoint.current = null;
    setPoint(null);
  }, []);
  const clearHoverTimer = React.useCallback(() => {
    if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = null;
    removePendingListeners.current?.();
    removePendingListeners.current = null;
  }, []);
  const trackPointer = (event: React.PointerEvent<HTMLElement>) => {
    if (!hasContent) return;
    if (event.pointerType !== 'touch') lastPointer.current = { x: event.clientX, y: event.clientY };
    if (
      !followCursor ||
      dismissed.current ||
      event.pointerType === 'touch' ||
      (open && !tracking && !openedByHover.current)
    )
      return;
    pendingPoint.current = { x: event.clientX, y: event.clientY };
    if (pointerFrame.current !== null) return;
    pointerFrame.current = requestAnimationFrame(() => {
      pointerFrame.current = null;
      const next = pendingPoint.current;
      setPoint((current) => (current?.x === next?.x && current?.y === next?.y ? current : next));
    });
  };
  const cursorAnchor = React.useMemo(() => {
    if (!followCursor || !tracking || !point) return undefined;
    return {
      contextElement: triggerRef.current ?? undefined,
      getBoundingClientRect: () => new DOMRect(point.x, point.y, 0, 0),
    };
  }, [followCursor, tracking, point]);

  const enterPointer = (event: React.PointerEvent<HTMLElement>) => {
    if (!hasContent) return;
    trackPointer(event);
    clearHoverTimer();
    const target = event.target instanceof Element ? event.target.closest('[data-mp-tooltip-trigger]') : null;
    if (
      event.defaultPrevented ||
      event.pointerType === 'touch' ||
      dismissed.current ||
      openRef.current ||
      (target && target !== event.currentTarget)
    )
      return;
    // A layout change can put a new button under a stationary pointer. Keep
    // a keyboard user's hint until the pointer actually moves over the button.
    const focused = event.currentTarget.ownerDocument.activeElement;
    waitingForMove.current = Boolean(
      event.type === 'pointerenter' &&
      focused?.matches(':focus-visible') &&
      !event.currentTarget.contains(focused),
    );
    if (waitingForMove.current) return;
    const initialPoint = { x: event.clientX, y: event.clientY };
    const cancelKey = (key: KeyboardEvent) => {
      if (key.key === 'Escape' || key.key === 'Enter' || key.key === ' ' || key.key === 'Tab') {
        dismissed.current = true;
        clearHoverTimer();
      }
    };
    const cancelPointerOrScroll = () => {
      dismissed.current = Boolean(triggerRef.current?.matches(':hover'));
      clearHoverTimer();
    };
    const cancelBlur = () => {
      dismissed.current = true;
      clearHoverTimer();
    };
    document.addEventListener('keydown', cancelKey, true);
    window.addEventListener('pointerdown', cancelPointerOrScroll, true);
    window.addEventListener('scroll', cancelPointerOrScroll, true);
    window.addEventListener('blur', cancelBlur);
    removePendingListeners.current = () => {
      document.removeEventListener('keydown', cancelKey, true);
      window.removeEventListener('pointerdown', cancelPointerOrScroll, true);
      window.removeEventListener('scroll', cancelPointerOrScroll, true);
      window.removeEventListener('blur', cancelBlur);
    };
    // Base UI installs its hover listener in an effect. Handle a pointer that
    // arrives before that effect while preserving the same delay and cancel paths.
    hoverTimer.current = window.setTimeout(
      () => {
        clearHoverTimer();
        const trigger = triggerRef.current;
        if (
          openRef.current ||
          dismissed.current ||
          !hasContent ||
          !trigger?.matches(':hover') ||
          trigger.contains(trigger.ownerDocument.activeElement) ||
          document.visibilityState === 'hidden' ||
          (overflowOnly && !hasClippedContent(trigger))
        )
          return;
        openedByHover.current = true;
        openRef.current = true;
        setTracking(followCursor);
        if (followCursor) setPoint(pendingPoint.current ?? initialPoint);
        setOpen(true);
      },
      Math.max(0, Number.isFinite(delay) ? delay : 400) + 16,
    );
  };

  React.useEffect(
    () => () => {
      if (pointerFrame.current === null && hoverTimer.current === null) return;
      // Strict Mode can replay mount effects after the first pointer entered.
      // Only discard pending work if the trigger is still detached afterwards.
      queueMicrotask(() => {
        if (triggerRef.current) return;
        if (pointerFrame.current !== null) cancelAnimationFrame(pointerFrame.current);
        pointerFrame.current = null;
        clearHoverTimer();
      });
    },
    [clearHoverTimer],
  );

  React.useEffect(() => {
    openRef.current = open;
  }, [open]);

  React.useEffect(() => {
    if (!followCursor) {
      setTracking(false);
      clearPoint();
    } else if (open && openedByHover.current) {
      setTracking(true);
      if (lastPointer.current && triggerRef.current?.matches(':hover')) setPoint(lastPointer.current);
    }
  }, [followCursor, open, clearPoint]);

  React.useEffect(() => {
    if (!hasContent) {
      clearHoverTimer();
      openRef.current = false;
      setOpen(false);
      setTracking(false);
      openedByHover.current = false;
      clearPoint();
    }
  }, [hasContent, clearPoint, clearHoverTimer]);

  // Measure on interaction so closed tooltips need no observers. While open,
  // stop showing an overflow hint as soon as resizing or editing makes it fit.
  React.useEffect(() => {
    const target = triggerRef.current;
    if (!open || !overflowOnly || !target) return;
    const measure = () => {
      if (!hasClippedContent(target)) setOpen(false);
    };
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    const observe = () => {
      resize?.disconnect();
      resize?.observe(target);
      target.querySelectorAll<HTMLElement>('*').forEach((element) => resize?.observe(element));
      measure();
    };
    observe();
    const mutation = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(observe);
    mutation?.observe(target, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class', 'style'],
    });
    window.addEventListener('resize', measure);
    return () => {
      resize?.disconnect();
      mutation?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [open, overflowOnly]);

  return (
    <BaseTooltip.Root
      disabled={!hasContent}
      open={open && hasContent}
      onOpenChange={(next, details) => {
        clearHoverTimer();
        if (next && (dismissed.current || waitingForMove.current) && details.reason === 'trigger-hover') {
          details.cancel();
          return;
        }
        if (!next && details.reason === 'escape-key') {
          const bounds = triggerRef.current?.getBoundingClientRect();
          const pointer = lastPointer.current;
          // If removing the popup exposes the trigger under the pointer,
          // don't immediately reopen it until the pointer leaves.
          dismissed.current = Boolean(
            bounds &&
            pointer &&
            pointer.x >= bounds.left &&
            pointer.x <= bounds.right &&
            pointer.y >= bounds.top &&
            pointer.y <= bounds.bottom,
          );
        }
        const allowed =
          next &&
          hasContent &&
          (!overflowOnly || Boolean(triggerRef.current && hasClippedContent(triggerRef.current)));
        openRef.current = allowed;
        openedByHover.current = Boolean(allowed && details.reason === 'trigger-hover');
        setTracking(Boolean(followCursor && openedByHover.current));
        if (allowed && followCursor && details.reason === 'trigger-hover') {
          setPoint({ x: details.event.clientX, y: details.event.clientY });
        }
        if (!allowed) clearPoint();
        setOpen(allowed);
      }}
    >
      <BaseTooltip.Trigger
        ref={setTriggerRef}
        render={React.cloneElement(children, {
          'aria-describedby': description,
          ...(classNames?.trigger ? { className: cn(children.props.className, classNames.trigger) } : {}),
        })}
        delay={delay}
        closeDelay={120}
        data-mp-tooltip-trigger={hasContent ? '' : undefined}
        onPointerEnter={enterPointer}
        onPointerMove={(event) => {
          if (waitingForMove.current) enterPointer(event);
          else trackPointer(event);
        }}
        onPointerLeave={() => {
          clearHoverTimer();
          waitingForMove.current = false;
          dismissed.current = false;
          lastPointer.current = null;
          if (!openRef.current) clearPoint();
        }}
        onPointerCancel={() => {
          clearHoverTimer();
          waitingForMove.current = false;
          lastPointer.current = null;
          openedByHover.current = false;
          setTracking(false);
          clearPoint();
          if (!triggerRef.current?.contains(document.activeElement)) {
            dismissed.current = true;
            openRef.current = false;
            setOpen(false);
          }
        }}
        onFocus={() => {
          clearHoverTimer();
          waitingForMove.current = false;
          dismissed.current = false;
          openedByHover.current = false;
          setTracking(false);
          clearPoint();
        }}
        onBlur={() => {
          dismissed.current = false;
        }}
      />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner
          className={cn('mp-tooltip-positioner mp:z-[1100]', classNames?.positioner)}
          data-slot="tooltip-positioner"
          anchor={cursorAnchor ?? triggerRef}
          side={side}
          align={align}
          dir={portalSettings.dir}
          sideOffset={8}
          collisionPadding={8}
        >
          <BaseTooltip.Popup
            id={tooltipId}
            role="tooltip"
            className={cn(
              'mp-tooltip-popup mp:box-border mp:max-w-[min(280px,calc(100vw-16px))] mp:max-h-[min(calc(100vh-16px),var(--available-height,calc(100vh-16px)))] mp:overflow-auto mp:px-[10px] mp:py-[8px] mp:border mp:border-solid mp:border-floating-border mp:bg-popover mp:text-foreground mp:font-sans mp:text-[0.8125rem] mp:leading-[1.45] mp:font-normal mp:not-italic mp:[overflow-wrap:anywhere]',
              classNames?.popup,
            )}
            data-slot="tooltip-popup"
            style={{ ...cornerStyle(superellipse), ...portalSettings.style }}
            data-mp-theme={portalSettings.theme}
            data-mp-reduced-motion={reducedMotion || undefined}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'touch') lastPointer.current = { x: event.clientX, y: event.clientY };
            }}
            onPointerMove={(event) => {
              if (event.pointerType !== 'touch') lastPointer.current = { x: event.clientX, y: event.clientY };
            }}
          >
            {content}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
