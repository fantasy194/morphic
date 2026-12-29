'use client';

import { useMemo, type RefObject } from 'react';
import { FilterChips } from '../../ui/filter-chips.js';
import { assertTableIds } from './table-model.js';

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

/** Compatibility adapter for a controlled list of applied conditions. */
export function MorphicFilter({ label, items, onRemove, removeLabel, emptyFocusRef }: MorphicFilterProps) {
  assertTableIds(items, 'filter');
  const choices = useMemo(() => items.map((item) => ({ value: item.id, label: item.label })), [items]);
  const selected = useMemo(() => items.map((item) => item.id), [items]);
  return (
    <FilterChips
      label={label}
      variant="applied"
      items={choices}
      value={selected}
      onValueChange={(next) => {
        const removed = items.find((item) => !next.includes(item.id));
        if (removed) onRemove(removed.id);
      }}
      removeLabel={
        removeLabel
          ? (item) => {
              const original = items.find((entry) => entry.id === item.value);
              return original ? removeLabel(original) : `Remove ${item.value}`;
            }
          : undefined
      }
      emptyFocusRef={emptyFocusRef}
    />
  );
}
