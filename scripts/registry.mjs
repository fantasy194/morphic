import { readFile, mkdir, unlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { buildRegistryExamples } from './registry-examples.mjs';
import { fingerprintFile } from './registry-audit.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = path.join(root, 'src');
const slash = (value) => value.replaceAll('\\', '/');
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const kebab = (value) => value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const itemSchema = 'https://ui.shadcn.com/schema/registry-item.json';
const registrySchema = 'https://ui.shadcn.com/schema/registry.json';

function options(args) {
  const result = { outDir: path.join(root, 'site/public/r'), styles: path.join(root, 'dist/styles.css') };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--out-dir') result.outDir = path.resolve(args[++i]);
    else if (arg === '--styles') result.styles = path.resolve(args[++i]);
    else throw new Error(`Unknown registry option: ${arg}`);
  }
  return result;
}

function resolveSource(from, specifier) {
  const target = path.resolve(path.dirname(from), specifier);
  const stem = target.replace(/\.(?:m?js|jsx|tsx?)$/, '');
  const candidates = [target, ...['.ts', '.tsx', '/index.ts', '/index.tsx'].map((extension) => stem + extension)];
  const match = candidates.find((file) => existsSync(file) && /\.(?:ts|tsx)$/.test(file));
  if (!match || path.relative(srcRoot, match).startsWith('..')) throw new Error(`Cannot resolve ${specifier} from ${slash(path.relative(root, from))}`);
  return path.resolve(match);
}

function packageName(specifier) {
  const pieces = specifier.split('/');
  return specifier.startsWith('@') ? pieces.slice(0, 2).join('/') : pieces[0];
}

