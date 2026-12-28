import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button, Switch, Dialog, Tooltip } from '@fantasy194/morphic';

test('busy controls preserve their accessible value and name in server output', () => {
  const button = renderToStaticMarkup(createElement(Button, { loading: true }, 'Save draft'));
  assert.match(button, /disabled=""/);
  assert.match(button, /aria-busy="true"/);
  assert.match(button, />Save draft<\/span>/);
  const toggle = renderToStaticMarkup(createElement(Switch, { label: 'Sync', checked: true, loading: true }));
  assert.match(toggle, /aria-checked="true"/);
  assert.match(toggle, /aria-busy="true"/);
  assert.match(toggle, /disabled=""/);
});

test('closed triggerless dialog and tooltip render safely on the server', () => {
  const dialog = renderToStaticMarkup(createElement(Dialog, { title: 'Details', open: false }, 'Content'));
  assert.doesNotMatch(dialog, /<button/);
  const tooltip = renderToStaticMarkup(
    createElement(Tooltip, { content: 'More' }, createElement('button', null, 'Help')),
  );
  assert.match(tooltip, />Help<\/button>/);
});
