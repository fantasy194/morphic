'use client';

import * as React from 'react';
import { onFrame, stepSpring, type SpringState } from '../../core/index.js';
import { cn } from '../../lib/utils.js';
import { useMotion } from '../../motion/provider.js';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
type Direction = 'forward' | 'backward' | 'none';

export interface ContentTransitionProps extends React.ComponentPropsWithoutRef<'div'> {
  /** The view currently accepted and displayed by the application. */
  viewKey: string | number;
  /** Numeric position of the current view. A change determines the logical direction. */
  order?: number;
}

interface CueState {
  position: SpringState;
  strength: SpringState;
  target: number;
}

/** A small directional cue for an accepted view change. Children remain mounted and stationary. */
export const ContentTransition = React.forwardRef<HTMLDivElement, ContentTransitionProps>(
  function ContentTransition({ viewKey, order, children, className, ...props }, ref) {
    const motion = useMotion();
    const settings = React.useRef(motion);
    settings.current = motion;
    const previous = React.useRef({ viewKey, order });
    const root = React.useRef<HTMLDivElement>(null);
    const paintLayer = React.useRef<HTMLSpanElement>(null);
    const cue = React.useRef<HTMLSpanElement>(null);
    const stop = React.useRef<(() => void) | null>(null);
    const state = React.useRef<CueState>({
      position: { value: 0.5, velocity: 0 },
      strength: { value: 0, velocity: 0 },
      target: 0.5,
    });
    React.useImperativeHandle(ref, () => root.current!, []);

    useLayout(
      () => () => {
        stop.current?.();
        stop.current = null;
      },
      [],
    );
    useLayout(() => {
      const before = previous.current;
      previous.current = { viewKey, order };
      const element = cue.current;
      const layer = paintLayer.current;
      const surface = root.current;
      if (!element || !layer || !surface) return;
      if (motion.reducedMotion) {
        stop.current?.();
        stop.current = null;
        state.current.strength = { value: 0, velocity: 0 };
        element.style.opacity = '0';
        return;
      }
      if (Object.is(before.viewKey, viewKey)) return;

      const directional = Number.isFinite(before.order) && Number.isFinite(order) && before.order !== order;
      const direction: Direction = directional ? (order! > before.order! ? 'forward' : 'backward') : 'none';
      const running = stop.current !== null;
      if (!running) {
        state.current.position = {
          value: direction === 'forward' ? 0 : direction === 'backward' ? 1 : 0.5,
          velocity: 0,
        };
      }
      state.current.target =
        direction === 'forward' ? 1 : direction === 'backward' ? 0 : state.current.position.value;
      if (direction === 'none') state.current.position.velocity = 0;
      state.current.strength = { value: Math.max(0.7, state.current.strength.value), velocity: 0 };
      element.dataset.direction = direction;
      const paint = () => {
        const { position, strength } = state.current;
        // Keep the paint out of layout, without making the content a containing
        // block. Its offset parent belongs to the host, not to this component.
        const box = surface.getBoundingClientRect();
        const parent = layer.offsetParent;
        let x = box.left + window.scrollX;
        let y = box.bottom + window.scrollY;
        let width = box.width;
        if (parent instanceof HTMLElement) {
          const css = getComputedStyle(parent);
          const initialBlock =
            parent === document.body &&
            css.position === 'static' &&
            css.transform === 'none' &&
            css.filter === 'none';
          if (!initialBlock) {
            const bounds = parent.getBoundingClientRect();
            const scaleX = parent.offsetWidth ? bounds.width / parent.offsetWidth : 1;
            const scaleY = parent.offsetHeight ? bounds.height / parent.offsetHeight : 1;
            if (scaleX && scaleY) {
              x = (box.left - bounds.left) / scaleX + parent.scrollLeft - parent.clientLeft;
              y = (box.bottom - bounds.top) / scaleY + parent.scrollTop - parent.clientTop;
              width = box.width / scaleX;
            }
          }
        }
        layer.style.left = `${x}px`;
        layer.style.top = `${y}px`;
        layer.style.width = `${width}px`;
        element.style.opacity = String(clamp(strength.value) * 0.75);
        element.style.setProperty('--mp-content-x', `${clamp(position.value) * (100 / 0.36 - 100)}%`);
      };
      paint();
      if (running) return;
      stop.current = onFrame((dt) => {
        const { stiffness, damping } = settings.current;
        const position = stepSpring(state.current.position, state.current.target, dt, {
          stiffness,
          damping,
          precision: 0.002,
        });
        const strength = stepSpring(state.current.strength, 0, dt, {
          stiffness: stiffness * 0.24,
          damping: Math.max(0.9, damping),
          precision: 0.002,
        });
        state.current.position = position;
        state.current.strength = strength;
        paint();
        if (position.settled && strength.settled) {
          stop.current?.();
          stop.current = null;
          element.style.opacity = '0';
        }
      });
    }, [viewKey, order, motion.reducedMotion]);

    return (
      <div
        data-slot="content-transition"
        {...props}
        ref={root}
        className={cn('mp-content-transition', className)}
      >
        {children}
        <span
          data-slot="content-transition-paint"
          ref={paintLayer}
          className="mp-content-transition__paint mp:pointer-events-none mp:absolute mp:block mp:h-0"
          aria-hidden="true"
        >
          <span data-slot="content-transition-cue" ref={cue} className="mp-content-transition__cue" />
        </span>
      </div>
    );
  },
);
