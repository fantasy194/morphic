'use client';

import * as React from 'react';

// Base UI projects state into a hidden form input. Restore the semantic state
// as well when a native form reset occurs, including forms linked by id.
export function useFormReset(
  anchor: React.RefObject<HTMLElement | null>,
  formId: string | undefined,
  prepare: () => void,
  reset: () => void,
) {
  const latestReset = React.useRef(reset);
  const latestPrepare = React.useRef(prepare);
  latestReset.current = reset;
  latestPrepare.current = prepare;
  React.useEffect(() => {
    const form = formId ? document.getElementById(formId) : anchor.current?.closest('form');
    if (!form || form.tagName !== 'FORM') return;
    let active = true;
    const pending = new Set<number>();
    const handleReset = (event: Event) => {
      // Set the native default before the browser performs the reset, keeping
      // a synchronous new FormData(form) consistent with controlled values.
      latestPrepare.current();
      // The reset event is cancelable, and its default action runs after it is
      // dispatched. Keep controlled values authoritative after that action.
      // A microtask may run between event listeners and the native reset, so
      // defer to a new task and then reconcile the semantic and form values.
      const timer = window.setTimeout(() => {
        pending.delete(timer);
        if (active && !event.defaultPrevented) latestReset.current();
      }, 0);
      pending.add(timer);
    };
    form.addEventListener('reset', handleReset);
    return () => {
      active = false;
      pending.forEach((timer) => window.clearTimeout(timer));
      form.removeEventListener('reset', handleReset);
    };
  }, [anchor, formId]);
}

// Both a segmented field and a traditional radio list submit one value.
export function useRadioState(
  value: string | null | undefined,
  defaultValue: string | null | undefined,
  onValueChange: ((value: string) => void) | undefined,
  form?: string,
) {
  const groupRef = React.useRef<HTMLDivElement>(null);
  const initial = React.useRef(defaultValue ?? null);
  const [uncontrolled, setUncontrolled] = React.useState<string | null>(initial.current);
  const actualValue = value === undefined ? uncontrolled : value;
  useFormReset(
    groupRef,
    form,
    () => {
      const target = value === undefined ? initial.current : value;
      const inputs = Array.from(
        groupRef.current?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? [],
      );
      const previous = inputs.map((input) => input.checked);
      inputs.forEach((input) => {
        input.defaultChecked = input.value === target;
      });
      inputs.forEach((input, index) => {
        input.checked = previous[index];
      });
    },
    () => {
      const next = value === undefined ? initial.current : value;
      if (value === undefined) setUncontrolled(next);
      groupRef.current?.querySelectorAll<HTMLInputElement>('input[type="radio"]').forEach((input) => {
        input.checked = input.value === next;
      });
    },
  );

  function select(selected: string) {
    if (value === undefined) setUncontrolled(selected);
    onValueChange?.(selected);
  }
  return { groupRef, actualValue, select };
}
