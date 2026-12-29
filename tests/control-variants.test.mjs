import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Accordion,
  Avatar,
  Button,
  Checkbox,
  GooeyTabs,
  Link,
  RadioGroup,
  SegmentedControl,
  Slider,
  Switch,
  buttonVariants,
} from '../dist/index.js';

const html = (Component, props = {}, children) =>
  renderToStaticMarkup(createElement(Component, props, children));

test('button recipe retains legacy options and exposes the new variants', () => {
  for (const variant of ['primary', 'secondary', 'ghost', 'outline', 'destructive']) {
    const recipe = buttonVariants({ variant, size: 'compact' });
    assert.ok(recipe.includes(`mp-button--${variant}`));
    assert.ok(recipe.includes('mp-button--compact'));
    const result = html(Button, { variant, size: 'compact' }, 'Action');
    assert.ok(result.includes(`mp-button--${variant}`));
    assert.match(result, /data-slot="button-surface"/);
    assert.match(result, /data-slot="button-content"/);
  }
  const override = html(Button, { className: 'custom mp:min-h-[52px]' }, 'Action');
  const button = override.slice(0, override.indexOf('>'));
  assert.match(button, /mp:min-h-\[52px\]/);
  assert.doesNotMatch(button, /mp:min-h-control/);
  assert.match(override, /custom/);
});

test('merging the selected type size preserves the line height of each control', () => {
  for (const size of ['sm', 'md', 'lg']) {
    assert.match(html(Avatar, { size, name: 'Ada' }), /mp:leading-none/);
  }
  for (const size of ['default', 'compact']) {
    const button = html(Button, { size }, 'Action');
    assert.match(button, /mp:leading-control/);
    assert.match(html(Switch, { label: 'Enabled', size }), /mp:leading-label/);
    const segments = html(SegmentedControl, { size, label: 'View', items: [{ value: 'a', label: 'A' }] });
    assert.match(segments, /mp:leading-control/);
  }
  const overridden = html(Button, { size: 'compact', className: 'mp:leading-copy' }, 'Action');
  assert.match(overridden, /mp:leading-copy/);
  assert.doesNotMatch(overridden, /mp:leading-control/);
});

test('button recipe works on a Link and a native element without a material child', () => {
  for (const variant of ['primary', 'secondary', 'ghost', 'outline', 'destructive']) {
    const recipe = buttonVariants({ variant, size: 'compact' });
    assert.doesNotMatch(recipe, /:has\(/);
    const link = html(Link, { href: '#details', className: recipe }, 'Details');
    assert.match(link, /^<a /);
    assert.match(link, /href="#details"/);
    assert.match(link, /data-slot="link"/);
    assert.ok(link.includes(`mp-button--${variant}`));
    assert.doesNotMatch(link, /data-slot="button-surface"/);
    assert.match(link, />Details<\/a>$/);
  }
  const overrideLink = html(
    Link,
    { href: '#details', className: `${buttonVariants()} mp:bg-secondary` },
    'Details',
  );
  assert.match(overrideLink, /mp:bg-secondary/);
  assert.doesNotMatch(overrideLink, /mp:bg-primary/);
  const overrideButton = html(
    Button,
    { className: 'mp:[&_[data-slot=button-surface]]:bg-secondary' },
    'Save',
  );
  assert.match(overrideButton, /button-surface\]\]:bg-secondary/);
  assert.doesNotMatch(overrideButton, /button-surface\]\]:bg-primary/);
  const icon = buttonVariants({ size: 'compact', icon: true });
  assert.match(icon, /mp:w-control-sm/);
  assert.doesNotMatch(icon, /mp:w-control(?!-sm)/);
  assert.doesNotMatch(icon, /mp:px-3/);
  const native = html(
    'button',
    { type: 'button', className: buttonVariants({ variant: 'outline' }) },
    'Apply',
  );
  assert.match(native, /^<button type="button"/);
  assert.match(native, /mp-button--outline/);
});

test('destructive buttons keep a stable surface and custom composed slots survive', () => {
  const result = html(
    Button,
    { variant: 'destructive', magnetic: true, 'data-slot': 'dialog-action' },
    'Delete',
  );
  assert.match(result, /data-slot="dialog-action"/);
  assert.match(result, /data-destructive=""/);
  assert.match(result, /data-mp-feedback="off"/);
  assert.match(result, /transform:translate\(0px, 0px\)/);
  assert.doesNotMatch(result, /scale\(calc/);
  assert.match(
    html(Link, { href: '#section', 'data-slot': 'navigation-link' }, 'Open'),
    /data-slot="navigation-link"/,
  );
});

test('compact choice controls preserve their semantic state and expose their slots', () => {
  const compactSwitch = html(Switch, {
    label: 'Enabled',
    size: 'compact',
    defaultChecked: true,
    name: 'enabled',
  });
  assert.match(compactSwitch, /data-slot="switch"/);
  assert.match(compactSwitch, /data-slot="switch-thumb"/);
  assert.match(compactSwitch, /--mp-switch-track-width:32px/);
  assert.match(compactSwitch, /--mp-switch-track-height:18px/);
  assert.match(compactSwitch, /translate\(14px, 0px\)/);
  assert.match(compactSwitch, /aria-checked="true"/);
  const checkbox = html(Checkbox, { label: 'Select', size: 'compact', checked: 'mixed' });
  assert.match(checkbox, /data-slot="checkbox"/);
  assert.match(checkbox, /aria-checked="mixed"/);
  const items = [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
  ];
  for (const Component of [RadioGroup, SegmentedControl]) {
    const group = html(Component, { label: 'View', items, size: 'compact', defaultValue: 'b' });
    assert.equal((group.match(/role="radio"/g) ?? []).length, 2);
    assert.equal((group.match(/aria-checked="true"/g) ?? []).length, 1);
    assert.match(group, /data-slot="(?:radio-group|segmented-control)"/);
  }
});

test('other controls retain their interactive elements and semantic slots', () => {
  const slider = html(Slider, { label: 'Amount' });
  assert.match(slider, /data-slot="slider-input"/);
  assert.match(slider, /type="range"/);
  assert.match(
    html(Accordion, { items: [{ value: 'a', title: 'Details', content: 'Text' }] }),
    /data-slot="accordion-trigger"/,
  );
  assert.match(
    html(GooeyTabs, { label: 'Views', items: [{ value: 'a', label: 'A', content: 'Text' }] }),
    /data-slot="tabs-trigger"/,
  );
});
