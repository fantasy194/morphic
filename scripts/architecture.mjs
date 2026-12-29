import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFile(path.join(root, file), 'utf8');
const layers = {
  core: [],
  lib: ['core'],
  hooks: ['lib', 'core'],
  motion: ['lib', 'hooks', 'core'],
  primitives: ['lib', 'core', 'hooks', 'motion'],
  ui: ['lib', 'core', 'hooks', 'motion', 'primitives'],
  data: ['lib', 'core', 'hooks', 'motion', 'primitives', 'ui'],
};
function layer(file) {
  if (file === 'src/index.ts') return 'public';
  const match = /^src\/(?:(?:components\/(ui|data))|(core|lib|hooks|motion|primitives))\//.exec(file);
  return match?.[1] || match?.[2];
}

// Include type-only imports, re-exports and literal dynamic imports. The core
// must be copyable on its own. An upward edge also inflates registry closures.
export function moduleProblems(file, source) {
  const from = layer(file);
  const problems = [];
  const report = (code, detail) => problems.push({ code, file, detail });
  if (!from) report('unknown-layer', 'Choose a layer for this module.');
  for (const { fileName: specifier } of ts.preProcessFile(source, true, true).importedFiles) {
    if (specifier.startsWith('.')) {
      const target = path.posix.join(path.posix.dirname(file), specifier);
      const to = layer(target);
      if (!to || to === 'public' || (from !== 'public' && from !== to && !layers[from]?.includes(to))) {
        report('upward-import', target);
      }
    } else if (from === 'core') {
      report('core-dependency', specifier);
    } else if (specifier.startsWith('@fantasy194/morphic')) {
      report('self-import', specifier);
    } else if (specifier === 'lucide-react' && file !== 'src/primitives/icon.tsx') {
      report('icon-bypass', 'Use Icon to share stroke, size and accessible naming.');
    }
  }
  return problems;
}

function utilities(text) {
  return [...text.matchAll(/(?:['"\x60\s])(mp:[^\s'"\x60]+)/g)].map((match) => match[1]);
}

export function compiledProblems(css, classes) {
  const problems = [];
  const report = (code, detail) => problems.push({ code, file: 'dist/styles.css', detail });
  if (/@(?:theme|source|import|tailwind)\b/.test(css))
    report('uncompiled-css', 'The package requires a CSS build.');
  if (/@layer\s+base\s*\{|--tw-/.test(css))
    report('host-reset', 'Check preflight and shared Tailwind properties.');
  const selectors = new Set(
    [...css.matchAll(/\.(mp\\:(?:\\.|[\w-])+)/g)].map((match) => match[1].replace(/\\(.)/g, '$1')),
  );
  for (const name of classes) if (!selectors.has(name)) report('missing-utility', name);
  return problems;
}

export async function inspectArchitecture({ compiled = false } = {}) {
  const findings = [];
  const classes = new Set();
  const modules = {};
  let slots = 0;
  let variants = 0;
  const files = [];
  for (const dir of ['src', 'site/examples', 'site/recipes']) {
    for (const item of await readdir(path.join(root, dir), { recursive: true, withFileTypes: true })) {
      if (item.isFile() && /\.tsx?$/.test(item.name)) {
        files.push(path.relative(root, path.join(item.parentPath, item.name)).replaceAll('\\', '/'));
      }
    }
  }
  for (const file of files.sort()) {
    const source = await read(file);
    if (file.startsWith('src/')) {
      const key = layer(file);
      modules[key] = (modules[key] || 0) + 1;
      findings.push(...moduleProblems(file, source));
      slots += source.match(/\bdata-slot=/g)?.length ?? 0;
      variants += source.match(/\bcva\(/g)?.length ?? 0;
    }
    for (const name of utilities(source)) {
      if (name.includes('$' + '{')) findings.push({ code: 'dynamic-utility', file, detail: name });
      if (/\[#[\da-f]{3,8}\]/i.test(name)) findings.push({ code: 'literal-color', file, detail: name });
      classes.add(name);
    }
  }
  const catalog = JSON.parse(await read('site/catalog.json'));
  const families = new Set(catalog.map((item) => item.family || item.name));
  const examples = new Set(catalog.map((item) => item.name));
  for (const name of examples) {
    const file = 'site/examples/' + name + '.tsx';
    if (!files.includes(file)) findings.push({ code: 'missing-example', file, detail: name });
  }
  const stats = {
    modules,
    slots,
    variants,
    utilities: classes.size,
    families: families.size,
    examples: examples.size,
  };
  if (compiled) {
    const css = await read('dist/styles.css');
    stats.cssBytes = Buffer.byteLength(css);
    findings.push(...compiledProblems(css, classes));
  }
  return { scope: compiled ? 'source-and-package' : 'source', stats, findings };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await inspectArchitecture({ compiled: process.argv.includes('--compiled') });
  console.log(JSON.stringify(result, null, 2));
  if (result.findings.length) process.exitCode = 1;
}
