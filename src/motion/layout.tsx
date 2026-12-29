'use client';

import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react';
import { onFrame } from '../core/index.js';
import {
  createSurfaceTravel,
  retargetSurfaceTravel,
  stepSurfaceTravel,
  surfaceFrame,
  type SurfaceTravel,
} from './surface-travel.js';
import { useMotion, useSpring } from './provider.js';
import { cn } from '../lib/utils.js';

const useLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect;
type Snapshot = { rect: DOMRect; flight?: SurfaceTravel; strength: number };
const LayoutContext = createContext<Map<string, Snapshot> | null>(null);

/** A local namespace for pairs of elements that trade places in a React commit. */
export function SharedLayout({ children }: { children: ReactNode }) {
  const snapshots = useRef(new Map<string, Snapshot>());
  return <LayoutContext.Provider value={snapshots.current}>{children}</LayoutContext.Provider>;
}

export interface SharedElementProps extends ComponentPropsWithoutRef<'span'> {
  /** One mounted destination per id in the nearest SharedLayout. */
  layoutId: string;
  /** Set to false to move without stretching the contents. */
  resize?: boolean;
}

/**
 * Preserve the position, size and velocity of the outgoing visual. Put the
 * element inside a stable button or link, so the hit target never moves.
 */
export function SharedElement({ layoutId, resize = true, className, ...props }: SharedElementProps) {
  const store = useContext(LayoutContext);
  const ref = useRef<HTMLSpanElement>(null);
  const motion = useMotion();
  const config = useRef(motion);
  const stop = useRef<(() => void) | null>(null);

  useLayout(() => {
    config.current = motion;
    if (motion.reducedMotion) stop.current?.();
  }, [motion]);

  useLayout(() => {
    const node = ref.current;
    if (!node || !store) return;
    const previous = store.get(layoutId);
    store.delete(layoutId);
    let flight: SurfaceTravel | undefined;
    let strength = 0;
    if (previous && !config.current.reducedMotion) {
      // Read layout once at handoff. The indicator, artwork and option
      // highlight share the same expansion, travel and landing dynamics.
      const next = node.getBoundingClientRect();
      const before = previous.rect;
      if (next.width && next.height && before.width && before.height) {
        const target = { x: next.left, y: next.top, width: next.width, height: next.height };
        const initial = {
          x: before.left,
          y: before.top,
          width: resize ? before.width : next.width,
          height: resize ? before.height : next.height,
        };
        // Large covers need less extra growth than a compact selection.
        strength = resize
          ? previous.flight
            ? previous.strength
            : Math.min(
                1,
                Math.min(next.width, next.height) / 20,
                100 / Math.max(next.width, next.height, before.width, before.height),
              )
          : 0;
        let source = createSurfaceTravel(initial);
        if (previous.flight && resize) {
          source = previous.flight;
          // Account for scrolling and layout changes since the last frame.
          const drawn = surfaceFrame(source, previous.strength);
          source = {
            ...source,
            centerX: { ...source.centerX, value: source.centerX.value + before.left - drawn.x },
            centerY: { ...source.centerY, value: source.centerY.value + before.top - drawn.y },
          };
        }
        const initialFlight = retargetSurfaceTravel(source, target);
        if (initialFlight.phase !== 'rest') {
          flight = initialFlight;
          const paint = (state: SurfaceTravel) => {
            const frame = surfaceFrame(state, strength);
            const sx = resize ? frame.width / next.width : 1;
            const sy = resize ? frame.height / next.height : 1;
            node.dataset.mpPhase = frame.phase;
            node.style.setProperty(
              '--mp-flip',
              `translate3d(${frame.x - next.left}px, ${frame.y - next.top}px, 0) scale(${sx}, ${sy})`,
            );
          };
          paint(flight);
          const cancel = onFrame((dt) => {
            if (!flight) return;
            flight = stepSurfaceTravel(flight, dt, config.current);
            if (flight.phase === 'rest') stop.current?.();
            else paint(flight);
          });
          stop.current = () => {
            cancel();
            node.style.removeProperty('--mp-flip');
            delete node.dataset.mpPhase;
            flight = undefined;
            stop.current = null;
          };
        }
      }
    }
    return () => {
      // A new element can inherit position and momentum in this commit only.
      const snapshot = { rect: node.getBoundingClientRect(), flight, strength };
      store.set(layoutId, snapshot);
      stop.current?.();
      queueMicrotask(() => {
        if (store.get(layoutId) === snapshot) store.delete(layoutId);
      });
    };
  }, [store, layoutId, resize]);

  return (
    <span
      data-slot="shared-element"
      {...props}
      className={cn('mp-shared mp:inline-block', className)}
      ref={ref}
    />
  );
}

export interface StaggerProps extends ComponentPropsWithoutRef<'div'> {
  /** Delay per item in milliseconds. Total wait is capped for large collections. */
  interval?: number;
  /** Vertical travel in CSS pixels. Negative values enter from above. */
  distance?: number;
  from?: 'start' | 'end' | 'center';
}

function StaggerItem({
  children,
  delay,
  distance,
}: {
  children: ReactNode;
  delay: number;
  distance: number;
}) {
  const progress = useSpring(1, { from: 0, delay });
  return (
    <div
      data-slot="stagger-item"
      className="mp-stagger-item mp:min-w-0"
      style={{
        opacity: Math.min(1, Math.max(0, progress * 1.4)),
        transform: progress === 1 ? undefined : `translate3d(0, ${(1 - progress) * distance}px, 0)`,
      }}
    >
      {children}
    </div>
  );
}

/** Mount a group in order. Keys preserve identity when items are inserted or removed. */
export function Stagger({
  interval = 45,
  distance = 12,
  from = 'start',
  children,
  className,
  ...props
}: StaggerProps) {
  const items = Children.toArray(children);
  const last = items.length - 1;
  return (
    <div data-slot="stagger" {...props} className={cn('mp-stagger', className)}>
      {items.map((child, index) => {
        const rank =
          from === 'center' ? Math.floor(Math.abs(index - last / 2)) : from === 'end' ? last - index : index;
        return (
          <StaggerItem
            key={isValidElement(child) ? child.key : index}
            delay={Math.min(450, Math.max(0, interval * rank))}
            distance={distance}
          >
            {child}
          </StaggerItem>
        );
      })}
    </div>
  );
}
