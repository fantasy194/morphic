import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SectionHeader } from '../dist/section-header.js';
import { attribute, contentsOf, elementWithClass } from './ssr-markup.mjs';

test('renders a real level-two heading and omits absent slots', () => {
  const html = renderToStaticMarkup(
    createElement(SectionHeader, { title: 'Notes', id: 'notes', className: 'local' }),
  );
  const header = elementWithClass(html, 'mp-section-header', 'header');
  assert.equal(header.index, 0);
  assert.equal(attribute(header, 'id'), 'notes');
  assert.ok(attribute(header, 'class').split(/\s+/).includes('local'));
  assert.equal(attribute(header, 'data-slot'), 'section-header');
  const title = elementWithClass(html, 'mp-section-header__title', 'h2');
  assert.equal(contentsOf(html, title), 'Notes');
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
  const title = elementWithClass(html, 'mp-section-header__title', 'h1');
  assert.equal(contentsOf(html, title), 'Workspace');
  assert.match(html, /<nav aria-label="Workspace navigation"><a href="#all">All<\/a><\/nav>/);
  assert.match(html, /<button type="button">Add draft<\/button>/);
  assert.match(html, />Overview<\/div>/);
  assert.match(html, />Three drafts<\/div>/);
  assert.ok(html.indexOf('<h1') < html.indexOf('<nav'));
  assert.ok(html.indexOf('<nav') < html.indexOf('<button'));
});
