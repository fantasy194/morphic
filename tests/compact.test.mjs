import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Input, RadioGroup, SegmentedControl, Switch } from '@fantasy194/morphic';

function html(Component, props) {
  return renderToStaticMarkup(createElement(Component, { label: 'Example', ...props }));
}

test('compact input keeps the native size and paints the correct first frame before hydration', () => {
  for (const type of ['text', 'search', 'password']) {
    const field = html(Input, {
      type,
      size: 18,
      density: 'compact',
      clearable: true,
      defaultValue: 'Sample',
    });
    assert.match(field, /viewBox="0 0 320 32"/);
    assert.match(field, /<input [^>]*size="18"/);
    assert.doesNotMatch(field, /<input [^>]*density=/);
    assert.match(field, /data-mp-action-width="32\.00"/);
    assert.match(field, /--mp-input-size:32px/);
  }
  const standard = html(Input, { size: 18 });
  assert.match(standard, /viewBox="0 0 320 48"/);
  assert.doesNotMatch(standard, /data-density="compact"/);
});

test('switch sizes have matching initial geometry and native control state', () => {
  for (const [size, width, height, distance] of [
    ['default', 48, 28, 20],
    ['compact', 32, 18, 14],
  ]) {
    const field = html(Switch, { size, name: 'enabled', defaultChecked: true });
    assert.ok(field.includes('--mp-switch-track-width:' + width + 'px'));
    assert.ok(field.includes('--mp-switch-track-height:' + height + 'px'));
    assert.ok(field.includes('translate(' + distance + 'px, 0px)'));
    assert.match(field, /aria-checked="true"/);
    assert.match(field, /name="enabled"/);
    assert.doesNotMatch(field, / size="(compact|default)"/);
  }
});

test('segmented density keeps a single radio group and skips disabled initial choices', () => {
  const items = [
    { value: 'a', label: 'A', disabled: true },
    { value: 'b', label: 'B' },
  ];
  const field = html(SegmentedControl, { size: 'compact', name: 'view', items });
  assert.match(field, /mp-segments--compact/);
  assert.equal(field.match(/role="radiogroup"/g)?.length, 1);
  assert.match(field, /name="view"/);
  assert.match(field, /value="b"/);
  assert.doesNotMatch(field, / size="compact"/);
  assert.doesNotMatch(html(SegmentedControl, { items }), /mp-segments--compact/);
  for (const segmented of [true, false]) {
    const group = html(RadioGroup, { size: 'compact', segmented, items, defaultValue: 'b' });
    assert.match(group, segmented ? /mp-segments--compact/ : /mp-radio-group--compact/);
    assert.equal(group.match(/aria-checked="true"/g)?.length, 1);
    assert.equal(group.match(/role="radio"/g)?.length, 2);
  }
});
