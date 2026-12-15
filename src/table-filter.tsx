'use client';

import { useEffect, useRef, useState, type RefObject, type CSSProperties } from 'react';
import { assertTableIds } from './table-model.js';
import { feedbackKeyboard } from './feedback.js';
import { cornerStyle } from './corners.js';
import { useMotion, useSpring } from './motion.js';

export interface MorphicFilterItem {
  id: string;
  label: string;
}

export interface MorphicFilterProps {
  /** Accessible name of the applied conditions. */
  label: string;
  items: readonly MorphicFilterItem[];
  onRemove: (id: string) => void;
  /** Optional focus destination when the owner accepts removal of the last condition. */
  emptyFocusRef?: RefObject<HTMLElement | null>;
  removeLabel?: (item: MorphicFilterItem) => string;
}

function Condition({
  item,
  present,
  onRemove,
  onRest,
  removeLabel,
}: {
  item: MorphicFilterItem;
  present: boolean;
  onRemove: (id: string, button: HTMLButtonElement) => void;
  onRest: (id: string) => void;
  removeLabel: string;
}) {
  const progress = useSpring(present ? 1 : 0, { from: 0 });
  const amount = Math.min(1, Math.max(0, progress));
  useEffect(() => {
    if (!present && progress === 0) onRest(item.id);
  }, [item.id, present, progress, onRest]);
  return (
    <div
      className="mp-condition"
      data-removing={present ? undefined : ''}
      aria-hidden={present ? undefined : true}
      style={{ '--mp-condition-p': amount } as CSSProperties}
    >
      <button
        {...feedbackKeyboard}
        type="button"
        aria-label={removeLabel}
        disabled={!present}
        onClick={(event) => onRemove(item.id, event.currentTarget)}
      >
        <span>{item.label}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="m4 4 8 8m0-8-8 8" />
        </svg>
      </button>
    </div>
  );
}

/** Each accepted filter grows its own surface. Departing labels are inert immediately. */
export function MorphicFilter({ label, items, onRemove, removeLabel, emptyFocusRef }: MorphicFilterProps) {
  assertTableIds(items, 'filter');
  const { superellipse, reducedMotion } = useMotion();
  const container = useRef<HTMLDivElement>(null);
  const [previous, setPrevious] = useState(items);
  const [paint, setPaint] = useState([...items]);
  if (previous !== items) {
    const ids = new Set(items.map((item) => item.id));
    const next = [...items];
    paint.forEach((item, i) => {
      if (!reducedMotion && !ids.has(item.id)) next.splice(i, 0, item);
    });
    setPrevious(items);
    setPaint(next);
  }

  const pending = useRef<{ id: string; index: number; button: HTMLButtonElement } | null>(null);
  useEffect(() => {
    const request = pending.current;
    if (!request || items.some((item) => item.id === request.id)) return;
    pending.current = null;
    const doc = request.button.ownerDocument;
    // A delayed decision must never steal focus from another control.
    if (doc.activeElement !== request.button && doc.activeElement !== doc.body) return;
    const buttons = container.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
    const target = buttons?.[Math.min(request.index, items.length - 1)] ?? emptyFocusRef?.current;
    target?.focus({ preventScroll: true });
  }, [items, emptyFocusRef]);
  const active = new Set(items.map((item) => item.id));
  if (!paint.length) return null;
  function remove(id: string, button: HTMLButtonElement) {
    pending.current = { id, button, index: items.findIndex((item) => item.id === id) };
    onRemove(id);
  }
  return (
    <div
      ref={container}
      className="mp-conditions"
      role="group"
      tabIndex={-1}
      aria-label={label}
      style={cornerStyle(superellipse)}
      data-mp-reduced={reducedMotion || undefined}
    >
      {paint.map((item) => (
        <Condition
          key={item.id}
          item={item}
          present={active.has(item.id)}
          onRemove={remove}
          onRest={(id) => setPaint((current) => current.filter((entry) => entry.id !== id))}
          removeLabel={removeLabel?.(item) ?? 'Remove ' + item.label}
        />
      ))}
    </div>
  );
}
