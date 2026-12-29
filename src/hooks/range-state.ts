'use client';

import * as React from 'react';
import { useFormReset } from './form-state.js';

export interface RangeOptions {
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  form?: string;
  onValueChange?: (value: number) => void;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function decimalPlaces(number: number): number {
  if (!Number.isFinite(number)) return 0;
  const [digits, exponent = '0'] = String(number).toLowerCase().split('e');
  return Math.min(12, Math.max(0, (digits.split('.')[1]?.length ?? 0) - Number(exponent)));
}

/**
 * One value, form and reset contract for both appearances. The range follows
 * the native step lattice so the value reported by React and the input agree.
 */
export function useRangeState(options: RangeOptions, forwardedRef: React.ForwardedRef<HTMLInputElement>) {
  const { value, defaultValue, min = 0, max = 100, step = 1, form, onValueChange } = options;
  const low = Number.isFinite(min) ? min : 0;
  const high = Number.isFinite(max) ? Math.max(low, max) : Math.max(low, 100);
  const increment = Number.isFinite(step) && step > 0 ? step : 1;
  const precision = Math.max(decimalPlaces(low), decimalPlaces(increment));
  const normalize = (number: number) => {
    const raw = Number.isFinite(number) ? number : low + (high - low) / 2;
    if (low === high) return low;
    const lastStep = Math.max(0, Math.floor((high - low) / increment + 1e-9));
    const steps = clamp(Math.round((clamp(raw, low, high) - low) / increment), 0, lastStep);
    return clamp(Number((low + steps * increment).toFixed(precision)), low, high);
  };
  const initial = React.useRef(normalize(defaultValue ?? low + (high - low) / 2));
  const [uncontrolled, setUncontrolled] = React.useState(initial.current);
  const actual = normalize(value === undefined ? uncontrolled : value);
  const actualRef = React.useRef(actual);
  const requestedRef = React.useRef(actual);
  const root = React.useRef<HTMLDivElement>(null);
  const input = React.useRef<HTMLInputElement | null>(null);
  const resetGesture = React.useRef<() => void>(() => {});
  const restoreFocus = React.useRef(false);
  actualRef.current = actual;

  const setInput = React.useCallback(
    (node: HTMLInputElement | null) => {
      if (!node && input.current && input.current.ownerDocument.activeElement === input.current) {
        restoreFocus.current = true;
      }
      input.current = node;
      if (node && restoreFocus.current) {
        restoreFocus.current = false;
        node.focus({ preventScroll: true });
      }
      if (typeof forwardedRef === 'function') forwardedRef(node);
      else if (forwardedRef) forwardedRef.current = node;
    },
    [forwardedRef],
  );
  const update = (next: number) => {
    const accepted = normalize(next);
    requestedRef.current = accepted;
    if (Object.is(accepted, actualRef.current)) return accepted;
    if (value === undefined) {
      actualRef.current = accepted;
      setUncontrolled(accepted);
    }
    onValueChange?.(accepted);
    return accepted;
  };
  const resetValue = () => normalize(value === undefined ? initial.current : value);
  useFormReset(
    root,
    form,
    () => {
      const element = input.current;
      if (!element) return;
      const previous = element.value;
      element.defaultValue = String(resetValue());
      element.value = previous;
    },
    () => {
      const next = resetValue();
      if (value === undefined) setUncontrolled(next);
      if (input.current) input.current.value = String(next);
      actualRef.current = next;
      requestedRef.current = next;
      resetGesture.current();
    },
  );
  return {
    low,
    high,
    increment,
    precision,
    actual,
    actualRef,
    requestedRef,
    root,
    input,
    setInput,
    resetGesture,
    normalize,
    update,
  };
}

export type RangeState = ReturnType<typeof useRangeState>;
