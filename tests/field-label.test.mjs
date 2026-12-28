import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FieldLabel, Input, LiquidTokens } from '../dist/index.js';

test('field labels associate native controls and expose composite names', () => {
  const native = renderToStaticMarkup(
    createElement(
      FieldLabel,
      { htmlFor: 'project', required: true, requiredIndicator: 'Required' },
      'Project',
    ),
  );
  assert.match(native, /^<label\b[^>]*for="project"/);
  assert.match(native, /aria-hidden="true">Required<\/span>/);
  assert.doesNotMatch(native, / required=/);

  const composite = renderToStaticMarkup(createElement(FieldLabel, { id: 'group-label' }, 'Options'));
  assert.match(composite, /^<span\b[^>]*id="group-label"/);
  assert.doesNotMatch(composite, /\bfor=/);
});

test('existing inputs use the shared label without changing required semantics', () => {
  for (const [Component, label] of [
    [Input, 'Project'],
    [LiquidTokens, 'Labels'],
  ]) {
    const markup = renderToStaticMarkup(
      createElement(Component, { id: 'target', label, required: true, requiredIndicator: 'Required' }),
    );
    assert.match(markup, /<label[^>]*class="[^"]*mp-field-label/);
    assert.match(markup, /for="target"/);
    assert.match(markup, /aria-hidden="true">Required<\/span>/);
    assert.match(markup, /required=""/);
  }
  const optional = renderToStaticMarkup(
    createElement(FieldLabel, { htmlFor: 'optional', requiredIndicator: 'Required' }, 'Optional'),
  );
  assert.doesNotMatch(optional, />Required<\/span>/);
});
