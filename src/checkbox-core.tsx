'use client';

import * as React from 'react';
import { useFormReset } from './form-state.js';
import { useSpring } from './motion.js';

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
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      aria-hidden="true"
      focusable="false"
      style={{ opacity: Math.max(0, Math.min(1, progress)), transform: `scale(${Math.max(0, progress)})` }}
    >
      <path
        d={mixed ? 'M3.5 8h9' : 'M3.2 8.1 6.5 11.1 12.8 4.8'}
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
