import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SectionHeader } from '../dist/section-header.js';

test('renders a real level-two heading and omits absent slots', () => {
  const html = renderToStaticMarkup(
    createElement(SectionHeader, { title: 'Notes', id: 'notes', className: 'local' }),
  );
  assert.match(html, /^<header id="notes" class="mp-section-header local">/);
  assert.match(html, /<h2 class="mp-section-header__title">Notes<\/h2>/);
  for (const slot of ['description', 'navigation', 'context', 'actions']) {
    assert.doesNotMatch(html, new RegExp(`mp-section-header__${slot}`));
  }
});

test('preserves heading level, supplied navigation and independently focusable actions', () => {
  const html = renderToStaticMarkup(
    createElement(SectionHeader, {
      title: 'Workspace',
      headingLevel: 1,
      description: 'Overview',
      context: 'Three drafts',
      navigation: createElement(
        'nav',
        { 'aria-label': 'Workspace navigation' },
        createElement('a', { href: '#all' }, 'All'),
      ),
      actions: createElement('button', { type: 'button' }, 'Add draft'),
    }),
  );
  assert.match(html, /<h1 class="mp-section-header__title">Workspace<\/h1>/);
  assert.match(html, /<nav aria-label="Workspace navigation"><a href="#all">All<\/a><\/nav>/);
  assert.match(html, /<button type="button">Add draft<\/button>/);
  assert.match(html, />Overview<\/div>/);
  assert.match(html, />Three drafts<\/div>/);
  assert.ok(html.indexOf('<h1') < html.indexOf('<nav'));
  assert.ok(html.indexOf('<nav') < html.indexOf('<button'));
});
