import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button, Icon, iconNames } from '@fantasy194/morphic';

const render = (props) => renderToStaticMarkup(createElement(Icon, props));

test('the picker lists every registered symbol once and renders decorative SVGs on the server', () => {
  assert.deepEqual([...iconNames], [...new Set(iconNames)].sort());
  assert.ok(Object.isFrozen(iconNames));
  for (const name of iconNames) {
    const html = render({ name });
    assert.match(html, /^<svg /);
    assert.match(html, /class="[^"]*\bmp-icon\b/);
    assert.match(html, /stroke="currentColor"/);
    assert.match(html, /aria-hidden="true"/);
    assert.match(html, /focusable="false"/);
    assert.doesNotMatch(html, /role="img"/);
  }
});

test('an icon can describe itself or let its host supply the accessible name', () => {
  const status = render({ name: 'circle-check', label: '已就绪', size: '1em', className: 'status' });
  assert.match(status, /width="1em"/);
  assert.match(status, /height="1em"/);
  assert.match(status, /aria-label="已就绪"/);
  assert.match(status, /role="img"/);
  assert.doesNotMatch(status, /aria-hidden="true"/);
  const linked = render({ name: 'refresh-cw', 'aria-labelledby': 'status-label' });
  assert.match(linked, /aria-labelledby="status-label"/);
  assert.doesNotMatch(linked, /aria-hidden="true"/);
  const button = renderToStaticMarkup(
    createElement(Button, { iconLabel: 'Refresh' }, createElement(Icon, { name: 'refresh-cw' })),
  );
  assert.match(button, /<button[^>]*aria-label="Refresh"/);
  assert.match(button, /<svg[^>]*aria-hidden="true"/);
  assert.doesNotMatch(button, /role="img"/);
});
