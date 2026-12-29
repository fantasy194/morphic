import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RollingNumber } from '../dist/rolling-number.js';
import { attribute, contentsOf, elementsWithClass, elementWithClass } from './ssr-markup.mjs';

const decode = (value) =>
  value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'");

function render(props) {
  const markup = renderToStaticMarkup(createElement(RollingNumber, props));
  const readable = elementWithClass(markup, 'mp-rolling-sr');
  const accessibleText = contentsOf(markup, readable);
  const visual = elementWithClass(markup, 'mp-rolling-visual');
  assert.equal(attribute(visual, 'aria-hidden'), 'true');
  return { markup, accessibleText: decode(accessibleText) };
}

test('server rendering exposes the current formatted value only once to assistive technology', () => {
  const { markup, accessibleText } = render({
    value: 1234.56,
    prefix: 'Total ',
    suffix: ' today',
    className: 'balance',
  });
  assert.equal(accessibleText, 'Total 1,234.56 today');
  const root = elementWithClass(markup, 'mp-rolling-number');
  assert.ok(attribute(root, 'class').split(/\s+/).includes('balance'));
  assert.equal(elementsWithClass(markup, 'mp-rolling-digit').length, 6);
  assert.equal(elementsWithClass(markup, 'mp-rolling-sr').length, 1);
});

test('keeps locale-specific formatting, grouping, sign and currency text', () => {
  const cases = [
    { value: -1234567.89, locale: 'de-DE', format: { style: 'currency', currency: 'EUR' } },
    { value: 1234.5, locale: 'fr-FR', format: { minimumFractionDigits: 2 } },
    { value: -0.12, locale: 'en-US', format: { style: 'percent', signDisplay: 'always' } },
    { value: 123456, locale: 'en-IN', format: { maximumFractionDigits: 0 } },
    { value: 12345.678, locale: 'ar-EG', format: { minimumFractionDigits: 2, maximumFractionDigits: 2 } },
    { value: 12345.678, locale: 'en-US-u-nu-deva', format: { minimumFractionDigits: 2 } },
  ];
  for (const props of cases) {
    const { accessibleText, markup } = render(props);
    assert.equal(accessibleText, new Intl.NumberFormat(props.locale, props.format).format(props.value));
    assert.ok(elementsWithClass(markup, 'mp-rolling-digit').length, `${props.locale} has animated numerals`);
  }
});

test('handles non-finite values and numeric notation without reading duplicated wheel digits', () => {
  for (const value of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -0]) {
    const { accessibleText } = render({ value, locale: 'en-US' });
    assert.equal(accessibleText, new Intl.NumberFormat('en-US').format(value));
  }
  const props = {
    value: 12345,
    locale: 'en-US',
    format: { notation: 'scientific', maximumFractionDigits: 2 },
  };
  const { accessibleText, markup } = render(props);
  assert.equal(accessibleText, new Intl.NumberFormat(props.locale, props.format).format(props.value));
  assert.equal(elementsWithClass(markup, 'mp-rolling-digit').length, 4);
});
