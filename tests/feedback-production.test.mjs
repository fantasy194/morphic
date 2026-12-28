import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Badge, BadgeAnchor } from '../dist/badge.js';
import { Skeleton, SkeletonGroup } from '../dist/skeleton.js';
import { ToastViewport } from '../dist/toast.js';

test('a capped badge exposes the real count and keeps decorative marks hidden', () => {
  const markup = renderToStaticMarkup(
    createElement(Badge, { count: 125, maxCount: 99, dot: true }, 'Messages'),
  );
  assert.match(markup, /mp-badge__count" aria-hidden="true"><span class="mp-rolling-number">/);
  assert.match(markup, /mp-rolling-sr">99\+<\/span>/);
  assert.match(markup, /mp-badge__sr"> 125<\/span>/);
  assert.match(markup, /mp-badge__dot" aria-hidden="true"/);
  assert.match(renderToStaticMarkup(createElement(Badge, { count: 0 })), /mp-badge__sr">0<\/span>/);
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
  assert.match(markup, /<button>Inbox<\/button>/);
  assert.match(markup, /mp-badge-anchor__badge--bottom-start/);
  assert.match(markup, /mp-badge__sr">3<\/span>/);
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
