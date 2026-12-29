import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Badge, BadgeAnchor } from '../dist/badge.js';
import { Skeleton, SkeletonGroup } from '../dist/skeleton.js';
import { ToastViewport } from '../dist/toast.js';
import { attribute, contentsOf, elementWithClass } from './ssr-markup.mjs';

test('a capped badge exposes the real count and keeps decorative marks hidden', () => {
  const markup = renderToStaticMarkup(
    createElement(Badge, { count: 125, maxCount: 99, dot: true }, 'Messages'),
  );
  const count = elementWithClass(markup, 'mp-badge__count');
  assert.equal(attribute(count, 'aria-hidden'), 'true');
  const countBody = contentsOf(markup, count);
  const rolling = elementWithClass(countBody, 'mp-rolling-number');
  assert.equal(rolling.index, 0, 'the rolling number is the first child of the decorative count');
  const capped = elementWithClass(countBody, 'mp-rolling-sr');
  assert.equal(contentsOf(countBody, capped), '99+');
  const accessible = elementWithClass(markup, 'mp-badge__sr');
  assert.equal(contentsOf(markup, accessible), ' 125');
  const dot = elementWithClass(markup, 'mp-badge__dot');
  assert.equal(attribute(dot, 'aria-hidden'), 'true');
  const zero = renderToStaticMarkup(createElement(Badge, { count: 0 }));
  assert.equal(contentsOf(zero, elementWithClass(zero, 'mp-badge__sr')), '0');
  assert.doesNotMatch(renderToStaticMarkup(createElement(Badge, { count: Number.NaN })), /mp-badge__count/);
});

test('corner composition keeps its content and indicator as separate descendants', () => {
  const markup = renderToStaticMarkup(
    createElement(
      BadgeAnchor,
      {
        badge: createElement(Badge, { count: 3 }),
        placement: 'bottom-start',
      },
      createElement('button', null, 'Inbox'),
    ),
  );
  const anchor = elementWithClass(markup, 'mp-badge-anchor');
  const body = contentsOf(markup, anchor);
  assert.match(body, /^<button>Inbox<\/button>/);
  const indicator = elementWithClass(body, 'mp-badge-anchor__badge');
  assert.ok(attribute(indicator, 'class').split(/\s+/).includes('mp-badge-anchor__badge--bottom-start'));
  const indicatorBody = contentsOf(body, indicator);
  assert.equal(contentsOf(indicatorBody, elementWithClass(indicatorBody, 'mp-badge__sr')), '3');
});

test('a skeleton group has one announcement and decorative placeholders', () => {
  const markup = renderToStaticMarkup(
    createElement(
      SkeletonGroup,
      { label: 'Loading cards' },
      createElement(Skeleton, { shape: 'circle' }),
      createElement(Skeleton, { shape: 'rect' }),
    ),
  );
  assert.equal((markup.match(/role="status"/g) ?? []).length, 1);
  assert.match(markup, /Loading cards/);
  assert.equal((markup.match(/aria-hidden="true"/g) ?? []).length, 3);
});

test('the controlled toast viewport can render on the server without document', () => {
  const markup = renderToStaticMarkup(createElement(ToastViewport, { items: [], onDismiss() {} }));
  assert.match(markup, /aria-hidden="true"/);
  assert.doesNotMatch(markup, /role="alert"/);
});
