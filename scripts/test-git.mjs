// Reproduce the Git dependency lifecycle without publishing or relying on an
// existing checkout's dist/. The tarball test separately covers pending edits.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const npm = process.env.npm_execpath;
assert.ok(npm, 'Run npm run test:git');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true }).trim();
const head = git('rev-parse', '--verify', 'HEAD');
const pkg = JSON.parse(git('show', 'HEAD:package.json'));
const directory = await mkdtemp(join(tmpdir(), 'morphic-git-'));
const remote = join(directory, 'morphic.git');
const consumer = join(directory, 'app');
const run = (...args) =>
  execFileSync(process.execPath, args, {
    cwd: consumer,
    stdio: 'inherit',
    windowsHide: true,
    env: {
      ...process.env,
      npm_config_prefer_offline: 'true',
      npm_config_audit: 'false',
      npm_config_fund: 'false',
    },
  });

try {
  await mkdir(consumer);
  git('init', '-q', '--bare', '--initial-branch=preview', remote);
  git('-C', remote, 'fetch', '-q', '--no-tags', '--depth=1', root, head + ':refs/heads/preview');
  const url = 'git+' + pathToFileURL(remote).href + '#' + head;
  const react = pkg.devDependencies.react.replace(/^\^/, '');
  await writeFile(
    join(consumer, 'package.json'),
    JSON.stringify({
      private: true,
      type: 'module',
      dependencies: { [pkg.name]: url, react, 'react-dom': react },
    }),
  );
  run(npm, 'install', '--no-fund', '--no-audit');
  const lock = JSON.parse(await readFile(join(consumer, 'package-lock.json'), 'utf8'));
  const installed = lock.packages['node_modules/' + pkg.name];
  assert.ok(installed.resolved.endsWith('#' + head), 'The consumer must be locked to the exact commit');
  assert.equal(installed.version, pkg.version);
  assert.equal(lock.packages['node_modules/tailwindcss'], undefined, 'Tailwind must be build-only');
  await writeFile(
    join(consumer, 'smoke.mjs'),
    `
    import assert from 'node:assert/strict';
    import { readFileSync } from 'node:fs';
    import { createElement as h } from 'react';
    import { renderToString } from 'react-dom/server';
    import { MorphicProvider, InputGroup, InputGroupInput, Button } from '@fantasy194/morphic';
    import { fillet } from '@fantasy194/morphic/core';
    const css = readFileSync(new URL(import.meta.resolve('@fantasy194/morphic/styles.css')), 'utf8');
    assert.ok(css.includes('.mp-input') && !css.includes('@import') && !css.includes('--tw-'));
    assert.ok(fillet(0, 0, 52, 102, 0, 43, 16)?.d);
    const control = h(InputGroup, null, h(InputGroupInput, { label: 'Search' }));
    const tree = h(MorphicProvider, { palette: 'aqua', density: 'compact' }, control, h(Button, null, 'Save'));
    const html = renderToString(tree);
    assert.ok(html.includes('data-mp-palette="aqua"') && html.includes('Search') && html.includes('Save'));
  `,
  );
  run('smoke.mjs');
  console.log('Verified Git install and SSR at ' + head);
} finally {
  await rm(directory, { recursive: true, force: true, maxRetries: 3 });
}
