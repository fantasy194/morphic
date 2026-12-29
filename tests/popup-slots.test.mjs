import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Calendar, Dialog, Menu, Select, Tooltip } from '../dist/index.js';

function slot(markup, name) {
  const element = markup.match(new RegExp(`<[^>]+data-slot="${name}"[^>]*>`));
  assert.ok(element, `Missing ${name} slot`);
  return element[0];
}

test('select exposes its compact trigger while respecting consumer utility conflicts', () => {
  const markup = renderToStaticMarkup(
    createElement(Select, {
      label: 'Choice',
      items: [{ value: 'a', label: 'Alpha' }],
      size: 'compact',
      classNames: { root: 'consumer-field', trigger: 'mp:gap-[14px]' },
    }),
  );
  assert.match(slot(markup, 'select'), /consumer-field/);
  const trigger = slot(markup, 'select-trigger');
  assert.match(trigger, /mp:h-\[36px\]/);
  assert.match(trigger, /mp:gap-\[14px\]/);
  assert.doesNotMatch(trigger, /mp:gap-\[10px\]/);
  assert.match(markup, /Choice/);
});

test('inline calendar retains its semantic grid and forwards classes to date slots', () => {
  const markup = renderToStaticMarkup(
    createElement(Calendar, {
      label: 'Days',
      presentation: 'inline',
      value: '2024-02-29',
      now: () => new Date(2024, 1, 29),
      classNames: { grid: 'consumer-grid', day: 'consumer-day' },
    }),
  );
  assert.match(slot(markup, 'calendar-grid'), /consumer-grid/);
  assert.match(slot(markup, 'calendar-day'), /consumer-day/);
  assert.match(markup, /role="grid"/);
  assert.match(markup, /aria-current="date"/);
});

test('overlay triggers expose slots and tooltip composition preserves an existing slot', () => {
  const dialog = renderToStaticMarkup(
    createElement(Dialog, { trigger: 'Open', title: 'Title', classNames: { trigger: 'consumer-dialog' } }),
  );
  assert.match(slot(dialog, 'dialog-trigger'), /consumer-dialog/);
  const menu = renderToStaticMarkup(
    createElement(Menu, {
      label: 'Actions',
      items: [{ value: 'a', label: 'Alpha' }],
      classNames: { trigger: 'consumer-menu' },
    }),
  );
  assert.match(slot(menu, 'menu-trigger'), /consumer-menu/);
  const tooltip = renderToStaticMarkup(
    createElement(
      Tooltip,
      { content: 'Details', classNames: { trigger: 'consumer-tooltip' } },
      createElement('button', { 'data-slot': 'custom-action', className: 'consumer-trigger' }, 'Action'),
    ),
  );
  const trigger = slot(tooltip, 'custom-action');
  assert.match(trigger, /consumer-trigger/);
  assert.match(trigger, /consumer-tooltip/);
});
