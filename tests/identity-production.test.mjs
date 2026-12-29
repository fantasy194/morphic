import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Avatar } from '../dist/avatar.js';
import { CodeBlock } from '../dist/code-block.js';
import { attribute, contentsOf, elementsWithClass, elementWithClass } from './ssr-markup.mjs';

const decode = (value) =>
  value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&amp;', '&');

const codeHtml = (markup) => {
  const html = markup.match(/<code\b[^>]*>(.*?)<\/code>/s)?.[1];
  assert.notEqual(html, undefined);
  return html;
};
const codeText = (markup) => decode(codeHtml(markup).replace(/<\/?span(?: [^>]*)?>/g, ''));

test('avatar exposes one identity and an initial without a network lookup', () => {
  const bare = renderToStaticMarkup(createElement(Avatar, { name: '林' }));
  const fallback = elementWithClass(bare, 'mp-avatar__image');
  assert.equal(attribute(fallback, 'role'), 'img');
  assert.equal(attribute(fallback, 'aria-label'), '林');
  assert.equal(attribute(fallback, 'data-state'), 'fallback');
  const fallbackBody = contentsOf(bare, fallback);
  const initial = fallbackBody.match(/^<(span)\b[^>]*>/);
  assert.ok(initial);
  assert.equal(attribute(initial, 'aria-hidden'), 'true');
  assert.equal(contentsOf(fallbackBody, initial), '林');
  assert.equal(fallbackBody.slice(initial[0].length), '林</span>');
  assert.doesNotMatch(bare, /<img/);

  const labelled = renderToStaticMarkup(
    createElement(Avatar, {
      name: 'Alder',
      src: 'data:image/png;base64,AA==',
      label: 'Alder',
      secondary: 'Creative team',
      trailing: createElement('button', { type: 'button' }, 'Details'),
    }),
  );
  const image = elementWithClass(labelled, 'mp-avatar__image');
  assert.equal(attribute(image, 'aria-hidden'), 'true');
  assert.equal(attribute(image, 'data-state'), 'loading');
  assert.match(labelled, />Alder<\/span>/);
  assert.match(labelled, />Creative team<\/span>/);
  assert.match(labelled, /<button type="button">Details<\/button>/);
});

test('JSON and plain text preserve exact characters and never render supplied markup', () => {
  const source = '{\n "k\\\"ey": "<img src=x>",\n "n": -12.5e+2, "ok": true, "x": null\n}';
  const json = renderToStaticMarkup(
    createElement(CodeBlock, { code: source, label: 'JSON', syntax: 'json' }),
  );
  const plain = renderToStaticMarkup(
    createElement(CodeBlock, { code: source, label: 'Plain', syntax: 'text' }),
  );
  assert.equal(codeText(json), source);
  assert.equal(codeText(plain), source);
  for (const token of ['property', 'string', 'number', 'keyword']) {
    const elements = elementsWithClass(codeHtml(json), `mp-code-${token}`);
    assert.ok(elements.length, `${token} has a highlighting span`);
    assert.ok(elements.every((element) => element[1] === 'span'));
  }
  assert.doesNotMatch(json, /<img/);
  assert.doesNotMatch(codeHtml(plain), /<span/);
  const terminal = renderToStaticMarkup(createElement(CodeBlock, { code: 'const true', label: 'Terminal' }));
  assert.doesNotMatch(codeHtml(terminal), /<span/);
});
