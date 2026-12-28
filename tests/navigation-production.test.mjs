import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LiquidTransition, MorphicTimeline } from '../dist/index.js';

test('step completion is present in initial server markup and may be non-sequential', () => {
  const markup = renderToStaticMarkup(
    React.createElement(LiquidTransition, {
      steps: ['Details', 'Review', 'Assets'],
      active: 1,
      completed: [2],
      completedLabel: 'Done',
    }),
  );
  assert.match(markup, /aria-current="step"[^>]*>Review/);
  assert.match(markup, /Assets<span class="mp-liquid-sr-only"> Done<\/span>/);
  assert.doesNotMatch(markup, /Details<span class="mp-liquid-sr-only"> Done<\/span>/);
});

test('timeline initial expansion and machine-readable times are rendered on the server', () => {
  const markup = renderToStaticMarkup(
    React.createElement(MorphicTimeline, {
      label: 'Events',
      expandedIds: ['review'],
      events: [
        {
          id: 'review',
          time: '10:30',
          dateTime: '2026-12-12T10:30:00',
          title: 'Review',
          details: 'Confirmed',
        },
      ],
    }),
  );
  assert.match(markup, /datetime="2026-12-12T10:30:00"/i);
  assert.match(markup, /aria-expanded="true"/);
  assert.match(markup, />Confirmed<\/div>/);
});
