import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import { buildRegistry } from '../scripts/registry.mjs';
import { auditRegistry, fingerprintFile } from '../scripts/registry-audit.mjs';

const result = await buildRegistry();
const sourceRoot = fileURLToPath(new URL('../src/', import.meta.url));
const catalog = JSON.parse(await readFile(new URL('../site/catalog.json', import.meta.url), 'utf8'));
const kebab = (value) => value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();

test('registry exposes every component family and the independently usable core', () => {
  for (const item of catalog) {
    const component = item.component || item.family || item.name;
    assert.ok(result.items.has(kebab(component)), component);
  }
  for (const name of ['button', 'input', 'input-group', 'switch', 'provider', 'core']) assert.ok(result.items.has(name), name);
  assert.deepEqual(result.index.items.map((item) => item.name), result.publicItems);
});

test('each component has exactly its reachable source files and a shared compiled stylesheet', async () => {
  const css = await readFile(new URL('../dist/styles.css', import.meta.url), 'utf8');
  for (const [name, item] of result.items) {
    const targets = item.files.map((file) => file.target);
    assert.equal(new Set(targets).size, targets.length, `${name}: duplicate target`);
    assert.ok(item.files.every((file) => file.type === 'registry:file' && file.target.startsWith('@ui/morphic/') && typeof file.content === 'string'));
    assert.equal(item.registryDependencies, undefined, `${name}: direct URLs must work on any host`);
    const sourceFiles = item.files.filter((file) => file.path.startsWith('src/'));
    const paths = new Set(sourceFiles.map((file) => file.path));
    const reachable = new Set();
    function walk(filename) {
      if (reachable.has(filename)) return;
      reachable.add(filename);
      const source = result.graph.get(filename);
      assert.ok(source, `${name}: missing graph node ${filename}`);
      source.local.forEach(walk);
    }
    const roots = [...item.files[0].content.matchAll(/from ['"]\.\/_src\/(.+?)\.js['"]/g)].map((match) => match[1]);
    assert.ok(roots.length, `${name}: no source export`);
    for (const root of roots) {
      const filename = [...result.graph.keys()].find((candidate) => path.relative(sourceRoot, candidate).replaceAll('\\', '/').replace(/\.tsx?$/, '') === root);
      assert.ok(filename, `${name}: missing source for ${root}`);
      walk(filename);
    }
    assert.deepEqual([...paths].sort(), [...reachable].map((filename) => `src/${path.relative(sourceRoot, filename).replaceAll('\\', '/')}`).sort(), `${name}: source closure`);
    for (const file of sourceFiles) {
      assert.equal(file.content, await readFile(new URL(`../${file.path}`, import.meta.url), 'utf8'), `${name}: ${file.path}`);
    }
    if (name !== 'core') assert.equal(item.files.find((file) => file.target === '@ui/morphic/styles.css')?.content, css, name);
    else {
      assert.ok(!item.files.some((file) => file.target.endsWith('styles.css')));
      assert.equal(item.dependencies, undefined, 'core must not install any npm runtime dependencies');
      for (const filename of reachable) {
        assert.equal(result.graph.get(filename).external.size, 0, `core has an external import: ${filename}`);
        assert.ok(!path.relative(sourceRoot, filename).replaceAll('\\', '/').startsWith('components/'), 'core must not depend on components');
      }
    }
    assert.ok(!paths.has('src/index.ts'), `${name} must not copy the entire public barrel`);
  }
  assert.ok(result.items.get('button').files.length < result.graph.size, 'Button must not copy the entire source library');
});

test('shared files have one stable target and identical content across entries', () => {
  const known = new Map();
  for (const item of result.items.values()) for (const file of item.files) {
    const previous = known.get(file.target);
    if (previous !== undefined) assert.equal(file.content, previous, file.target);
    else known.set(file.target, file.content);
  }
  assert.match(result.items.get('button').files[0].content, /\bButton\b/);
  assert.match(result.items.get('button').files[0].content, /\bbuttonVariants\b/);
  assert.match(result.items.get('button-variants').files[0].content, /\bbuttonVariants\b/);
  assert.match(result.items.get('input-group').files[0].content, /\bInputGroupInput\b/);
  assert.match(result.items.get('provider').files[0].content, /\bMorphicProvider\b/);
  assert.match(result.items.get('provider').files[0].content, /\bMotionProvider\b/);
});

test('every catalog example has complete, explicit imports and grouped entries', () => {
  assert.deepEqual(Object.keys(result.examples).sort(), catalog.map((item) => item.name).sort());
  for (const [name, example] of Object.entries(result.examples)) {
    assert.ok(example.items.length, name);
    assert.equal(new Set(example.items).size, example.items.length, name);
    const file = ts.createSourceFile(`${name}.tsx`, example.source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    assert.equal(file.parseDiagnostics.length, 0, name);
    const imports = file.statements.filter(ts.isImportDeclaration).map((statement) => statement.moduleSpecifier.text);
    assert.ok(!imports.includes('@fantasy194/morphic'), name);
    const registryImports = imports.filter((specifier) => specifier.startsWith('@/components/ui/morphic/')).map((specifier) => specifier.slice('@/components/ui/morphic/'.length));
    assert.deepEqual(new Set(registryImports), new Set(example.items), name);
    for (const id of example.items) assert.ok(result.items.has(id), `${name}: ${id}`);
    assert.ok(imports.every((specifier) => !specifier.startsWith('.')), `${name}: relative import`);
  }
  assert.deepEqual(result.examples.InputGroup.items, ['button', 'icon', 'input-group', 'switch']);
  assert.deepEqual(result.examples.ToastStore.items, ['button', 'toast-viewport']);
  assert.match(result.examples.ToastStore.source, /type ToastStore/);
  assert.match(result.examples.InputGroup.source, /InputGroupAddon/);
});

test('entry provenance identifies mixed snapshots while preserving user edits and legacy sources', async () => {
  const local = fileURLToPath(new URL('../.local/', import.meta.url));
  await mkdir(local, { recursive: true });
  const fixture = await mkdtemp(path.join(local, 'registry-audit-test-'));
  const morphic = path.join(fixture, 'src/design-system/widgets/morphic');
  async function add(item) {
    for (const file of item.files) {
      const filename = path.join(morphic, file.target.slice('@ui/morphic/'.length));
      await mkdir(path.dirname(filename), { recursive: true });
      try { await readFile(filename); } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        await writeFile(filename, file.content);
      }
    }
  }
  try {
    const button = result.items.get('button');
    const buttonManifest = JSON.parse(button.files.find((file) => file.target.endsWith('/.registry/button.json')).content);
    assert.equal(button.meta.morphic.snapshot, result.provenance.snapshot);
    assert.equal(buttonManifest.snapshot, result.provenance.snapshot);
    assert.ok(buttonManifest.peerDependencies.some((name) => name.startsWith('react@')));
    const coreManifest = JSON.parse(result.items.get('core').files.find((file) => file.target.endsWith('/.registry/core.json')).content);
    assert.deepEqual(coreManifest.dependencies, []);
    assert.deepEqual(coreManifest.peerDependencies, []);
    await add(button);
    await add(result.items.get('input'));
    let report = await auditRegistry(morphic, { typescript: ts });
    assert.equal(report.status, 'consistent');
    assert.equal(report.snapshots.length, 1);
    const wrapper = path.join(morphic, 'button.ts');
    const original = await readFile(wrapper, 'utf8');
    await writeFile(wrapper, `${original}\n// a local comment\n`);
    assert.equal((await auditRegistry(morphic, { typescript: ts })).status, 'consistent');
    assert.ok((await auditRegistry(morphic, { typescript: false })).uncertain.some((item) => item.path === 'button.ts'));
    await writeFile(wrapper, `// @ts-nocheck\n${original}`);
    assert.ok((await auditRegistry(morphic, { typescript: ts })).modified.some((item) => item.path === 'button.ts'));
    const edited = `${original}\nexport const localAddition = true;\n`;
    await writeFile(wrapper, edited);
    report = await auditRegistry(morphic, { typescript: ts });
    assert.equal(report.status, 'review');
    assert.ok(report.modified.some((item) => item.path === 'button.ts'));
    assert.equal(await readFile(wrapper, 'utf8'), edited, 'audit must never overwrite local edits');

    const third = structuredClone(result.items.get('switch'));
    const file = third.files.find((entry) => entry.target.endsWith('/.registry/switch.json'));
    const manifest = JSON.parse(file.content);
    manifest.snapshot = 'a'.repeat(64);
    const css = manifest.files.find((entry) => entry.path === 'styles.css');
    css.rawSha256 = 'b'.repeat(64);
    css.canonicalSha256 = 'b'.repeat(64);
    file.content = JSON.stringify(manifest);
    await add(third);
    await writeFile(path.join(morphic, 'provider.ts'), "export * from './_src/legacy-provider.js';\n");
    await writeFile(path.join(morphic, '_src/legacy-provider.ts'), 'export const oldProvider = true;\n');
    report = await auditRegistry(morphic, { typescript: ts });
    assert.equal(report.status, 'mixed');
    assert.equal(report.snapshots.length, 2);
    assert.ok(report.conflicts.some((item) => item.path === 'styles.css'));
    assert.ok(report.untrackedEntries.includes('provider.ts'));
    assert.ok(report.untrackedSources.includes('_src/legacy-provider.ts'));
    assert.equal(await readFile(wrapper, 'utf8'), edited);
  } finally {
    const relative = path.relative(await realpath(local), await realpath(fixture));
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Invalid audit test fixture path');
    await rm(fixture, { recursive: true, force: true });
  }
});

test('source identity normalizes line endings while retaining exact byte hashes', () => {
  const lf = fingerprintFile('example.tsx', 'export const Item = () => <div />;\n', ts);
  const crlf = fingerprintFile('example.tsx', 'export const Item = () => <div />;\r\n', ts);
  assert.notEqual(lf.rawSha256, crlf.rawSha256);
  assert.equal(lf.lineEndingSha256, crlf.lineEndingSha256);
  assert.equal(lf.canonicalSha256, crlf.canonicalSha256);
});

test('all generated example sources type-check against their copied registry entries', async () => {
  const local = fileURLToPath(new URL('../.local/', import.meta.url));
  await mkdir(local, { recursive: true });
  const fixture = await mkdtemp(path.join(local, 'registry-examples-'));
  try {
    const app = path.join(fixture, 'src');
    const files = new Map();
    for (const item of result.items.values()) for (const file of item.files) {
      const relative = file.target.slice('@ui/'.length);
      const target = path.join(app, 'components/ui', relative);
      if (files.has(target)) assert.equal(files.get(target), file.content, target);
      else files.set(target, file.content);
    }
    const exampleFiles = [];
    for (const [name, example] of Object.entries(result.examples)) {
      const target = path.join(app, 'examples', `${name}.tsx`);
      files.set(target, example.source);
      exampleFiles.push(target);
    }
    await Promise.all([...files].map(async ([filename, contents]) => {
      await mkdir(path.dirname(filename), { recursive: true });
      await writeFile(filename, contents);
    }));
    const program = ts.createProgram(exampleFiles, {
      target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
      jsx: ts.JsxEmit.ReactJSX, strict: true, skipLibCheck: true, noEmit: true, types: ['react', 'react-dom', 'vite/client'],
      paths: { '@/*': [path.join(app, '*')] },
    });
    const diagnostics = ts.getPreEmitDiagnostics(program);
    const message = ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCurrentDirectory: () => fixture, getCanonicalFileName: (name) => name, getNewLine: () => '\n',
    });
    assert.equal(diagnostics.length, 0, message);
  } finally {
    const relative = path.relative(await realpath(local), await realpath(fixture));
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Invalid registry test fixture path');
    await rm(fixture, { recursive: true, force: true });
  }
});
