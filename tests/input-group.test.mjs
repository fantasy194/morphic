import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from '../dist/index.js';

test('composed input uses the same native editor, material, and compact contract as Input', () => {
  const html = renderToStaticMarkup(
    createElement(
      InputGroup,
      { density: 'compact', className: 'consumer-group' },
      createElement(InputGroupInput, {
        id: 'query',
        label: 'Find',
        type: 'search',
        name: 'query',
        size: 18,
        defaultValue: 'draft',
        clearable: true,
        clearLabel: 'Clear query',
        loading: true,
        status: 'invalid',
        statusLabel: 'Check the value',
        message: 'Try a shorter value',
        className: 'consumer-input',
      }),
      createElement(InputGroupAddon, null, createElement(InputGroupText, null, 'Find')),
      createElement(
        InputGroupAddon,
        { align: 'inline-end' },
        createElement(InputGroupButton, { iconLabel: 'Submit' }, '+'),
      ),
    ),
  );
  const inputs = html.match(/<input\b[^>]*>/g) || [];
  assert.equal(inputs.length, 1);
  assert.match(inputs[0], /data-slot="input-group-control"/);
  assert.match(inputs[0], /\bsize="18"/);
  assert.match(inputs[0], /\bname="query"/);
  assert.match(inputs[0], /\bvalue="draft"/);
  assert.match(inputs[0], /aria-busy="true"/);
  assert.match(inputs[0], /aria-invalid="true"/);
  assert.match(inputs[0], /aria-describedby="query-status query-message"/);
  assert.match(inputs[0], /consumer-input/);
  assert.match(html, /for="query"/);
  assert.match(html, /data-density="compact"/);
  assert.match(html, /data-slot="input-group"/);
  assert.match(html, /consumer-group/);
  assert.equal((html.match(/data-mp-layer="material"/g) || []).length, 1);
  assert.equal((html.match(/data-slot="input-group-addon"/g) || []).length, 2);
  assert.match(html, /data-slot="input-group-text"/);
  assert.match(html, /data-slot="input-group-button"/);
  assert.match(html, /aria-label="Submit"/);
  assert.match(html, /aria-label="Clear query"/);
  assert.match(html, /data-mp-glide-wave/);
  assert.match(html, /Check the value/);
  assert.match(html, /Try a shorter value/);

  const simple = renderToStaticMarkup(createElement(Input, { label: 'Plain', defaultValue: 'draft' }));
  assert.equal((simple.match(/<input\b/g) || []).length, 1);
  assert.equal((simple.match(/data-mp-layer="material"/g) || []).length, 1);
});

test('slot overrides and default non-submit action survive composition', () => {
  const html = renderToStaticMarkup(
    createElement(
      InputGroup,
      { 'data-slot': 'custom-group' },
      createElement(InputGroupInput, { 'aria-label': 'Value', 'data-slot': 'custom-input' }),
      createElement(
        InputGroupAddon,
        { 'data-slot': 'custom-addon', align: 'inline-end' },
        createElement(InputGroupButton, { 'data-slot': 'custom-action' }, 'Run'),
      ),
    ),
  );
  for (const slot of ['custom-group', 'custom-input', 'custom-addon', 'custom-action']) {
    assert.match(html, new RegExp(`data-slot="${slot}"`));
  }
  assert.match(html, /<button[^>]*type="button"/);
  assert.match(html, /aria-label="Value"/);
});
