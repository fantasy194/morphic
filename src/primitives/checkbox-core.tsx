'use client';

import * as React from 'react';
import { useFormReset } from '../hooks/form-state.js';
import { useSpring } from '../motion/provider.js';
import { Icon } from './icon.js';

/** A checkbox can also describe the selection of part of a group. */
export type CheckboxValue = boolean | 'mixed';

/**
 * State and form reset are shared by the full-size Base UI control and the
 * native table control. The host remains authoritative when it supplies checked.
 */
export function useCheckboxState(
  root: React.RefObject<HTMLElement | null>,
  options: {
    checked?: CheckboxValue;
    defaultChecked?: boolean;
    indeterminate?: boolean;
    form?: string;
    onCheckedChange?: (checked: boolean) => void;
  },
) {
  const { checked, defaultChecked, indeterminate = false, form, onCheckedChange } = options;
  const initial = React.useRef(Boolean(defaultChecked));
  const [internal, setInternal] = React.useState(initial.current);
  const selected = checked === undefined ? internal : checked === true;
  const mixed = checked === 'mixed' || indeterminate;

  useFormReset(
    root,
    form,
    () => {
      const input = root.current?.querySelector<HTMLInputElement>('input[type="checkbox"]');
      if (!input) return;
      const previous = input.checked;
      input.defaultChecked = checked === undefined ? initial.current : checked === true;
      input.checked = previous;
    },
    () => {
      const next = checked === undefined ? initial.current : checked === true;
      if (checked === undefined) setInternal(next);
      const input = root.current?.querySelector<HTMLInputElement>('input[type="checkbox"]');
      if (input) {
        input.checked = next;
        input.indeterminate = mixed;
      }
    },
  );

  function request(next: boolean) {
    if (checked === undefined) setInternal(next);
    onCheckedChange?.(next);
  }

  return { selected, mixed, request };
}

/** The check and mixed mark use the same spring in either presentation. */
export function CheckboxGlyph({ selected, mixed }: { selected: boolean; mixed: boolean }) {
  const progress = useSpring(selected || mixed ? 1 : 0);
  return (
    <Icon
      name={mixed ? 'minus' : 'check'}
      size={14}
      strokeWidth={2.7}
      style={{ opacity: Math.max(0, Math.min(1, progress)), transform: `scale(${Math.max(0, progress)})` }}
    />
  );
}
