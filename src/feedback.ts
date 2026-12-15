import type * as React from 'react';

/*
 * A role-backed span has no browser :active state for Space. Project the
 * transient keyboard press onto that target without changing its semantics.
 * Each component installs these capture handlers locally; there is no document
 * listener and no work while idle.
 */
const targetSelector = [
  '.mp-checkbox__root',
  '.mp-radio__root',
  '.mp-switch__root',
  '.mp-segment',
  '.mp-tab',
  '.mp-filter-chip',
  '.mp-select-trigger',
  '.mp-select-item',
  '.mp-menu-item',
  '.mp-overlay-trigger',
  '.mp-overlay-close',
  '.mp-radial-trigger',
  '.mp-radial-item',
  '.mp-composer__attach',
  '.mp-composer__action',
  '.mp-source-toast-button',
  '.mp-accordion__trigger',
  '.mp-liquid-slider-stop',
  '.mp-liquid-drag-hit',
  '.mp-feedback-target',
  '.mp-data-button',
  '.mp-data-page',
  '.mp-table-column-grip',
  '.mp-table-column-options',
  '.mp-table-column-move',
  '.mp-table-column-done',
  '.mp-condition button',
  '.mp-data-checkbox__input',
  '.mp-data-dock__action',
  '.mp-data-dock__clear',
  '.mp-data-cell__action',
  '.mp-ai-composer__suggestion',
].join(',');

function target(event: React.SyntheticEvent<HTMLElement>): HTMLElement | null {
  const origin = event.target;
  if (origin instanceof HTMLElement && origin.isContentEditable) return null;
  if (origin instanceof HTMLTextAreaElement) return null;
  if (
    origin instanceof HTMLInputElement &&
    !['button', 'checkbox', 'radio', 'reset', 'submit'].includes(origin.type)
  )
    return null;
  const element = origin instanceof Element ? origin.closest<HTMLElement>(targetSelector) : null;
  return element && event.currentTarget.contains(element) ? element : null;
}

function enabled(element: HTMLElement): boolean {
  return (
    !element.matches(
      ':disabled, [disabled], [aria-disabled="true"], [data-disabled], [data-mp-feedback="off"]',
    ) && !element.closest('.mp-control--disabled, [inert]')
  );
}

function down(event: React.KeyboardEvent<HTMLElement>) {
  if (event.nativeEvent.isComposing || event.defaultPrevented) return;
  const element = target(event);
  if (!element) return;
  if (element.matches('input[type="checkbox"]') && event.key === 'Enter') return;
  if (event.key === 'Escape') element.removeAttribute('data-mp-feedback-pressed');
  else if ((event.key === ' ' || event.key === 'Enter') && enabled(element)) {
    element.setAttribute('data-mp-feedback-pressed', '');
  }
}

function up(event: React.KeyboardEvent<HTMLElement>) {
  if (event.key === ' ' || event.key === 'Enter' || event.key === 'Escape')
    target(event)?.removeAttribute('data-mp-feedback-pressed');
}

function blur(event: React.FocusEvent<HTMLElement>) {
  target(event)?.removeAttribute('data-mp-feedback-pressed');
}

export const feedbackKeyboard = { onKeyDownCapture: down, onKeyUpCapture: up, onBlurCapture: blur };
