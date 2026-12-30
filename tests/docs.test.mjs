import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDocs, prepareDocs } from '../scripts/docs.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const result = await prepareDocs(root);
const output = (file) => {
  const text = result.outputs.get(file);
  assert.ok(text, 'Missing generated document ' + file);
  return text;
};

test('both READMEs and the installation guide pin the GitHub release without an unpublished npm command', async () => {
  const {
    repository,
    version,
    publishConfig,
    private: restricted,
  } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  assert.notEqual(restricted, true);
  assert.equal(publishConfig.access, 'public');
  assert.equal(publishConfig.registry, 'https://registry.npmjs.org/');
  const command = `npm install git+https://github.com/${repository.replace(/^github:/, '')}.git#v${version}`;
  for (const file of ['README.md', 'README.zh-CN.md', 'docs/getting-started.md']) {
    const contents = await readFile(join(root, file), 'utf8');
    assert.deepEqual(contents.match(/^npm install .*$/gm), [command], file);
    assert.doesNotMatch(contents, /www\.npmjs\.com\/package\/@fantasy194\/morphic/, file);
  }
  for (const guide of [output('llms.txt'), output('llms-full.txt')]) {
    assert.ok(guide.includes(command));
    assert.doesNotMatch(guide, /npm install @fantasy194\/morphic/);
  }
});

test('LLM index links to every component and every linked document exists', () => {
  const text = output('llms.txt');
  for (const guide of [text, output('llms-full.txt')]) {
    assert.match(guide, /r\/examples\.json/);
    assert.match(guide, /palette="shadcn"/);
    assert.doesNotMatch(guide, /Next preview is based on v|has not been published on the npm registry/);
  }
  assert.match(text, /^# Morphic\n\n> /);
  assert.equal(output('site/public/llms.txt'), text);
  assert.equal(output('site/public/llms-full.txt'), output('llms-full.txt'));
  assert.match(text, /superellipse .*2–5, default 3/);
  assert.match(output('llms-full.txt'), /superellipse=\{3\.5\}/);
  const homepage = new URL(result.homepage);
  const links = [...text.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map((match) => new URL(match[1]));
  assert.ok(links.length >= result.families.length + 4);
  for (const link of links) {
    assert.equal(link.origin, homepage.origin);
    assert.ok(link.pathname.startsWith(homepage.pathname));
    const path = decodeURIComponent(link.pathname.slice(homepage.pathname.length));
    assert.ok(result.outputs.has('site/public/' + path), 'Broken local documentation link ' + link.href);
  }
  for (const { id, examples } of result.families) {
    assert.ok(text.includes('/docs/components/' + id + '.md)'));
    const page = output('site/public/docs/components/' + id + '.md');
    for (const item of examples) {
      assert.equal(output('site/public/docs/components/' + item.name + '.md'), page);
      if (item.name !== id) assert.ok(!text.includes('/docs/components/' + item.name + '.md)'));
      if (item.example) assert.ok(page.includes('### ' + item.example.en));
    }
  }
});

test('guide links resolve from every published copy, including index.md and llms-full.txt', () => {
  const homepage = new URL(result.homepage);
  const prefix = 'site/public/';
  for (const [file, source] of result.outputs) {
    if (!file.startsWith(prefix)) continue;
    const address = new URL(file.slice(prefix.length), homepage);
    const prose = source.replace(/^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm, '');
    for (const match of prose.matchAll(/\]\(([^)\s]+)\)/g)) {
      const link = new URL(match[1], address);
      if (link.origin !== homepage.origin) continue;
      assert.ok(link.pathname.startsWith(homepage.pathname), file + ' links outside the project');
      const path = decodeURIComponent(link.pathname.slice(homepage.pathname.length));
      // Fragment routes are served by the app at the project root.
      if (path) assert.ok(result.outputs.has(prefix + path), file + ' links to missing ' + link.href);
    }
  }
});

