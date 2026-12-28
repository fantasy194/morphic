// Exercise the actual package boundary, away from this checkout's node_modules
// and from the playground aliases. Run after building the library and guides.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Use npm run test:package');
const node = (cwd, args, stdio = 'inherit') =>
  execFileSync(process.execPath, args, { cwd, stdio, encoding: 'utf8' });
const read = (file) => readFile(join(root, file), 'utf8');
const pkg = JSON.parse(await read('package.json'));
const catalog = JSON.parse(await read('site/catalog.json'));
const directory = await mkdtemp(join(tmpdir(), 'morphic-consumer-'));

try {
  const [pack] = JSON.parse(
    node(root, [npm, 'pack', '--ignore-scripts', '--json', '--pack-destination', directory], 'pipe'),
  );
  const files = new Set(pack.files.map((file) => file.path));
  for (const name of [
    'dist/index.js',
    'dist/index.d.ts',
    'dist/core/index.js',
    'dist/styles.css',
    'dist/styles.css.d.ts',
    'LICENSE',
    'llms.txt',
    'llms-full.txt',
    'THIRD_PARTY_NOTICES.md',
  ]) {
    assert.ok(files.has(name), 'Package missing ' + name);
  }
  for (const path of files) {
    assert.match(path, /^(?:dist\/|[\w.-]+$)/, 'Unexpected package file ' + path);
  }
  assert.ok(!Array.from(files).some((path) => path.includes('node_modules')));

  for (const react of ['18.2.0', pkg.devDependencies.react.replace(/^\^/, '')]) {
    const dir = join(directory, 'react-' + react);
    await cp(join(root, 'site', 'examples'), join(dir, 'examples'), { recursive: true });
    await cp(join(root, 'site', 'recipes'), join(dir, 'recipes'), { recursive: true });
    const save = (file, body) => writeFile(join(dir, file), body);
    await save('package.json', JSON.stringify({ private: true, type: 'module' }));
    await save('recipes/mixes.d.css.ts', 'export {};');
    await save('recipes/tasks.d.css.ts', 'export {};');
    await save('recipes/activity.d.css.ts', 'export {};');
    const major = react.split('.')[0];
    node(dir, [
      npm,
      'install',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      '--prefer-offline',
      join(directory, pack.filename),
      'react@' + react,
      'react-dom@' + react,
      '@types/react@' + major,
      '@types/react-dom@' + major,
    ]);
    const demos = [...(await read('docs/getting-started.md')).matchAll(/^```tsx\r?\n([\s\S]*?)^```/gm)];
    assert.ok(demos.length > 0, 'No TypeScript examples in the getting started guide');
    for (const [i, [, demo]] of demos.entries()) await save('demo-' + i + '.tsx', demo.trim());
    await save(
      'tsconfig.json',
      JSON.stringify({
        compilerOptions: {
          module: 'NodeNext',
          target: 'ES2022',
          jsx: 'react-jsx',
          strict: true,
          noUncheckedSideEffectImports: true,
          allowArbitraryExtensions: true,
          outDir: 'build',
        },
      }),
    );
    node(dir, [join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '-p', 'tsconfig.json']);
    await save(
      'test.mjs',
      [
        "import assert from 'node:assert/strict';",
        "import { readFileSync } from 'node:fs';",
        "import { createElement } from 'react';",
        "import { renderToString } from 'react-dom/server';",
        "import { fillet } from '@fantasy194/morphic/core';",
        "const css = readFileSync(new URL(import.meta.resolve('@fantasy194/morphic/styles.css')), 'utf8');",
        "assert.ok(css.includes('.mp-rolling-number') && !css.includes('@import'));",
        "for (const selector of ['.mp-icon','.mp-text-transition','.mp-cal-panel','.mp-chart','.mp-timeline','.mp-split-pane','.mp-section-header','.mp-loading']) assert.ok(css.includes(selector), selector);",
        "for (const token of ['--mp-feedback','--mp-floating-border','.mp-input-glide','--mp-floating','--mp-focus-wash','.mp-focus-contour__wash','--mp-motion','--mp-motion-ink','--mp-primary','--mp-primary-ink','--mp-code-font','.mp-data-row','.mp-liquid-field']) assert.ok(css.includes(token), token);",
        "for (const name of ['violet','blue','teal','aqua','cyan','amber','rose','slate']) assert.ok(css.includes(\"[data-mp-palette='\" + name + \"']\"), name);",
        'assert.ok(fillet(0,0,52,102,0,43,16)?.d);',
        ...catalog.map(
          ({ name }) =>
            "assert.ok(renderToString(createElement((await import('./build/examples/" +
            name +
            ".js')).default)), '" +
            name +
            "');",
        ),
      ].join('\n'),
    );
    node(dir, ['test.mjs']);
    console.log(
      'Installed ' +
        pack.filename +
        ' with React ' +
        react +
        ', checked TypeScript and rendered ' +
        catalog.length +
        ' examples.',
    );
  }
} finally {
  await rm(directory, { recursive: true, force: true, maxRetries: 3 });
}
