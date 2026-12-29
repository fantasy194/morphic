import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as browser from '../cdn/morphic.js';
import * as plain from '../cdn/core.js';
import * as library from '../dist/index.js';
import * as core from '../dist/core/index.js';

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8');
const { repository, version } = JSON.parse(await read('package.json'));
const { packages } = JSON.parse(await read('package-lock.json'));
const base = `https://cdn.jsdelivr.net/gh/${repository.slice('github:'.length)}@v${version}/cdn/`;

test('the browser modules match the public exports and run with the host React', async () => {
  assert.deepEqual(Object.keys(browser), Object.keys(library));
  const source = await read('cdn/morphic.js');
  assert.ok(source.startsWith('/*! Morphic v' + version));
  assert.ok(source.includes(await read('THIRD_PARTY_NOTICES.md').then((text) => text.trim())));
  assert.match(source, /[@#]__PURE__/, 'Preserve library annotations when compacting browser ESM');
  assert.deepEqual(Object.keys(plain), Object.keys(core));
  assert.deepEqual(plain.fillet(0, 0, 20, 40, 0, 20, 8), core.fillet(0, 0, 20, 40, 0, 20, 8));
  const button = renderToStaticMarkup(createElement(browser.Button, null, 'Bookmark'));
  assert.match(button, /<button\b/);
  assert.match(button, /Bookmark/);
  const css = await read('cdn/morphic.css');
  assert.doesNotMatch(css, /--mp-elevation|drop-shadow\(/);
  assert.doesNotMatch(css, /@import\b/);
  for (const token of [
    '--mp-floating',
    '--mp-floating-border',
    '--mp-floating-outline',
    '.mp-input-glide',
    '.mp-data-menu-seam',
    'corner-shape:',
  ]) {
    assert.ok(css.includes(token), token);
  }
});

test('the browser example and install guides pin the same tagged assets', async () => {
  const html = await read('docs/cdn.html');
  const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1]);
  assert.equal(imports['@fantasy194/morphic'], base + 'morphic.js');
  assert.ok(html.includes('href="' + base + 'morphic.css"'));
  const react = packages['node_modules/react'].version;
  assert.equal(react, packages['node_modules/react-dom'].version);
  for (const specifier of ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client']) {
    const [pkg, path] = specifier.split('/');
    const peer = imports[specifier];
    assert.equal(peer, `https://cdn.jsdelivr.net/npm/${pkg}@${react}${path ? '/' + path : ''}/+esm`);
  }
  for (const name of ['morphic.js', 'morphic.css', 'core.js']) {
    const file = await read('cdn/' + name);
    assert.ok(file.startsWith(`/*! Morphic v${version} |`), name);
    for (const guide of ['README.md', 'README.zh-CN.md', 'docs/getting-started.md']) {
      assert.ok((await read(guide)).includes(base + name), guide + ' missing ' + name);
    }
  }
});
