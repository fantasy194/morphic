import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const quote = String.fromCharCode(96);
const fence = quote.repeat(3);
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
      // One public name can have several TypeScript overloads. Keep each
      // signature and its parameter types, but list the component only once.
      if (!declarations.has(name)) declarations.set(name, []);
      declarations.get(name).push(node);
      const exported = node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
      if (
        exported &&
        /^[A-Z]/.test(name) &&
        (ts.isFunctionDeclaration(node) || ts.isVariableStatement(node))
      ) {
        if (!components.includes(name)) components.push(name);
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
  if (name === 'Icon') queue.push('iconNames');
  if (name === 'MorphicProvider') queue.push('morphicPalettes');
  if (name === 'Button') queue.push('buttonVariants');
  if (name === 'InputGroup')
    queue.push('InputGroupInput', 'InputGroupAddon', 'InputGroupText', 'InputGroupButton');
  if (name === 'Calendar') queue.push('formatCalendarRange');
  if (name === 'ActivityProvider') queue.push('usePageActivity');
  if (name === 'MorphicSortButton') queue.push('getRowActivationProps');
  if (name === 'ToastViewport') queue.push('createToastStore', 'useToastItems');
  if (name === 'SharedElement') queue.push('SharedLayout');
  const selected = new Set();
  while (queue.length) {
    const candidate = queue.shift();
    for (const node of module.declarations.get(candidate) ?? []) {
      if (selected.has(node)) continue;
      selected.add(node);
      const visit = (child) => {
        if (ts.isIdentifier(child) && module.declarations.has(child.text)) queue.push(child.text);
        ts.forEachChild(child, visit);
      };
      visit(node);
    }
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
      node
        .getText(module.source)
        .replace(/from ['"](?:\.\.?\/)+[\w/-]+\.js['"]/g, "from '@fantasy194/morphic'"),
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
  const roots = new Map();
  const names = new Set();
  const ids = new Set();
  for (const item of catalog) {
    if (!item || !/^[A-Z][A-Za-z0-9]*$/.test(item.name)) throw new Error('Invalid example name in catalog');
    if (names.has(item.name)) throw new Error('Duplicate example in catalog: ' + item.name);
    if (typeof item.description !== 'string' || !item.description.trim() || /[\r\n]/.test(item.description)) {
      throw new Error('A single-line description is required for ' + item.name);
    }
    names.add(item.name);
    if (item.family) {
      if (item.group || !/^[a-z][A-Za-z0-9]*$/.test(item.exampleKey ?? ''))
        throw new Error('Examples need a key and inherit their group: ' + item.name);
      continue;
    }
    if (!item.group?.trim() || /[\r\n]/.test(item.group) || item.exampleKey) {
      throw new Error('A single-line group is required for ' + item.name);
    }
    const id = item.component ?? item.name;
    if (ids.has(id)) throw new Error('Two pages for the same component: ' + id);
    roots.set(item.name, { id, root: item, examples: [item] });
    ids.add(id);
  }
  for (const item of catalog) {
    if (!item.family) continue;
    const family = roots.get(item.family);
    if (!family || family.examples.some((entry) => entry.exampleKey === item.exampleKey))
      throw new Error('Missing parent or duplicate example key for ' + item.name);
    family.examples.push(item);
  }
  const exported = modules.flatMap((module) => module.components);
  // MotionProvider is covered by the motion guide. SharedLayout is included on SharedElement.
  const covered = new Set(['MotionProvider']);
  if (roots.has('SharedElement')) covered.add('SharedLayout');
  if (catalog.some(({ name }) => name === 'InputGroup')) {
    for (const name of ['InputGroupInput', 'InputGroupAddon', 'InputGroupText', 'InputGroupButton'])
      covered.add(name);
  }
  for (const { examples } of roots.values()) {
    for (const item of examples) {
      if (examples.length > 1 && !(item.example?.en && item.example.zh))
        throw new Error('Missing example label for ' + item.name);
      const component = item.component ?? item.name;
      if (!exported.includes(component)) throw new Error('Missing component for ' + item.name);
      covered.add(component);
      if (exported.includes(item.name)) covered.add(item.name);
    }
  }
  const missing = exported.filter((name) => !covered.has(name));
  if (missing.length) throw new Error('Public components missing from catalog: ' + missing.join(', '));
  return [...roots.values()];
}

/** Prepare deterministic documents without changing files. */
export async function prepareDocs(root = projectRoot) {
  const pkg = JSON.parse(await read(root, 'package.json'));
  if (!pkg.homepage) throw new Error('package.json needs a homepage for documentation URLs');
  const homepage = new URL(pkg.homepage.endsWith('/') ? pkg.homepage : pkg.homepage + '/');
  if (!/^https?:$/.test(homepage.protocol)) throw new Error('The documentation homepage must be HTTP(S)');
  const link = (path) => new URL(path, homepage).href;
  const catalog = JSON.parse(await read(root, 'site/catalog.json'));
  // The public barrel determines which declarations are documented. Explicit
  // re-exports must not make private module helpers into documentation pages.
  const barrel = ts.createSourceFile(
    'index.d.ts',
    await read(root, 'dist/index.d.ts'),
    ts.ScriptTarget.Latest,
    true,
  );
  const exports = new Map();
  for (const statement of barrel.statements) {
    if (!ts.isExportDeclaration(statement) || !statement.moduleSpecifier) continue;
    const path = statement.moduleSpecifier.text.match(/^\.\/([\w/-]+)\.js$/)?.[1];
    if (!path || path.includes('..')) throw new Error('Unexpected module path in the public barrel');
    const names =
      statement.exportClause && ts.isNamedExports(statement.exportClause)
        ? new Set(statement.exportClause.elements.map((element) => element.name.text))
        : null;
    exports.set(path, names);
  }
  const declarationFiles = [...exports.keys()];
  const declarationTexts = await Promise.all(
    declarationFiles.map((file) => read(root, 'dist/' + file + '.d.ts')),
  );
  const modules = declarationTexts.map((text, index) => {
    const file = declarationFiles[index];
    const module = declarationModule(file + '.d.ts', text);
    const names = exports.get(file);
    if (names) module.components = module.components.filter((name) => names.has(name));
    return module;
  });
  const families = verifyCatalog(catalog, modules);

  const [start, motion, design, registry, inputs, tableGuide, ...core] = await Promise.all([
    read(root, 'docs/getting-started.md'),
    read(root, 'docs/motion.md'),
    read(root, 'docs/design-language.md'),
    read(root, 'docs/registry.md'),
    read(root, 'docs/inputs.md'),
    read(root, 'docs/data.md'),
    ...coreFiles.map((file) => read(root, 'dist/core/' + file + '.d.ts')),
  ]);
  const outputs = new Map();
  const cdn = await read(root, 'docs/cdn.html');
  outputs.set('site/public/cdn.html', cdn);
  outputs.set('site/public/index.md', start);
  outputs.set('site/public/docs/getting-started.md', start);
  outputs.set('site/public/docs/motion.md', motion);
  outputs.set('site/public/docs/design-language.md', design);
  outputs.set('site/public/docs/registry.md', registry);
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
      '',
      '## Activity.tsx',
      '',
      codeBlock('tsx', await read(root, 'site/recipes/Activity.tsx')),
      '',
      '## activity.css',
      '',
      codeBlock('css', await read(root, 'site/recipes/activity.css')),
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
  const api = {};
  const exported = new Set(modules.flatMap((module) => module.components));
  for (const { id, root: item, examples } of families) {
    const snippets = [];
    const publicNames = new Set();
    for (const entry of examples) {
      const example = await read(root, 'site/examples/' + entry.name + '.tsx');
      const name = entry.component ?? entry.name;
      if (!exampleImportsComponent(example, name, pkg.name)) {
        throw new Error(entry.name + ' must import ' + name + ' from ' + pkg.name);
      }
      publicNames.add(name);
      if (examples.length > 1) snippets.push('### ' + entry.example.en, '');
      if (entry !== item) snippets.push(entry.description, '');
      snippets.push(codeBlock('tsx', example), '');
    }
    const compatibility = examples
      .map(({ name }) => name)
      .filter((name) => exported.has(name) && !publicNames.has(name));
    const declarations = [];
    for (const name of [...publicNames, ...compatibility]) {
      api[name] = componentDeclarations(name, modules);
      if (name === compatibility[0])
        declarations.push(
          '### Earlier entry points',
          '',
          'Existing imports can continue to use these names. The examples above use the shared API.',
          '',
        );
      declarations.push(codeBlock('ts', api[name]), '');
    }
    const page = clean(
      [
        '# ' + id,
        '',
        item.description,
        '',
        'See the [getting started guide](' +
          link('docs/getting-started.md') +
          ') for installation and theme setup.',
        '',
        examples.length > 1 ? '## Examples' : '## Example',
        '',
        ...snippets,
        '## TypeScript API',
        '',
        'Declarations below are generated from the library build.',
        '',
        ...declarations,
      ].join('\n'),
    );
    // Keep links from older versions functional without repeating pages in either index.
    for (const name of new Set([id, ...publicNames, ...examples.map(({ name }) => name)])) {
      const path = 'site/public/docs/components/' + name + '.md';
      if (outputs.has(path)) throw new Error('Duplicate component URL: ' + name);
      outputs.set(path, page);
    }
    componentPages.push({ name: id, page });
    if (!groups.has(item.group)) groups.set(item.group, []);
    groups.get(item.group).push({ name: id, description: item.description, examples });
  }
  outputs.set('site/generated/api.json', JSON.stringify(api) + '\n');

  const install = `npm install git+https://github.com/${pkg.repository.replace(/^github:/, '')}.git#v${pkg.version}`;
  const installation =
    'Install the GitHub tag with ' +
    quote +
    install +
    quote +
    '. Use Git and Node 22.12+ with install scripts enabled. For editable shadcn source, r/examples.json lists the required entries and local imports for each example. Keep entries on the same registry snapshot.';
  const index = [
    '# Morphic',
    '',
    '> Morphic is an MIT-licensed React component library for flat, fluid interfaces. Preserve identity when a control changes shape. Use motion to show where a surface comes from, what a gesture controls or which digits changed. Keep focus, editing and the accepted result clear without animation.',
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
    installation,
    '',
    'MorphicProvider scopes palette, mode, density and motion. Set palette="shadcn" to read host CSS roles. The package includes compiled, prefixed Tailwind v4 utilities without preflight. InputGroup composes one Input with optional adornments and actions. Use buttonVariants for button styling and cn to resolve mp: class conflicts.',
    '',
    'Morphic uses React, custom SVG surfaces and unstyled Base UI primitives. MotionProvider controls springs, superellipse (corner exponent 2–5, default 3) and fusionBlur (joint softness 0–10, default 4). Choose data-mp-palette (violet, blue, teal, aqua, cyan, amber, rose, slate) independently of data-mp-theme (light or dark). Set --mp-feedback (0–1.5, default 1) to tune hover and press travel. Use --mp-stroke-width for field, button, chip and panel outlines and dividers. ScrollArea and ScrollEdges blend into the nearest surface. Set --mp-scroll-edge-size for depth or --mp-scroll-edge-color for an explicit solid tone. Use --mp-floating for the panel fill and --mp-floating-border for its solid outline. Input loading animates a traveling wave around the editable text. Set loading={{ period: 1.28, dots: true, paused: false }} to control the effect. Set minDistance={0} on FusionField to allow full overlap and pull the merged handle apart again. Use --mp-focus-size, --mp-focus-span and --mp-focus-wash to tune the focus mark and field tint. Keep keyboard focus separate from selection. Keep labels, icons and hit targets outside liquid filters. Use Icon for Lucide symbols and TextTransition for short accepted text changes. Respect system reduced motion and wait for the application to confirm state changes.',
    '',
    'For a compact desktop form, set density="compact" on Input (32px tall, native numeric size preserved) and size="compact" on Switch, RadioGroup or SegmentedControl. A compact Switch has a 32×18px track inside a 44×32px pointer target that grows to 44×44px on touch devices.',
    '',
    '## Guides',
    '',
    '- [Getting started](' +
      link('docs/getting-started.md') +
      ') — installation, theme and the first component.',
    '- [Browser example](' + link('cdn.html') + ') — audio controls loaded from a GitHub tag via jsDelivr.',
    '- [Motion](' + link('docs/motion.md') + ') — shared settings, springs, layout, stagger and geometry.',
    '- [Registry](' +
      link('docs/registry.md') +
      ') — install editable components and their examples with shadcn.',
    '- [Design language](' + link('docs/design-language.md') + ') — interaction principles and guardrails.',
    '- [Morphic Input](' + link('docs/inputs.md') + ') — six patterns with stable text and native editing.',
    '- [Morphic Data](' +
      link('docs/data.md') +
      ') — table contracts, a project task table and a calendar with a linked chart and timeline.',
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
        '- [' +
          item.name +
          '](' +
          link('docs/components/' + item.name + '.md') +
          ') — ' +
          item.description +
          (item.examples.length > 1
            ? ' Examples include ' + item.examples.map((entry) => entry.example.en).join(', ') + '.'
            : ''),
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
    installation,
    '',
    'The component documentation and source code share the same build. Apply semantic changes only after the application confirms them.',
    '',
    '---',
    '',
    start.trimEnd(),
    '',
    '## Standalone jsDelivr example',
    '',
    codeBlock('html', cdn.trimEnd()),
    '',
    '---',
    '',
    motion.trimEnd(),
    '',
    '---',
    '',
    design.trimEnd(),
    '',
    registry.trimEnd(),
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
    codeBlock('ts', declarationTexts[declarationFiles.indexOf('motion/provider')]),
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
    families,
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
  for (const entry of await readdir(componentDir, { withFileTypes: true })) {
    if (
      entry.isFile() &&
      entry.name.endsWith('.md') &&
      !result.outputs.has('site/public/docs/components/' + entry.name)
    ) {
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
        console.log('LLM documentation is current for ' + result.families.length + ' components.');
      }
    } else {
      const result = await writeDocs();
      console.log('Generated LLM documentation and ' + result.families.length + ' component pages.');
    }
  } catch (error) {
    console.error('Documentation generation failed: ' + error.message);
    process.exitCode = 1;
  }
}
