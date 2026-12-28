import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CodeBlock } from '../dist/code-block.js';

const decode = (value) =>
  value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&amp;', '&');
const getCode = (html) => {
  const inner = html.match(/<code(?: [^>]*)?>(.*?)<\/code>/s)?.[1];
  assert.notEqual(inner, undefined);
  return decode(inner.replace(/<\/?span(?: [^>]*)?>/g, ''));
};

test('XML coloring preserves exact source, including multiline comments, escapes and incomplete markup', () => {
  const source =
    '<?xml version="1.0"?>\r\n<计划 name="a &amp; b">\n<!-- first\nsecond -->\n<![CDATA[<img src=x>]]>\n<unfinished value="';
  for (const lineNumbers of [false, true]) {
    const html = renderToStaticMarkup(
      createElement(CodeBlock, { code: source, label: 'XML', syntax: 'xml', wrap: true, lineNumbers }),
    );
    assert.equal(getCode(html), source);
    assert.match(html, /class="mp-code-name"/);
    assert.match(html, /class="mp-code-property"/);
    assert.match(html, /class="mp-code-string"/);
    assert.match(html, /class="mp-code-comment"/);
    assert.doesNotMatch(html, /<img/);
    assert.match(html, /data-mp-code-wrap=""/);
    assert.equal((html.match(/data-line="\d+"/g) ?? []).length, lineNumbers ? 6 : 0);
  }
});

test('optional line numbers preserve empty lines, trailing newlines and plain text', () => {
  for (const source of ['', 'first\n\nthird\n', 'a\rb\r\nc']) {
    const html = renderToStaticMarkup(
      createElement(CodeBlock, { code: source, syntax: 'text', lineNumbers: true }),
    );
    assert.equal(getCode(html), source);
    assert.equal((html.match(/data-line="\d+"/g) ?? []).length, source.split(/\r\n|\r|\n/).length);
    assert.doesNotMatch(html, /mp-code-(?:name|string|keyword|property)/);
  }
});

test('large and token-dense input falls back to bounded plain content without losing text', () => {
  const source = '<item id="1">text</item>\n'.repeat(9000);
  const html = renderToStaticMarkup(createElement(CodeBlock, { code: source, syntax: 'xml' }));
  assert.equal(getCode(html), source);
  assert.doesNotMatch(html, /class="mp-code-(?:name|string|property)"/);
});
