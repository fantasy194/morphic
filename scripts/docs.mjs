import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const quote = String.fromCharCode(96);
const fence = quote.repeat(3);
const declarationFiles = [
  'controls',
  'layout',
  'liquid',
  'motion',
  'overlays',
  'select',
  'fusion',
  'fusion-field',
  'composer',
  'filter-chips',
  'source-toast',
  'rolling-number',
  'selection',
  'field-surfaces',
  'liquid-tokens',
  'magnetic-stepper',
  'ai-composer',
  'slider',
  'navigation',
  'surface',
  'code-block',
  'table',
  'table-parts',
  'table-cell',
  'table-selection',
  'table-filter',
];
const coreFiles = ['geometry', 'physics', 'scheduler', 'index'];

const clean = (text) => text.replace(/\r\n?/g, '\n').trimEnd() + '\n';
const read = async (root, file) => clean(await readFile(join(root, file), 'utf8'));
const codeBlock = (language, text) => fence + language + '\n' + text.trimEnd() + '\n' + fence;

function declarationNames(node) {
  if (ts.isVariableStatement(node)) {
    return node.declarationList.declarations
      .filter((declaration) => ts.isIdentifier(declaration.name))
      .map((declaration) => declaration.name.text);
  }
  return node.name && ts.isIdentifier(node.name) ? [node.name.text] : [];
}

function declarationModule(filename, text) {
  const source = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const declarations = new Map();
  const imports = [];
  const components = [];
  for (const node of source.statements) {
    if (ts.isImportDeclaration(node)) {
      imports.push(node);
      continue;
    }
    for (const name of declarationNames(node)) {
      declarations.set(name, node);
      const exported = node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
      if (
        exported &&
        /^[A-Z]/.test(name) &&
        (ts.isFunctionDeclaration(node) || ts.isVariableStatement(node))
      ) {
        components.push(name);
      }
    }
  }
  return { source, declarations, imports, components };
}

function componentDeclarations(name, modules) {
  const matching = modules.filter(
    (module) => module.declarations.has(name) && module.components.includes(name),
  );
  if (matching.length !== 1) throw new Error('Cannot find one exported component declaration for ' + name);
  const module = matching[0];
  const queue = [name, name + 'Props'];
  if (name === 'SharedElement') queue.push('SharedLayout');
  const selected = new Set();
  while (queue.length) {
    const candidate = queue.shift();
    const node = module.declarations.get(candidate);
    if (!node || selected.has(node)) continue;
    selected.add(node);
    const visit = (child) => {
      if (ts.isIdentifier(child) && module.declarations.has(child.text)) queue.push(child.text);
      ts.forEachChild(child, visit);
    };
    visit(node);
  }
  const declarations = [...selected]
    .sort((left, right) => left.pos - right.pos)
    .map((node) => node.getFullText(module.source).trim());
  if (!declarations.length) throw new Error('Missing API declaration for ' + name);
  const referenced = new Set();
  const visit = (node) => {
    if (ts.isIdentifier(node)) referenced.add(node.text);
    ts.forEachChild(node, visit);
  };
  for (const node of selected) visit(node);
  const imports = module.imports
    .filter((node) => {
      const clause = node.importClause;
      if (!clause) return false;
      const localNames = [];
      if (clause.name) localNames.push(clause.name.text);
      const bindings = clause.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) localNames.push(bindings.name.text);
      if (bindings && ts.isNamedImports(bindings))
        localNames.push(...bindings.elements.map((element) => element.name.text));
      return localNames.some((local) => referenced.has(local));
    })
    .map((node) =>
      node.getText(module.source).replace(/from ['"]\.\/composer\.js['"]/g, "from '@fantasy194/morphic'"),
    );
  return [...imports, ...declarations].join('\n\n');
}

function exampleImportsComponent(text, component, packageName) {
  const source = ts.createSourceFile('example.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  return source.statements.some((node) => {
    if (
      !ts.isImportDeclaration(node) ||
      !ts.isStringLiteral(node.moduleSpecifier) ||
      node.moduleSpecifier.text !== packageName
    )
      return false;
    const bindings = node.importClause?.namedBindings;
    return (
      bindings &&
      ts.isNamedImports(bindings) &&
      bindings.elements.some((element) => (element.propertyName ?? element.name).text === component)
    );
  });
}

