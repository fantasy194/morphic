import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import ts from 'typescript';

// Library primitives own real input, button and link semantics. Check those
// tags at the consumer boundary, and check native hover hints in both layers.
const controls = new Map(
  Object.entries({
    a: 'Link',
    button: 'Button',
    input: 'Input / Checkbox / Slider',
    label: 'FieldLabel',
    select: 'Select',
    option: 'Select',
    textarea: 'Composer',
    progress: 'MorphicProgress',
    dialog: 'Dialog',
    details: 'Accordion',
    summary: 'Accordion',
  }),
);
const roles = new Set([
  'button',
  'checkbox',
  'combobox',
  'link',
  'listbox',
  'progressbar',
  'radio',
  'searchbox',
  'slider',
  'switch',
  'tab',
  'textbox',
]);
const siteModules = /^(?:\.|react(?:-dom)?(?:\/|$)|@fantasy194\/morphic(?:\/|$)|@fontsource(?:-variable)?\/)/;

function audit(code, file, firstLine = 1, library = false) {
  const tree = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const failures = [];
  const factories = new Set(['createElement']);
  const report = (node, message) => {
    const { line, character } = tree.getLineAndCharacterOfPosition(node.getStart());
    failures.push(`${file}:${line + firstLine}:${character + 1} ${message}`);
  };
  const checkTag = (node, name) => {
    if (!library && controls.has(name))
      report(node, `Use Morphic ${controls.get(name)} instead of <${name}>`);
  };
  const checkModule = (node, specifier) => {
    // Only the registry guide may demonstrate editable shadcn entry points.
    // The site always consumes the same public API as a Git installation.
    const registryEntry =
      file === join('docs', 'registry.md') && /^@\/components\/ui\/morphic\/[a-z][a-z0-9-]*$/.test(specifier);
    if (!library && ((!siteModules.test(specifier) && !registryEntry) || /(?:^|\/)src\//.test(specifier))) {
      report(node, `Use the public Morphic API for site UI. Review import ${specifier}`);
    }
  };
  function visit(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const specifier = node.moduleSpecifier.text;
      checkModule(node, specifier);
      const bindings = node.importClause?.namedBindings;
      if (specifier === 'react' && bindings && ts.isNamedImports(bindings)) {
        for (const item of bindings.elements) {
          if (item.propertyName?.text === 'createElement') factories.add(item.name.text);
        }
      }
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = node.tagName.getText(tree);
      const intrinsic = /^[a-z]/.test(name);
      checkTag(node, name);
      for (const attribute of node.attributes.properties) {
        if (!ts.isJsxAttribute(attribute)) continue;
        const key = attribute.name.getText(tree);
        if (key === 'title' && (intrinsic || ['Button', 'Link', 'Input'].includes(name))) {
          report(attribute, 'Use Tooltip for hover and keyboard hints');
        }
        const init = attribute.initializer;
        const value = init && ts.isJsxExpression(init) ? init.expression : init;
        if (
          !library &&
          intrinsic &&
          (key === 'onClick' || (key === 'role' && value && roles.has(value.text)))
        ) {
          report(attribute, 'Use a Morphic control for this interaction');
        }
      }
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(tree);
      const [tag] = node.arguments;
      if ((callee === 'import' || callee === 'require') && tag && ts.isStringLiteralLike(tag)) {
        checkModule(node, tag.text);
      }
      if (
        (factories.has(callee) || callee.endsWith('.createElement')) &&
        tag &&
        ts.isStringLiteralLike(tag)
      ) {
        checkTag(node, tag.text);
      }
      if (/^(?:window\.)?(alert|confirm|prompt)$/.test(callee)) report(node, 'Use Dialog for site prompts');
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return failures;
}

function auditHtml(html, file, line = 1) {
  const failures = [];
  const markup = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (block, attrs, body, offset) => {
    if (!attrs.includes('importmap')) {
      failures.push(...audit(body, file, line + html.slice(0, offset).split('\n').length - 1));
    }
    return block.replace(/[^\n]/g, ' ');
  });
  // The remaining HTML shell is static. Skip its metadata and static links.
  for (const match of markup.matchAll(/<(button|input|select|textarea|progress|dialog|details)\b/gi)) {
    failures.push(
      `${file}:${line + markup.slice(0, match.index).split('\n').length - 1} Use Morphic ${controls.get(match[1].toLowerCase())}`,
    );
  }
  return failures;
}

test('public pages, examples, recipes and copied snippets use Morphic controls', async () => {
  const failures = [];
  async function scan(dir, library = false) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      if (dir === 'site' && ['checks', 'generated', 'public'].includes(entry.name)) continue;
      const file = join(dir, entry.name);
      if (entry.isDirectory()) await scan(file, library);
      else if (/\.[cm]?[jt]sx?$/.test(file))
        failures.push(...audit(await readFile(file, 'utf8'), file, 1, library));
      else if (file.endsWith('.html')) failures.push(...auditHtml(await readFile(file, 'utf8'), file));
    }
  }
  await scan('site');
  await scan('docs');
  await scan('src', true);
  const guides = (await readdir('docs'))
    .filter((file) => file.endsWith('.md'))
    .map((file) => join('docs', file));
  for (const file of ['README.md', 'README.zh-CN.md', ...guides]) {
    const doc = await readFile(file, 'utf8');
    for (const match of doc.matchAll(/^```([jt]sx?|html)\s*?\r?\n([\s\S]*?)^```/gm)) {
      const firstLine = doc.slice(0, match.index).split('\n').length + 1;
      failures.push(...(match[1] === 'html' ? auditHtml : audit)(match[2], file, firstLine));
    }
  }
  assert.deepEqual(failures, [], failures.join('\n'));
});

test('only the Registry guide uses the editable public entry points', () => {
  const sample = "import { InputGroup } from '@/components/ui/morphic/input-group'";
  const guide = join('docs', 'registry.md');
  assert.deepEqual(audit(sample, guide), []);
  assert.equal(audit(sample, 'site/registry.md').length, 1);
  assert.equal(audit(sample, 'site/studio.tsx').length, 1);
  assert.equal(audit("import('@/components/ui/morphic/_src/components/ui/button')", guide).length, 1);
});

test('component checks distinguish real controls from prose, form structure and component props', () => {
  assert.deepEqual(
    audit('const example = "<input />"; <form><Dialog title="Edit"><Input /></Dialog></form>', 'ok.tsx'),
    [],
  );
  const bad = audit(
    `import { createElement as h } from 'react';
    import { Checkbox } from '@base-ui/react/checkbox';
    <div><input type="checkbox" /><Button title="Edit" /><span role="button" /></div>;
    h('select');`,
    'example.tsx',
  );
  assert.equal(bad.length, 5);
  assert.match(bad.join('\n'), /example.tsx:3:\d+ .*Checkbox/);
  assert.equal(audit(`import('@base-ui/react'); <span role={'switch'} />`, 'lazy.tsx').length, 2);
  assert.equal(audit('<button title="Save" />', 'primitive.tsx', 1, true).length, 1);
  assert.equal(
    auditHtml(
      '<script type="module">import {createElement as h} from "react"; h("button")</script>',
      'cdn.html',
    ).length,
    1,
  );
});
