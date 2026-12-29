import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const dist = process.env.MORPHIC_TEST_DIST
  ? pathToFileURL(resolve(process.env.MORPHIC_TEST_DIST) + sep)
  : new URL('../dist/', import.meta.url);
const { Surface } = await import(new URL('surface.js', dist));
const { Avatar } = await import(new URL('avatar.js', dist));
const { Badge } = await import(new URL('badge.js', dist));
const { ScrollArea } = await import(new URL('scroll-area.js', dist));
const { SplitPane } = await import(new URL('split-pane.js', dist));
const { SectionHeader } = await import(new URL('section-header.js', dist));
const { CodeBlock } = await import(new URL('code-block.js', dist));

const render = (component, props, ...children) =>
  renderToStaticMarkup(createElement(component, props, ...children));
const slot = (html, name) => {
  const tag = html.match(new RegExp(`<[^>]*data-slot="${name}"[^>]*>`))?.[0];
  assert.ok(tag, `missing ${name} slot`);
  return tag;
};

test('surface utilities can be overridden without discarding legacy hooks or caller slots', () => {
  const html = render(Surface, { tone: 'accent', className: 'mp:bg-card external' }, 'Body');
  const root = slot(html, 'surface');
  assert.match(root, /mp-surface--accent/);
  assert.match(root, /mp:bg-card/);
  assert.doesNotMatch(root, /mp:bg-accent/);
  assert.match(root, /external/);
  const composed = render(Surface, { 'data-slot': 'host-surface' });
  slot(composed, 'host-surface');
});

test('identity and feedback expose stable slots while retaining their accessible meaning', () => {
  const avatar = render(Avatar, { name: 'Alder', label: 'Alder', size: 'sm' });
  const image = slot(avatar, 'avatar-image');
  assert.match(image, /mp:w-\[24px\]/);
  assert.match(image, /aria-hidden="true"/);
  assert.match(avatar, /data-state="fallback"/);
  slot(avatar, 'avatar-label');
  const badge = render(Badge, { tone: 'accent', dot: true, count: 120, maxCount: 99 }, 'Alerts');
  assert.match(slot(badge, 'badge'), /mp-badge--accent/);
  assert.match(slot(badge, 'badge-dot'), /aria-hidden="true"/);
  slot(badge, 'badge-count');
  assert.match(badge, /120<\/span>/);
});

test('workspace and reading slots preserve native semantics and allow composed viewport slots', () => {
  const scroll = render(ScrollArea, {
    label: 'Updates',
    header: 'Heading',
    viewportProps: { 'data-slot': 'host-viewport' },
    children: 'Body',
  });
  assert.match(slot(scroll, 'host-viewport'), /role="region" aria-label="Updates" tabindex="0"/);
  slot(scroll, 'scroll-area-header');
  const split = render(SplitPane, { label: 'List', primary: 'List', secondary: 'Detail' });
  assert.match(slot(split, 'split-pane-handle'), /role="separator"/);
  slot(split, 'split-pane-primary');
  const heading = render(SectionHeader, { title: 'Workspace', headingLevel: 1 });
  assert.match(slot(heading, 'section-header-title'), /^<h1\b/);
  const code = render(CodeBlock, { code: '<b>text</b>', syntax: 'text' });
  slot(code, 'code-block-code');
  assert.match(code, /&lt;b&gt;text&lt;\/b&gt;/);
  assert.doesNotMatch(code, /<b>/);
});