function verifyCatalog(catalog, modules) {
  if (!Array.isArray(catalog) || catalog.length === 0) throw new Error('The component catalog is empty');
  const names = new Set();
  for (const item of catalog) {
    if (!item || !/^[A-Z][A-Za-z0-9]*$/.test(item.name)) throw new Error('Invalid component name in catalog');
    if (names.has(item.name)) throw new Error('Duplicate component in catalog: ' + item.name);
    if (typeof item.group !== 'string' || !item.group.trim() || /[\r\n]/.test(item.group)) {
      throw new Error('A single-line group is required for ' + item.name);
    }
    if (typeof item.description !== 'string' || !item.description.trim() || /[\r\n]/.test(item.description)) {
      throw new Error('A single-line description is required for ' + item.name);
    }
    names.add(item.name);
    componentDeclarations(item.name, modules);
  }
  // MotionProvider is covered by the motion guide. SharedLayout is included
  // on the SharedElement page, since the two are used together.
  const covered = new Set([...names, 'MotionProvider']);
  if (names.has('SharedElement')) covered.add('SharedLayout');
  const exported = modules.flatMap((module) => module.components);
  const missing = exported.filter((name) => !covered.has(name));
  if (missing.length) throw new Error('Public components missing from catalog: ' + missing.join(', '));
}

