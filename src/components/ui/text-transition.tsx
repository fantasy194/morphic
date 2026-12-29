'use client';

import * as React from 'react';
import { useIntrinsicSize } from '../../hooks/intrinsic-size.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { cn } from '../../lib/utils.js';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

export interface TextTransitionProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The accepted text. Only this value is exposed to assistive technology. */
  children: string;
  /** Direction in which the outgoing text leaves. Defaults to up. */
  direction?: 'up' | 'down';
}

interface Layer {
  text: string;
  from: number;
  target: number;
}

interface Layers {
  value: string;
  items: Layer[];
}

function TextLayer({
  layer,
  active,
  reducedMotion,
  blur,
  record,
  onExit,
}: {
  layer: Layer;
  active: boolean;
  reducedMotion: boolean;
  blur: number;
  record: (id: string, value: number) => void;
  onExit: (id: string) => void;
}) {
  const position = useSpring(layer.target, { from: layer.from, immediate: reducedMotion, precision: 0.003 });
  useLayout(() => {
    record(layer.text, position);
  }, [layer.text, position, record]);
  React.useEffect(() => {
    if (!active && position === layer.target) onExit(layer.text);
  }, [active, position, layer.text, layer.target, onExit]);
  const amount = Math.min(1, Math.abs(position));
  const deformation = Math.sin(Math.PI * amount);
  const softness = Math.max(0, Math.min(1.5, blur / 4));
  return (
    <span
      data-slot="text-transition-layer"
      className="mp-text-transition__layer mp:[grid-area:1/1] mp:block mp:[min-inline-size:0]"
      data-current={active ? '' : undefined}
      aria-hidden={active ? undefined : true}
      style={{
        transform: `translateY(${position * 100}%) scale(${1 + deformation * 0.025}, ${1 - deformation * 0.12})`,
        opacity: Math.max(0, 1 - amount),
        filter:
          deformation > 0.001 && softness > 0
            ? `blur(${(deformation * softness * 0.075).toFixed(4)}em)`
            : undefined,
      }}
    >
      {layer.text}
    </span>
  );
}

/** Transition accepted text while preserving its latest accessible value. */
export const TextTransition = React.forwardRef<HTMLSpanElement, TextTransitionProps>(function TextTransition(
  { children, direction = 'up', className, style, ...props },
  ref,
) {
  const { reducedMotion, stiffness, damping, fusionBlur } = useMotion();
  const rootRef = React.useRef<HTMLSpanElement>(null);
  React.useImperativeHandle(ref, () => rootRef.current as HTMLSpanElement, []);
  const positions = React.useRef(new Map<string, number>());
  const [layers, setLayers] = React.useState<Layers>(() => ({
    value: children,
    items: [{ text: children, from: 0, target: 0 }],
  }));
  if (layers.value !== children) {
    const sign = direction === 'down' ? -1 : 1;
    const matching = layers.items.find((item) => item.text === children);
    // A quick reversal should send the departing word back the way it came.
    // Older layers already heading out must never cross the label a second time.
    const exit = matching ? -matching.target : -sign;
    let items = layers.items.map((item) => ({
      ...item,
      target: item === matching ? 0 : item.text === layers.value ? exit : item.target,
    }));
    if (!matching) items.push({ text: children, from: sign, target: 0 });
    if (reducedMotion) items = items.filter((item) => item.text === children);
    if (items.length > 4) {
      const candidates = items.filter((item) => item.text !== children);
      candidates.sort(
        (a, b) =>
          Math.abs(positions.current.get(b.text) ?? b.from) -
          Math.abs(positions.current.get(a.text) ?? a.from),
      );
      items = items.filter((item) => item !== candidates[0]);
    }
    setLayers({ value: children, items });
  }
  const record = React.useCallback((id: string, position: number) => {
    positions.current.set(id, position);
  }, []);
  const onExit = React.useCallback((id: string) => {
    positions.current.delete(id);
    setLayers((current) => {
      const item = current.items.find((entry) => entry.text === id);
      if (!item || item.text === current.value) return current;
      return { ...current, items: current.items.filter((entry) => entry.text !== id) };
    });
  }, []);
  React.useEffect(() => {
    const live = new Set(layers.items.map((item) => item.text));
    for (const id of positions.current.keys()) if (!live.has(id)) positions.current.delete(id);
  }, [layers.items]);
  useIntrinsicSize(rootRef, { children, className, style, reducedMotion, stiffness, damping });
  return (
    <span
      data-slot="text-transition"
      {...props}
      ref={rootRef}
      className={cn(
        'mp-text-transition mp:inline-grid mp:relative mp:box-content mp:[max-inline-size:100%] mp:[min-inline-size:0] mp:overflow-hidden mp:align-baseline',
        className,
      )}
      style={style}
      data-mp-reduced-motion={reducedMotion ? '' : undefined}
    >
      {layers.items.map((layer) => (
        <TextLayer
          key={layer.text}
          layer={layer}
          active={layer.text === children}
          reducedMotion={reducedMotion}
          blur={fusionBlur}
          record={record}
          onExit={onExit}
        />
      ))}
    </span>
  );
});