export async function buildRegistry(config = options([])) {
  const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  if (typeof manifest.name !== 'string' || !/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(manifest.version || '')) {
    throw new Error('The registry requires a package name and a valid declared package version');
  }
  const catalogText = await readFile(path.join(root, 'site/catalog.json'), 'utf8');
  const catalog = JSON.parse(catalogText);
  const styleText = await readFile(config.styles, 'utf8');
  if (/@import\s+['"]\.\//.test(styleText)) throw new Error('Registry styles must be the compiled dist/styles.css, not source CSS imports');
  const graph = new Map();
  async function visit(file) {
    file = path.resolve(file);
    if (graph.has(file)) return;
    const content = await readFile(file, 'utf8');
    const local = [], external = new Set();
    graph.set(file, { content, local, external });
    for (const item of ts.preProcessFile(content, true, true).importedFiles) {
      const specifier = item.fileName;
      if (specifier.startsWith('.')) local.push(resolveSource(file, specifier));
      else external.add(packageName(specifier));
    }
    await Promise.all([...new Set(local)].map(visit));
  }

  const entry = path.join(srcRoot, 'index.ts');
  const program = ts.createProgram([entry], {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX, skipLibCheck: true,
  });
  const checker = program.getTypeChecker();
  const symbol = checker.getSymbolAtLocation(program.getSourceFile(entry));
  if (!symbol) throw new Error('Unable to inspect src/index.ts public exports');
  const bySource = new Map(), runtime = new Map(), symbols = new Map();
  for (const exported of checker.getExportsOfModule(symbol)) {
    const resolved = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
    const file = resolved.declarations?.find((declaration) => {
      const relative = path.relative(srcRoot, path.resolve(declaration.getSourceFile().fileName));
      return relative && !relative.startsWith('..') && !path.isAbsolute(relative);
    })?.getSourceFile().fileName;
    if (!file) throw new Error(`Cannot find Morphic source for public export ${exported.name}`);
    const filename = path.resolve(file);
    const isValue = Boolean(resolved.flags & ts.SymbolFlags.Value);
    symbols.set(exported.name, { filename, isValue });
    if (!bySource.has(filename)) bySource.set(filename, []);
    bySource.get(filename).push({ name: exported.name, isValue });
    if (isValue) runtime.set(exported.name, filename);
  }
  for (const item of catalog) {
    const name = item.component || item.family || item.name;
    if (!runtime.has(name)) throw new Error(`Catalog component ${name} is not a public runtime export`);
  }
  await Promise.all([...bySource.keys(), path.join(srcRoot, 'core/index.ts')].map(visit));

  const items = new Map();
  const file = (target, content, sourcePath = target) => ({ path: sourcePath, type: 'registry:file', target: `@ui/morphic/${target}`, content });
  function collect(starts) {
    const visited = new Set(), npm = new Set(), peers = new Set();
    function visitLocal(filename) {
      if (visited.has(filename)) return;
      visited.add(filename);
      const source = graph.get(filename);
      if (!source) throw new Error(`Missing source graph node: ${filename}`);
      source.local.forEach(visitLocal);
      source.external.forEach((name) => {
        if (name === 'react' || name === 'react-dom') {
          const version = manifest.peerDependencies?.[name];
          if (!version) throw new Error(`Missing peer dependency version for ${name}`);
          peers.add(`${name}@${version}`);
          return;
        }
        const version = manifest.dependencies?.[name] || manifest.peerDependencies?.[name];
        if (!version) throw new Error(`Missing dependency version for ${name} imported by ${slash(path.relative(root, filename))}`);
        npm.add(`${name}@${version}`);
      });
    }
    starts.forEach(visitLocal);
    const files = [...visited].sort().map((filename) => {
      const name = slash(path.relative(srcRoot, filename));
      return file(`_src/${name}`, graph.get(filename).content, `src/${name}`);
    });
    return { files, dependencies: [...npm].sort(), peerDependencies: [...peers].sort() };
  }
  const entries = new Map();
  for (const [name, filename] of runtime) {
    const id = kebab(name);
    if (entries.has(id)) throw new Error(`Public exports ${entries.get(id).name} and ${name} both map to ${id}`);
    entries.set(id, { name, filename });
  }
  // Catalog aliases with a different conceptual family, such as Toast, remain discoverable.
  for (const item of catalog) {
    const component = item.component || item.family || item.name;
    if (item.group && !runtime.has(item.name)) {
      const id = kebab(item.name);
      if (entries.has(id) && entries.get(id).filename !== runtime.get(component)) throw new Error(`Catalog alias ${item.name} conflicts with ${entries.get(id).name}`);
      entries.set(id, { name: component, filename: runtime.get(component) });
    }
  }
  if (!runtime.has('MotionProvider')) throw new Error('The registry motion entry requires the public MotionProvider');
  if (entries.has('motion') || entries.has('provider') || entries.has('core')) throw new Error('A public export conflicts with a reserved registry entry');
  entries.set('motion', { name: 'MotionProvider', filename: runtime.get('MotionProvider') });
  if (runtime.has('MorphicProvider')) entries.set('provider', { name: 'MorphicProvider', filename: runtime.get('MorphicProvider'), additional: [runtime.get('MotionProvider')] });
  const auditSource = await readFile(path.join(root, 'scripts/registry-audit.mjs'), 'utf8');
  const generatorSource = await readFile(path.join(root, 'scripts/registry.mjs'), 'utf8');
  const examplesGeneratorSource = await readFile(path.join(root, 'scripts/registry-examples.mjs'), 'utf8');
  const exampleFingerprints = await Promise.all(catalog.map(async ({ name }) => {
    const content = await readFile(path.join(root, 'site/examples', `${name}.tsx`), 'utf8');
    return { name, ...fingerprintFile(`${name}.tsx`, content, ts) };
  }));
  const fingerprintCache = new Map();
  const sourceFingerprints = [...graph.keys()].sort((a, b) => compare(slash(path.relative(srcRoot, a)), slash(path.relative(srcRoot, b)))).map((filename) => {
    const name = slash(path.relative(srcRoot, filename));
    const content = graph.get(filename).content;
    const fingerprint = fingerprintFile(name, content, ts);
    if (!fingerprint.canonicalSha256) throw new Error(`Cannot fingerprint source ${name}`);
    fingerprintCache.set(`@ui/morphic/_src/${name}`, { content, fingerprint });
    return { path: `src/${name}`, ...fingerprint };
  });
  const identity = {
    schema: 1, registry: 'morphic', package: manifest.name, declaredVersion: manifest.version,
    typescriptVersion: ts.version,
    dependencies: Object.fromEntries(Object.entries(manifest.dependencies || {}).sort(([a], [b]) => compare(a, b))),
    peerDependencies: Object.fromEntries(Object.entries(manifest.peerDependencies || {}).sort(([a], [b]) => compare(a, b))),
    sources: sourceFingerprints, stylesheet: fingerprintFile('styles.css', styleText, ts),
    audit: fingerprintFile('audit.mjs', auditSource, ts),
    generator: fingerprintFile('registry.mjs', generatorSource, ts),
    examplesGenerator: fingerprintFile('registry-examples.mjs', examplesGeneratorSource, ts),
    catalog: fingerprintFile('catalog.json', catalogText, ts), examples: exampleFingerprints,
    exports: [...runtime.keys()].sort(),
  };
  // CRLF checkouts and LF checkouts of the same content share an identity;
  // raw per-file hashes remain available for byte-level diagnostics.
  const snapshot = createHash('sha256').update(JSON.stringify(identity, (key, value) => key === 'rawSha256' ? undefined : value)).digest('hex');
  const provenance = { ...identity, snapshot, entries: {} };
  function fingerprintEntry(entry) {
    const cached = fingerprintCache.get(entry.target);
    if (cached?.content === entry.content) return cached.fingerprint;
    const fingerprint = fingerprintFile(entry.target, entry.content, ts);
    fingerprintCache.set(entry.target, { content: entry.content, fingerprint });
    return fingerprint;
  }
  function addItem(id, item, peerDependencies) {
    const audit = file('.registry/audit.mjs', auditSource, 'scripts/registry-audit.mjs');
    const files = [...item.files, audit];
    const manifestForEntry = {
      schema: 1, registry: 'morphic', entry: id, snapshot, declaredVersion: manifest.version,
      dependencies: item.dependencies || [], peerDependencies,
      files: files.map((entry) => ({ path: entry.target.slice('@ui/morphic/'.length), ...fingerprintEntry(entry) })),
    };
    provenance.entries[id] = { dependencies: item.dependencies || [], peerDependencies, files: manifestForEntry.files };
    items.set(id, { ...item, meta: { morphic: { schema: 1, snapshot, declaredVersion: manifest.version } },
      files: [...files, file(`.registry/${id}.json`, json(manifestForEntry), `registry-metadata/${id}.json`)] });
  }
  for (const [id, value] of entries) {
    const sources = [...new Set([value.filename, ...(value.additional || [])])];
    const exports = sources.map((filename) => {
      const source = slash(path.relative(srcRoot, filename)).replace(/\.(?:ts|tsx)$/, '.js');
      const names = bySource.get(filename).map(({ name, isValue }) => `${isValue ? '' : 'type '}${name}`).sort();
      return `export { ${names.join(', ')} } from './_src/${source}';`;
    });
    const content = `'use client';\n\nimport './styles.css';\n\n${exports.join('\n')}\n`;
    const closure = collect(sources);
    addItem(id, { $schema: itemSchema, name: id, type: 'registry:ui', title: value.name, description: `Editable Morphic ${value.name} source and its required modules.`, ...(closure.dependencies.length ? { dependencies: closure.dependencies } : {}), files: [file(`${id}.ts`, content), ...closure.files, file('styles.css', styleText, 'dist/styles.css')] }, closure.peerDependencies);
  }
  const core = path.join(srcRoot, 'core/index.ts');
  const coreClosure = collect([core]);
  addItem('core', { $schema: itemSchema, name: 'core', type: 'registry:lib', title: 'Morphic core', description: 'Framework-independent geometry, physics and scheduling.', ...(coreClosure.dependencies.length ? { dependencies: coreClosure.dependencies } : {}), files: [file('core.ts', "export * from './_src/core/index.js';\n"), ...coreClosure.files] }, coreClosure.peerDependencies);
  for (const reserved of ['registry', 'examples', 'provenance']) if (items.has(reserved)) throw new Error(`Registry entry ${reserved} conflicts with a generated index`);
  const publicItems = [...entries.keys(), 'core'].sort();
  const index = { $schema: registrySchema, name: 'morphic', homepage: 'https://fantasy194.github.io/morphic/', items: publicItems.map((id) => {
    const item = items.get(id);
    return { ...item, files: item.files.map(({ content, ...rest }) => rest) };
  }) };
  const examples = await buildRegistryExamples({ root, catalog, items, symbols, bySource, kebab });
  return { items, index, graph, publicItems, examples, provenance };
}

export async function writeRegistry(config = options([])) {
  const result = await buildRegistry(config);
  await mkdir(config.outDir, { recursive: true });
  let previous = [];
  try { previous = JSON.parse(await readFile(path.join(config.outDir, 'registry.json'), 'utf8')).items || []; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  await Promise.all([...result.items].map(([name, item]) => writeFile(path.join(config.outDir, `${name}.json`), json(item))));
  const stale = previous.map((item) => item?.name).filter((name) => typeof name === 'string' && /^[a-z0-9-]+$/.test(name) && !result.items.has(name));
  await Promise.all(stale.map((name) => unlink(path.join(config.outDir, `${name}.json`)).catch((error) => { if (error.code !== 'ENOENT') throw error; })));
  await writeFile(path.join(config.outDir, 'registry.json'), json(result.index));
  await writeFile(path.join(config.outDir, 'examples.json'), json(result.examples));
  await writeFile(path.join(config.outDir, 'provenance.json'), json(result.provenance));
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = options(process.argv.slice(2));
  const result = await writeRegistry(config);
  console.log(`Generated ${result.publicItems.length} public entries in ${config.outDir}`);
}