test('every public component is documented with its runnable example and declaration', async () => {
  const full = output('llms-full.txt');
  const catalogNames = new Set(result.catalog.flatMap((item) => [item.name, item.component]));
  const api = await import('../dist/index.js');
  const runtime = Object.keys(api).filter((name) => /^[A-Z]/.test(name));
  assert.deepEqual(runtime.sort(), [...result.exportedComponents].sort());
  for (const name of result.exportedComponents) {
    assert.ok(
      catalogNames.has(name) ||
        name === 'MotionProvider' ||
        (['InputGroupInput', 'InputGroupAddon', 'InputGroupText', 'InputGroupButton'].includes(name) &&
          catalogNames.has('InputGroup') &&
          output('site/public/docs/components/InputGroup.md').includes(name)) ||
        (name === 'SharedLayout' && catalogNames.has('SharedElement')),
      name + ' is missing',
    );
    assert.match(full, new RegExp('\\b' + name + '\\b'));
  }
  for (const item of result.catalog) {
    const page = output('site/public/docs/components/' + item.name + '.md');
    const example = (await readFile(join(root, 'site/examples', item.name + '.tsx'), 'utf8'))
      .replace(/\r\n?/g, '\n')
      .trimEnd();
    assert.ok(page.includes(example), item.name + ' example is absent or stale');
    assert.ok(page.includes('## TypeScript API'), item.name + ' lacks its API');
    const name = item.component ?? item.name;
    assert.match(page, new RegExp('\\b' + name + '\\b'));
    const api = JSON.parse(output('site/generated/api.json'));
    assert.ok(page.includes(api[name]), name + ' declaration is out of sync');
    if (runtime.includes(item.name))
      assert.ok(page.includes(api[item.name]), item.name + ' public export is missing');
    assert.ok(full.includes(page.trimEnd()), item.name + ' is missing from full context');
  }
  for (const name of [
    'useMotion',
    'useSpring',
    'useSpringEffect',
    'usePageActivity',
    'formatCalendarRange',
    'getRowActivationProps',
    'createToastStore',
    'useToastItems',
  ]) {
    assert.match(full, new RegExp('\\b' + name + '\\b'));
  }
  const core = await import('../dist/core/index.js');
  for (const name of Object.keys(core)) assert.match(full, new RegExp('\\b' + name + '\\b'));
});

test('committed LLM context is up to date', async () => {
  const check = await checkDocs(root);
  assert.deepEqual(
    check.stale,
    [],
    'Run npm run build:docs after changing guides, examples or the public API',
  );
});

test('overloads document both single and multiple values under one Select entry', () => {
  const api = JSON.parse(output('site/generated/api.json'));
  assert.match(api.Select, /function Select\(props: MultipleSelectProps\)/);
  assert.match(api.Select, /function Select\(props: SelectProps\)/);
  assert.match(api.Select, /interface MultipleSelectProps extends SelectCommonProps/);
  assert.equal(result.exportedComponents.filter((name) => name === 'Select').length, 1);
});

test('freshness check catches an example change without relying on git', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'morphic-docs-'));
  assert.ok(resolve(temp).startsWith(resolve(tmpdir()) + sep) && basename(temp).startsWith('morphic-docs-'));
  try {
    const inputs = [
      'package.json',
      'docs/getting-started.md',
      'docs/cdn.html',
      'docs/motion.md',
      'docs/design-language.md',
      'docs/registry.md',
      'docs/inputs.md',
      'docs/data.md',
      'site/catalog.json',
      'site/examples',
      'site/recipes',
      'dist',
    ];
    for (const input of inputs) {
      const target = join(temp, input);
      await mkdir(dirname(target), { recursive: true });
      await cp(join(root, input), target, { recursive: true });
    }
    await writeFile(join(temp, 'llms.txt'), output('llms.txt'));
    await writeFile(join(temp, 'llms-full.txt'), output('llms-full.txt'));
    assert.deepEqual((await checkDocs(temp)).stale, []);

    const example = join(temp, 'site/examples', result.catalog[0].name + '.tsx');
    await writeFile(example, (await readFile(example, 'utf8')) + '\n// A changed example\n');
    assert.deepEqual((await checkDocs(temp)).stale, ['llms-full.txt']);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('the input and data guides are discoverable, including the complete task example and feedback token', async () => {
  const full = output('llms-full.txt');
  const index = output('llms.txt');
  for (const token of ['--mp-feedback', '--mp-focus-size', '--mp-focus-span', '--mp-focus-wash']) {
    assert.ok(index.includes(token), token);
    assert.ok(full.includes(token), token);
  }
  for (const path of ['inputs.md', 'data.md']) {
    assert.ok(index.includes('/docs/' + path + ')'));
    assert.ok(full.includes(output('site/public/docs/' + path).trimEnd()));
  }
  const data = output('site/public/docs/data.md');
  for (const file of ['Tasks.tsx', 'tasks.css', 'Activity.tsx', 'activity.css']) {
    const source = await readFile(join(root, 'site/recipes', file), 'utf8');
    assert.ok(data.includes(source.replace(/\r\n?/g, '\n').trimEnd()));
  }
});