/** Prepare deterministic documents without changing files. */
export async function prepareDocs(root = projectRoot) {
  const pkg = JSON.parse(await read(root, 'package.json'));
  if (!pkg.homepage) throw new Error('package.json needs a homepage for documentation URLs');
  const homepage = new URL(pkg.homepage.endsWith('/') ? pkg.homepage : pkg.homepage + '/');
  if (!/^https?:$/.test(homepage.protocol)) throw new Error('The documentation homepage must be HTTP(S)');
  const link = (path) => new URL(path, homepage).href;
  const catalog = JSON.parse(await read(root, 'site/catalog.json'));
  const declarationTexts = await Promise.all(
    declarationFiles.map((file) => read(root, 'dist/' + file + '.d.ts')),
  );
  const modules = declarationTexts.map((text, index) =>
    declarationModule(declarationFiles[index] + '.d.ts', text),
  );
  verifyCatalog(catalog, modules);

  const [start, motion, design, inputs, tableGuide, ...core] = await Promise.all([
    read(root, 'docs/getting-started.md'),
    read(root, 'docs/motion.md'),
    read(root, 'docs/design-language.md'),
    read(root, 'docs/inputs.md'),
    read(root, 'docs/data.md'),
    ...coreFiles.map((file) => read(root, 'dist/core/' + file + '.d.ts')),
  ]);
  const outputs = new Map();
  outputs.set('site/public/index.md', start);
  outputs.set('site/public/docs/getting-started.md', start);
  outputs.set('site/public/docs/motion.md', motion);
  outputs.set('site/public/docs/design-language.md', design);
  outputs.set('site/public/docs/inputs.md', inputs);
  const data = clean(
    [
      tableGuide.trimEnd(),
      '',
      '## Tasks.tsx',
      '',
      codeBlock('tsx', await read(root, 'site/recipes/Tasks.tsx')),
      '',
      '## tasks.css',
      '',
      codeBlock('css', await read(root, 'site/recipes/tasks.css')),
    ].join('\n'),
  );
  outputs.set('site/public/docs/data.md', data);
  const composition = clean(
    [
      '# Playlist explorer',
      '',
      'Copy both files into the same directory after following the [getting started guide](' +
        link('docs/getting-started.md') +
        ').',
      '',
      'Choosing a playlist changes one piece of state. Two covers exchange places in the same SharedLayout. Each cover has a stable layoutId and a single destination. Only the artwork moves, leaving button focus and hit targets intact.',
      '',
      'Keep RollingNumber mounted to preserve digit positions. Key Stagger by the selected playlist to reveal the new tracks in order. The track names and counts are sample data.',
      '',
      '## Mixes.tsx',
      '',
      codeBlock('tsx', await read(root, 'site/recipes/Mixes.tsx')),
      '',
      '## mixes.css',
      '',
      codeBlock('css', await read(root, 'site/recipes/mixes.css')),
    ].join('\n'),
  );
  outputs.set('site/public/docs/composition.md', composition);

  const groups = new Map();
  const componentPages = [];
  for (const item of catalog) {
    const example = await read(root, 'site/examples/' + item.name + '.tsx');
    if (!exampleImportsComponent(example, item.name, pkg.name)) {
      throw new Error('Example must import ' + item.name + ' from ' + pkg.name);
    }
    const api = componentDeclarations(item.name, modules);
    const path = 'docs/components/' + item.name + '.md';
    const page = clean(
      [
        '# ' + item.name,
        '',
        item.description,
        '',
        'See the [getting started guide](' +
          link('docs/getting-started.md') +
          ') for installation and theme setup.',
        '',
        '## Example',
        '',
        'This example comes from the running component playground.',
        '',
        codeBlock('tsx', example),
        '',
        '## TypeScript API',
        '',
        'Declarations below are generated from the library build.',
        '',
        codeBlock('ts', api),
      ].join('\n'),
    );
    outputs.set('site/public/' + path, page);
    componentPages.push({ name: item.name, path, page });
    if (!groups.has(item.group)) groups.set(item.group, []);
    groups.get(item.group).push(item);
  }

  const index = [
    '# Morphic',
    '',
    '> Morphic is an MIT-licensed React component library for flat, fluid interfaces with shared elements, staggered springs, rolling numbers and precise liquid geometry.',
    '',
    'Package ' +
      quote +
      pkg.name +
      quote +
      '. Import the stylesheet once from ' +
      quote +
      pkg.name +
      '/styles.css' +
      quote +
      '.',
    '',
    'Morphic uses React, custom SVG surfaces and unstyled Base UI primitives. MotionProvider controls springs, superellipse (corner exponent 2–5, default 3) and fusionBlur (joint softness 0–10, default 4). Choose data-mp-palette (violet, blue, teal, amber, rose, slate) independently of data-mp-theme (light or dark). Set --mp-feedback (0–1.5, default 1) to tune hover and press travel. Set --mp-elevation (0–1.5, default 1) for shadows on floating panels. Use --mp-focus-size, --mp-focus-span and --mp-focus-wash to tune the focus mark and field tint. Keep keyboard focus separate from selection. Keep labels, icons and hit targets outside filters. Respect system reduced motion and wait for the application to confirm state changes.',
    '',
    '## Guides',
    '',
    '- [Getting started](' +
      link('docs/getting-started.md') +
      ') — installation, theme and the first component.',
    '- [Motion](' + link('docs/motion.md') + ') — shared settings, springs, layout, stagger and geometry.',
    '- [Design language](' + link('docs/design-language.md') + ') — interaction principles and guardrails.',
    '- [Morphic Input](' + link('docs/inputs.md') + ') — six patterns with stable text and native editing.',
    '- [Morphic Data](' +
      link('docs/data.md') +
      ') — table contracts and a project task example including styles.',
    '- [Playlist explorer](' +
      link('docs/composition.md') +
      ') — combine shared covers, rolling counts and staggered tracks.',
    '- [Complete LLM context](' +
      link('llms-full.txt') +
      ') — all guides, examples and TypeScript declarations in one file.',
  ];
  for (const [group, items] of groups) {
    index.push('', '## ' + group, '');
    for (const item of items) {
      index.push(
        '- [' + item.name + '](' + link('docs/components/' + item.name + '.md') + ') — ' + item.description,
      );
    }
  }

  const indexText = clean(index.join('\n'));
  const full = [
    '# Morphic — complete documentation',
    '',
    '> Package ' +
      pkg.name +
      ', version ' +
      pkg.version +
      '. Generated from the guides, runnable examples and TypeScript declaration files.',
    '',
    'The component documentation and source code share the same build. Apply semantic changes only after the application confirms them.',
    '',
    '---',
    '',
    start.trimEnd(),
    '',
    '---',
    '',
    motion.trimEnd(),
    '',
    '---',
    '',
    design.trimEnd(),
    '',
    '---',
    '',
    inputs.trimEnd(),
    '',
    '---',
    '',
    data.trimEnd(),
    '',
    '---',
    '',
    composition.trimEnd(),
    '',
    '---',
    '',
    '# Components',
    '',
    ...componentPages.flatMap(({ page }) => [page.trimEnd(), '', '---', '']),
    '# Motion API declarations',
    '',
    codeBlock('ts', declarationTexts[declarationFiles.indexOf('motion')]),
    '',
    '# Geometry and spring core declarations',
    '',
    'Import these APIs from ' + quote + pkg.name + '/core' + quote + '.',
    '',
    ...coreFiles.flatMap((name, index) => ['## ' + name, '', codeBlock('ts', core[index]), '']),
  ];
  const fullText = clean(full.join('\n'));
  outputs.set('llms.txt', indexText);
  outputs.set('llms-full.txt', fullText);
  outputs.set('site/public/llms.txt', indexText);
  outputs.set('site/public/llms-full.txt', fullText);

  // All documentation links under this site must point at an output of this
  // very build. External links in the source guides are left untouched.
  const indexLinks = [...indexText.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map((match) => match[1]);
  for (const address of indexLinks) {
    const url = new URL(address);
    if (url.origin !== homepage.origin || !url.pathname.startsWith(homepage.pathname)) continue;
    const path = decodeURIComponent(url.pathname.slice(homepage.pathname.length));
    if (!outputs.has('site/public/' + path)) throw new Error('Missing documentation link: ' + address);
  }
  return {
    outputs,
    catalog,
    exportedComponents: modules.flatMap((module) => module.components),
    homepage: homepage.href,
  };
}

/** Write the public site files and the two committed context files. */
export async function writeDocs(root = projectRoot) {
  const result = await prepareDocs(root);
  const componentDir = join(root, 'site/public/docs/components');
  await mkdir(componentDir, { recursive: true });
  // This directory is owned by the generator. Remove old Markdown pages when
  // a component leaves the catalog, without touching other file types.
  const expectedPages = new Set(result.catalog.map((item) => item.name + '.md'));
  for (const entry of await readdir(componentDir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.md') && !expectedPages.has(entry.name)) {
      await unlink(join(componentDir, entry.name));
    }
  }
  await Promise.all(
    [...result.outputs].map(async ([file, text]) => {
      const output = join(root, file);
      await mkdir(dirname(output), { recursive: true });
      await writeFile(output, text, 'utf8');
    }),
  );
  return result;
}

/** Check committed LLM context without requiring generated site files. */
export async function checkDocs(root = projectRoot) {
  const result = await prepareDocs(root);
  const stale = [];
  for (const file of ['llms.txt', 'llms-full.txt']) {
    let actual;
    try {
      actual = await readFile(join(root, file), 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (actual !== result.outputs.get(file)) stale.push(file);
  }
  return { ...result, stale };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (process.argv.includes('--check')) {
      const result = await checkDocs();
      if (result.stale.length) {
        console.error(
          'Generated documentation is stale: ' + result.stale.join(', ') + '. Run npm run build:docs.',
        );
        process.exitCode = 1;
      } else {
        console.log('LLM documentation is current for ' + result.catalog.length + ' components.');
      }
    } else {
      const result = await writeDocs();
      console.log('Generated LLM documentation and ' + result.catalog.length + ' component pages.');
    }
  } catch (error) {
    console.error('Documentation generation failed: ' + error.message);
    process.exitCode = 1;
  }
}
