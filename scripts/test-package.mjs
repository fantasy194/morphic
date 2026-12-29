// Exercise the actual package boundary, away from this checkout's node_modules
// and from the playground aliases. Run after building the library and guides.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Use npm run test:package');
const node = (cwd, args, stdio = 'inherit') =>
  execFileSync(process.execPath, args, { cwd, stdio, encoding: 'utf8' });
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const directory = await mkdtemp(join(tmpdir(), 'morphic-consumer-'));

try {
  const source =
    process.argv.length > 2
      ? await (
          await import('./consumer-baseline.mjs')
        ).consumerBaseline(root, directory, process.argv.slice(2))
      : root;
  const read = (file) => readFile(join(source, file), 'utf8');
  const catalog = JSON.parse(await read('site/catalog.json'));
  const [pack] = JSON.parse(
    node(root, [npm, 'pack', '--ignore-scripts', '--json', '--pack-destination', directory], 'pipe'),
  );
  const files = new Set(pack.files.map((file) => file.path));
  // A checkout upgraded from the flat layout can still have obsolete dist
  // modules. Only current source modules and the public styles may ship.
  const outputs = ['styles.css', 'styles.css.d.ts', 'tailwind.css', 'tailwind.css.d.ts'];
  for (const path of await readdir(join(root, 'src'), { recursive: true })) {
    if (!/\.tsx?$/.test(path) || path.endsWith('.d.ts')) continue;
    const stem = path.replaceAll('\\', '/').replace(/\.tsx?$/, '');
    outputs.push(stem + '.js', stem + '.d.ts');
  }
  assert.deepEqual(
    [...files].filter((name) => name.startsWith('dist/')).sort(),
    outputs.map((name) => 'dist/' + name).sort(),
    'Missing or stale package modules',
  );
  for (const name of [
    'dist/index.js',
    'dist/index.d.ts',
    'dist/core/index.js',
    'dist/styles.css',
    'dist/styles.css.d.ts',
    'dist/tailwind.css',
    'dist/tailwind.css.d.ts',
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
    await cp(join(source, 'site', 'examples'), join(dir, 'examples'), { recursive: true });
    await cp(join(source, 'site', 'recipes'), join(dir, 'recipes'), { recursive: true });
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
        "assert.ok(!css.includes('--tw-') && !css.includes('@layer base {'));",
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
    // The package renders without Tailwind. Also check the opt-in export in
    // the same isolated app, resolving the CSS through package.json exports.
    await save(
      'theme.css',
      [
        '@import "@fantasy194/morphic/tailwind.css";',
        '@tailwind utilities source(none);',
        '@source inline("bg-primary text-foreground bg-card h-field-sm min-h-control font-control text-copy");',
      ].join('\n'),
    );
    node(dir, [
      join(root, 'node_modules/@tailwindcss/cli/dist/index.mjs'),
      '-i',
      'theme.css',
      '-o',
      'host.css',
    ]);
    const host = await readFile(join(dir, 'host.css'), 'utf8');
    for (const value of [
      'var(--mp-primary, var(--mp-accent))',
      'var(--mp-text)',
      'var(--mp-panel)',
      'var(--mp-control-font, var(--mp-font, inherit))',
      'height: 32px',
      'min-height: 44px',
      'font-size: 0.875rem',
    ]) {
      assert.ok(host.includes(value), 'Missing opt-in Tailwind role ' + value);
    }
    assert.doesNotMatch(host, /@import|\.mp-button|@layer base\s*\{/);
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
