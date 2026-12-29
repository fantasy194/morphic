import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';

const base = process.env.MORPHIC_TEST_DIST
  ? pathToFileURL(resolve(process.env.MORPHIC_TEST_DIST) + sep)
  : new URL('../dist/', import.meta.url);
const { ScrollArea, ScrollEdges, SplitPane } = await import(new URL('index.js', base));
const render = (component, props) => renderToString(createElement(component, props));

test('the scroll area renders a labelled native keyboard viewport with separate sticky slots', () => {
  const html = render(ScrollArea, { label: 'Updates', header: 'Heading', footer: 'End', children: 'Body' });
  assert.match(html, /role="region" aria-label="Updates" tabindex="0"/);
  const list = render(ScrollArea, { label: 'Links', viewportProps: { tabIndex: -1 } });
  assert.match(list, /role="region" aria-label="Links" tabindex="-1"/);
  assert.match(html, /mp-scroll-area__header[^>]*>Heading/);
  assert.match(html, /mp-scroll-area__body[^>]*>Body/);
  assert.match(html, /mp-scroll-area__footer[^>]*>End/);
  assert.equal((html.match(/data-visible="false"/g) ?? []).length, 4);
  const external = render(ScrollEdges, { viewport: null });
  assert.match(external, /aria-hidden="true"/);
  assert.equal((external.match(/data-visible="false"/g) ?? []).length, 4);
});

test('outlined frames preserve their corner geometry on the first render without changing the default', () => {
  const scroll = render(ScrollArea, { label: 'Updates', bordered: true, radius: 18 });
  assert.match(scroll, /data-mp-bordered=""/);
  assert.match(scroll, /--mp-frame-radius:18px/);
  assert.match(scroll, /--mp-corner-k:/);
  assert.doesNotMatch(scroll, /\s(?:bordered|radius)=/);
  const plainScroll = render(ScrollArea, { label: 'Unframed' });
  assert.doesNotMatch(plainScroll, /data-mp-bordered/);
  const split = render(SplitPane, {
    label: 'List',
    primary: 'First',
    secondary: 'Second',
    bordered: true,
    radius: 18,
  });
  assert.match(split, /data-mp-bordered=""/);
  assert.match(split, /--mp-frame-radius:18px/);
  assert.match(split, /--mp-corner-k:/);
  assert.doesNotMatch(split, /\s(?:bordered|radius)=/);
  const fallback = render(SplitPane, { label: 'List', primary: 'First', bordered: true, radius: NaN });
  assert.match(fallback, /--mp-frame-radius:16px/);
  const plainSplit = render(SplitPane, { label: 'List', primary: 'First' });
  assert.doesNotMatch(plainSplit, /data-mp-bordered/);
});

test('the separator exposes bounded finite values and describes the primary pane', () => {
  const html = render(SplitPane, {
    label: 'List',
    primary: 'List contents',
    secondary: 'Detail',
    size: 180,
    minSize: 20,
    maxSize: 80,
  });
  assert.match(html, /role="separator"[^>]+aria-label="List"/);
  assert.match(html, /aria-orientation="vertical"/);
  assert.match(html, /aria-valuemin="20"[^>]+aria-valuemax="80"[^>]+aria-valuenow="80"/);
  const controlled = html.match(/aria-controls="([^"]+)"/)?.[1];
  assert.ok(controlled);
  assert.ok(html.includes(`id="${controlled}"`));
  const invalid = render(SplitPane, {
    label: 'Top',
    primary: 'Top',
    secondary: 'Bottom',
    orientation: 'vertical',
    size: NaN,
    defaultSize: 45,
    minSize: NaN,
    maxSize: Infinity,
  });
  assert.match(invalid, /aria-orientation="horizontal"/);
  assert.match(invalid, /aria-valuenow="45"/);
  assert.doesNotMatch(invalid, /NaN|Infinity/);
});

test('closing detail removes its separator, while a zero-size pane is hidden', () => {
  const closed = render(SplitPane, { label: 'List', primary: 'List', secondary: null });
  assert.doesNotMatch(closed, /role="separator"/);
  const collapsed = render(SplitPane, {
    label: 'List',
    primary: 'List',
    secondary: 'Detail',
    size: 0,
    minSize: 0,
    maxSize: 100,
  });
  assert.match(collapsed, /id="[^"]+"[^>]+hidden=""[^>]+class="mp-split-pane__pane(?: [^"]*)?"/);
  assert.match(collapsed, /aria-valuenow="0"/);
  const retained = render(SplitPane, {
    label: 'List',
    primary: 'List',
    secondary: 'Saved draft',
    secondaryOpen: false,
    secondaryProps: { id: 'detail-region' },
  });
  assert.match(retained, /role="separator"[^>]+aria-hidden="true"/);
  assert.match(retained, /id="detail-region" hidden=""[^>]*>Saved draft/);
});
