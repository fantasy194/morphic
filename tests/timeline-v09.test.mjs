import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MorphicTimeline } from '../dist/index.js';

test('initial timeline SSR shows supplied events and expanded details without an entrance', () => {
  const markup = renderToStaticMarkup(
    React.createElement(MorphicTimeline, {
      label: 'Activity',
      expandedIds: ['review'],
      events: [
        {
          id: 'review',
          time: '10:30',
          dateTime: '2026-12-12T10:30:00',
          title: 'Review',
          details: 'Confirmed',
        },
        { id: 'start', time: '09:15', title: 'Started' },
      ],
    }),
  );
  assert.match(markup, /aria-label="Activity"/);
  assert.match(markup, /aria-expanded="true"/);
  assert.match(markup, /dateTime="2026-12-12T10:30:00"/i);
  assert.match(markup, />Confirmed<\/div>/);
  assert.doesNotMatch(markup, /data-moving|data-presence|translateY/);
});
