import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SourceToast } from '../dist/source-toast.js';

test('stack mode renders confirmed items and source semantics without a browser', () => {
  const markup = renderToStaticMarkup(
    createElement(SourceToast, {
      items: [
        { id: 'a', title: 'Review notes', description: 'Today' },
        { id: 'b', title: 'Plan & prepare', tone: 'warning' },
      ],
      onDismiss() {},
      label: 'Reminders',
    }),
  );
  assert.match(markup, /data-visible-count="2"/);
  assert.match(markup, /aria-label="Reminders"/);
  assert.match(markup, /Review notes/);
  assert.match(markup, /Plan &amp; prepare/);
  assert.match(markup, /aria-expanded="true"/);
});

test('an empty source only advertises an action when the host supplies one', () => {
  const passive = renderToStaticMarkup(createElement(SourceToast, { items: [], onDismiss() {} }));
  const active = renderToStaticMarkup(
    createElement(SourceToast, {
      items: [],
      onDismiss() {},
      onSourcePress() {},
      sourceLabel: 'Add reminder',
    }),
  );
  assert.match(passive, /aria-disabled="true"/);
  assert.doesNotMatch(active, /aria-disabled="true"/);
  assert.match(active, /aria-label="Add reminder"/);
});

test('the existing single-notification props still render', () => {
  const markup = renderToStaticMarkup(
    createElement(SourceToast, {
      title: 'A single reminder',
      defaultOpen: true,
      sourceLabel: 'Open',
      dismissLabel: 'Close',
    }),
  );
  assert.match(markup, /A single reminder/);
  assert.match(markup, /aria-label="Close"/);
  assert.match(markup, /aria-expanded="true"/);
});
