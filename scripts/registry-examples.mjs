import { readFile } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';

const library = '@fantasy194/morphic';
const target = '@/components/ui/morphic/';
const hostPackages = new Set(['react', 'react-dom']);

function packageName(specifier) {
  const parts = specifier.split('/');
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

// A child such as InputGroupAddon or a type such as InputProps belongs to the
// longest public runtime prefix from the same source module, when one exists.
function parentName(name, exports) {
  return exports.filter(({ name: candidate, isValue }) => {
    if (!isValue || candidate === name || candidate.length >= name.length) return false;
    const prefix = name.slice(0, candidate.length);
    const next = name[candidate.length];
    return prefix.toLowerCase() === candidate.toLowerCase() && /[A-Z]/.test(next);
  }).sort((a, b) => b.name.length - a.name.length)[0]?.name;
}

export async function buildRegistryExamples({ root, catalog, items, symbols, bySource, kebab }) {
  const examples = {};
  for (const entry of catalog) {
    if (Object.hasOwn(examples, entry.name)) throw new Error(`Duplicate example name ${entry.name}`);
    const filename = path.join(root, 'site/examples', `${entry.name}.tsx`);
    const text = await readFile(filename, 'utf8');
    const source = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const diagnostics = source.parseDiagnostics;
    if (diagnostics.length) throw new Error(`Cannot parse example ${entry.name}: ${diagnostics[0].messageText}`);
    const imports = source.statements.filter(ts.isImportDeclaration);
    const libraryImports = imports.filter((statement) => ts.isStringLiteral(statement.moduleSpecifier) && statement.moduleSpecifier.text === library);
    if (!libraryImports.length) throw new Error(`Example ${entry.name} must import ${library}`);
    const specs = [];
    for (const statement of libraryImports) {
      const clause = statement.importClause;
      if (!clause || clause.name || !clause.namedBindings || !ts.isNamedImports(clause.namedBindings) || statement.attributes) {
        throw new Error(`Example ${entry.name} needs explicit named ${library} imports`);
      }
      for (const node of clause.namedBindings.elements) {
        const name = (node.propertyName || node.name).text;
        const symbol = symbols.get(name);
        if (!symbol) throw new Error(`Example ${entry.name} imports unknown Morphic export ${name}`);
        const typeOnly = clause.isTypeOnly || node.isTypeOnly;
        if (!typeOnly && !symbol.isValue) throw new Error(`Example ${entry.name} must import ${name} as a type`);
        specs.push({ name, symbol, statement, node, typeOnly });
      }
    }
    const primaryName = entry.component || entry.family || entry.name;
    const primary = symbols.get(primaryName);
    const primaryId = kebab(primaryName);
    const assignments = new Map();
    for (const spec of specs) {
      const from = bySource.get(spec.symbol.filename);
      let id;
      // The example's component family is the most meaningful entry for its own source.
      if (primary?.filename === spec.symbol.filename && items.has(primaryId)) id = primaryId;
      else {
        const parent = parentName(spec.name, from);
        if (parent) id = kebab(parent);
        else if (spec.symbol.isValue && /^[a-z]/.test(spec.name)) {
          // Helpers from the same module can share the first imported entry.
          const peers = specs.filter((other) => other.symbol.filename === spec.symbol.filename && other.symbol.isValue);
          const component = peers.find((other) => /^[A-Z]/.test(other.name));
          const helper = peers.find((other) => /^[a-z]/.test(other.name));
          id = kebab(component?.name || helper?.name || spec.name);
        } else if (spec.symbol.isValue) id = kebab(spec.name);
        else {
          const peer = specs.find((other) => other.symbol.filename === spec.symbol.filename && other.symbol.isValue);
          const fallback = from.find((other) => other.isValue);
          id = kebab(peer?.name || fallback?.name || '');
        }
      }
      const item = items.get(id);
      if (!item) throw new Error(`Example ${entry.name} has no registry entry for ${spec.name} (${id})`);
      // Entry wrappers expose all public names in their source module. Check it
      // rather than guessing from a spelling or from the catalog alone.
      const wrapper = ts.createSourceFile(`${id}.ts`, item.files[0].content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
      const names = new Set(wrapper.statements.flatMap((node) => ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause)
        ? node.exportClause.elements.map((element) => element.name.text) : []));
      if (!names.has(spec.name)) throw new Error(`Registry entry ${id} does not export ${spec.name} required by ${entry.name}`);
      assignments.set(spec, id);
    }
    const ids = [...new Set(specs.map((spec) => assignments.get(spec)))];
    const availablePackages = new Set(ids.flatMap((id) => (items.get(id).dependencies || []).map((dependency) => {
      const separator = dependency.lastIndexOf('@');
      return separator > 0 ? dependency.slice(0, separator) : dependency;
    })));
    for (const statement of imports) {
      if (!ts.isStringLiteral(statement.moduleSpecifier)) throw new Error(`Example ${entry.name} has an unsupported import`);
      const value = statement.moduleSpecifier.text;
      if (value === library) continue;
      if (value.startsWith('.') || value.startsWith('/') || (!hostPackages.has(packageName(value)) && !availablePackages.has(packageName(value)))) {
        throw new Error(`Example ${entry.name} requires unsupported import ${value}`);
      }
    }
    const edits = libraryImports.map((statement) => {
      const groups = new Map();
      for (const spec of specs.filter((item) => item.statement === statement)) {
        const id = assignments.get(spec);
        if (!groups.has(id)) groups.set(id, []);
        const name = spec.node.getText(source);
        groups.get(id).push(spec.typeOnly && !spec.node.isTypeOnly ? `type ${name}` : name);
      }
      const replacement = [...groups].map(([id, names]) => `import { ${names.join(', ')} } from '${target}${id}';`).join('\n');
      return { start: statement.getStart(source), end: statement.end, replacement };
    }).sort((a, b) => b.start - a.start);
    let rewritten = text;
    for (const edit of edits) rewritten = rewritten.slice(0, edit.start) + edit.replacement + rewritten.slice(edit.end);
    examples[entry.name] = { items: ids, source: rewritten };
  }
  return examples;
}
