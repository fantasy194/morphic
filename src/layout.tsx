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
import { onFrame, stepSpring } from './core/index.js';
import { useMotion, useSpring } from './motion.js';

const useLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect;
type Snapshot = { rect: DOMRect; velocity: number[] };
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
    const velocity = previous?.velocity.slice() ?? [0, 0, 0, 0];
    if (previous && !config.current.reducedMotion) {
      // Only measure on handoff. Animation frames write a single transform.
      const next = node.getBoundingClientRect();
      const before = previous.rect;
      if (next.width && next.height && before.width && before.height) {
        const delta = [
          before.left - next.left,
          before.top - next.top,
          resize ? before.width - next.width : 0,
          resize ? before.height - next.height : 0,
        ];
        if (!resize) velocity[2] = velocity[3] = 0;
        const paint = () => {
          const sx = Math.max(0.01, 1 + delta[2] / next.width);
          const sy = Math.max(0.01, 1 + delta[3] / next.height);
          node.style.setProperty(
            '--mp-flip',
            `translate3d(${delta[0]}px, ${delta[1]}px, 0) scale(${sx}, ${sy})`,
          );
        };
        if (delta.some((v) => Math.abs(v) > 0.01) || velocity.some((v) => Math.abs(v) > 0.01)) {
          paint();
          const cancel = onFrame((dt) => {
            let resting = true;
            for (let i = 0; i < 4; i++) {
              const result = stepSpring({ value: delta[i], velocity: velocity[i] }, 0, dt, config.current);
              delta[i] = result.value;
              velocity[i] = result.velocity;
              resting &&= result.settled;
            }
            if (resting) stop.current?.();
            else paint();
          });
          stop.current = () => {
            cancel();
            node.style.removeProperty('--mp-flip');
            velocity.fill(0);
            stop.current = null;
          };
        }
      }
    }
    return () => {
      // React runs layout cleanups before removing the old host node. A new
      // element can take the snapshot in this commit only, never on a later visit.
      const snapshot = { rect: node.getBoundingClientRect(), velocity: velocity.slice() };
      store.set(layoutId, snapshot);
      stop.current?.();
      queueMicrotask(() => {
        if (store.get(layoutId) === snapshot) store.delete(layoutId);
      });
    };
  }, [store, layoutId, resize]);

  return <span {...props} className={`mp-shared ${className ?? ''}`.trim()} ref={ref} />;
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
      className="mp-stagger-item"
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
    <div {...props} className={`mp-stagger ${className ?? ''}`.trim()}>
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
