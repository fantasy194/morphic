import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Avatar } from '../dist/avatar.js';
import { CodeBlock } from '../dist/code-block.js';

const decode = (value) =>
  value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&amp;', '&');

const codeText = (markup) => {
  const html = markup.match(/<code>(.*?)<\/code>/s)?.[1];
  assert.notEqual(html, undefined);
  return decode(html.replace(/<\/?span(?: [^>]*)?>/g, ''));
};

test('avatar exposes one identity and an initial without a network lookup', () => {
  const bare = renderToStaticMarkup(createElement(Avatar, { name: '林' }));
  assert.match(bare, /role="img" aria-label="林"/);
  assert.match(bare, /data-state="fallback"><span aria-hidden="true">林<\/span>/);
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
  assert.match(labelled, /class="mp-avatar__image" aria-hidden="true" data-state="loading"/);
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
  assert.match(json, /class="mp-code-property"/);
  assert.match(json, /class="mp-code-string"/);
  assert.match(json, /class="mp-code-number"/);
  assert.match(json, /class="mp-code-keyword"/);
  assert.doesNotMatch(json, /<img/);
  assert.doesNotMatch(plain.match(/<code>(.*?)<\/code>/s)[1], /<span/);
  const terminal = renderToStaticMarkup(createElement(CodeBlock, { code: 'const true', label: 'Terminal' }));
  assert.doesNotMatch(terminal.match(/<code>(.*?)<\/code>/s)[1], /<span/);
});
