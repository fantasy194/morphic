import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Composer,
  FilterChips,
  LiquidTokens,
  LiquidTransition,
  MagneticStepper,
  MotionProvider,
  RollingNumber,
  SharedElement,
  TextTransition,
} from '../dist/index.js';

const render = (node) => renderToStaticMarkup(h(MotionProvider, { reducedMotion: true }, node));
const tagWithSlot = (markup, slot) => markup.match(new RegExp(`<[^>]+data-slot="${slot}"[^>]*>`))?.[0] ?? '';

test('filter variants retain their distinct action semantics and stable slots', () => {
  const common = { label: 'Filters', items: [{ value: 'email', label: 'Email' }], value: ['email'] };
  const toggles = render(h(FilterChips, common));
  assert.match(tagWithSlot(toggles, 'filter-chips'), /role="group"/);
  assert.match(tagWithSlot(toggles, 'filter-chip'), /aria-pressed="true"/);

  const applied = render(h(FilterChips, { ...common, variant: 'applied' }));
  assert.match(tagWithSlot(applied, 'filter-chips'), /role="group"/);
  assert.match(tagWithSlot(applied, 'filter-chip-remove'), /aria-label="Remove Email"/);
});

test('editable controls expose slots while preserving native semantics and custom input markers', () => {
  const tokens = render(
    h(LiquidTokens, { label: 'Tags', value: ['alpha'], className: 'mp:w-[320px] user-class' }),
  );
  const tokenRoot = tagWithSlot(tokens, 'liquid-tokens');
  assert.match(tokenRoot, /mp:w-\[320px\]/);
  assert.doesNotMatch(tokenRoot, /mp:w-full/);
  assert.match(tokenRoot, /user-class/);
  assert.match(tagWithSlot(tokens, 'liquid-token-remove'), /aria-label="Remove alpha"/);
  assert.match(tagWithSlot(tokens, 'liquid-tokens-input'), /<input/);

  const composer = render(h(Composer, { label: 'Message', onSend: () => {}, 'data-slot': 'host-editor' }));
  assert.match(tagWithSlot(composer, 'composer'), /<div/);
  assert.match(tagWithSlot(composer, 'host-editor'), /<textarea/);

  const stepper = render(h(MagneticStepper, { label: 'Quantity', value: 2, 'data-slot': 'host-spinbutton' }));
  assert.match(tagWithSlot(stepper, 'host-spinbutton'), /role="spinbutton"/);
  assert.match(tagWithSlot(stepper, 'magnetic-stepper-increase'), /<button/);
  assert.match(tagWithSlot(stepper, 'magnetic-stepper-decrease'), /<button/);
});

test('shared visuals preserve caller slot markers and confirmed transition state', () => {
  for (const node of [
    h(SharedElement, { layoutId: 'sample', 'data-slot': 'host-shared' }, 'Shared'),
    h(TextTransition, { 'data-slot': 'host-text' }, 'Ready'),
    h(RollingNumber, { value: 12, 'data-slot': 'host-number' }),
  ]) {
    assert.match(render(node), /data-slot="host-/);
  }
  const progress = render(h(LiquidTransition, { steps: ['First', 'Second'], active: 1 }));
  assert.match(tagWithSlot(progress, 'liquid-transition'), /<div/);
  assert.equal((progress.match(/aria-current="step"/g) ?? []).length, 1);
});
