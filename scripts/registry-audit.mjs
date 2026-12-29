import { createHash } from 'node:crypto';
import { readdir, readFile, realpath } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const slash = (value) => value.replaceAll('\\', '/');
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const isCode = (name) => /\.(?:ts|tsx|js|jsx|mjs)$/.test(name);

// shadcn formats copied TypeScript. Hash its printed syntax so formatting and
// comments do not look like code changes. Raw hashes remain in the manifest.
export function fingerprintFile(name, content, ts) {
  const rawSha256 = sha256(content);
  const lineEndingSha256 = sha256(content.replace(/\r\n/g, '\n'));
  if (!isCode(name)) {
    return { rawSha256, lineEndingSha256, canonicalSha256: lineEndingSha256, normalizer: 'text-lf-v1' };
  }
  if (!ts) return { rawSha256, lineEndingSha256, normalizer: 'typescript-printer-v1' };
  const kind = name.endsWith('.tsx') ? ts.ScriptKind.TSX : name.endsWith('.jsx') ? ts.ScriptKind.JSX : /\.(?:js|mjs)$/.test(name) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const source = ts.createSourceFile(name, content, ts.ScriptTarget.Latest, true, kind);
  if (source.parseDiagnostics.length) return { rawSha256, lineEndingSha256, normalizer: 'typescript-printer-v1', parseError: true };
  const printer = ts.createPrinter({ removeComments: true, newLine: ts.NewLineKind.LineFeed });
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.JSX, content);
  const directives = [];
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (token !== ts.SyntaxKind.SingleLineCommentTrivia && token !== ts.SyntaxKind.MultiLineCommentTrivia) continue;
    const comment = scanner.getTokenText();
    if (/@ts-(?:check|nocheck|ignore|expect-error)\b|@jsx(?:ImportSource|Runtime)?\b|[#@]__PURE__|^\/\/\/\s*<reference\b/.test(comment)) {
      directives.push(comment.replace(/\s+/g, ' ').trim());
    }
  }
  return {
    rawSha256,
    lineEndingSha256,
    canonicalSha256: sha256(printer.printFile(source)),
    directivesSha256: sha256(JSON.stringify(directives)),
    normalizer: 'typescript-printer-v1',
    normalizerVersion: ts.version,
  };
}

function inside(root, filename) {
  const relative = path.relative(root, filename);
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

function validRelative(name) {
  return typeof name === 'string' && !!name && !name.includes('\\') && !name.includes(':') &&
    !name.startsWith('/') && !name.split('/').some((part) => !part || part === '.' || part === '..');
}

async function safeRead(root, name) {
  if (!validRelative(name)) {
    throw new Error(`Invalid manifest path: ${String(name)}`);
  }
  const resolved = path.resolve(root, ...name.split('/'));
  if (!inside(root, resolved)) throw new Error(`Manifest path escapes Morphic directory: ${name}`);
  const actual = await realpath(resolved);
  if (!inside(await realpath(root), actual)) throw new Error(`Manifest path resolves outside Morphic directory: ${name}`);
  return readFile(actual, 'utf8');
}

async function sourceFiles(directory, prefix = '') {
  let entries;
  try { entries = await readdir(directory, { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  const files = [];
  for (const entry of entries) {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...await sourceFiles(path.join(directory, entry.name), name));
    else if (entry.isFile() && /\.(?:ts|tsx|js|jsx|css)$/.test(entry.name)) files.push(name);
  }
  return files;
}

function loadTypescript(root) {
  for (const origin of [path.join(root, '__morphic_audit__.js'), fileURLToPath(import.meta.url)]) {
    try { return createRequire(origin)('typescript'); } catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
  }
  return undefined;
}

/** Inspect installed files only. No file is created, changed or removed. */
export async function auditRegistry(directory, { typescript } = {}) {
  const root = path.resolve(directory);
  const ts = typescript ?? loadTypescript(root);
  const report = {
    directory: root, typescriptVersion: ts?.version ?? null, entries: [], snapshots: [],
    conflicts: [], missing: [], modified: [], uncertain: [], untrackedEntries: [], untrackedSources: [], invalid: [],
  };
  let names;
  try { names = await readdir(path.join(root, '.registry')); }
  catch (error) { if (error.code === 'ENOENT') names = []; else throw error; }
  const expected = new Map();
  const snapshots = new Map();
  for (const name of names.filter((entry) => /^[a-z0-9-]+\.json$/.test(entry)).sort()) {
    try {
      const manifest = JSON.parse(await safeRead(root, `.registry/${name}`));
      const id = name.slice(0, -5);
      if (manifest.schema !== 1 || manifest.registry !== 'morphic' || manifest.entry !== id ||
          !/^[a-f0-9]{64}$/.test(manifest.snapshot) || typeof manifest.declaredVersion !== 'string' ||
          !Array.isArray(manifest.files) || !manifest.files.length) {
        throw new Error('Unsupported or invalid entry manifest');
      }
      const paths = new Set();
      for (const item of manifest.files) {
        if (!validRelative(item.path) || paths.has(item.path) || !/^[a-f0-9]{64}$/.test(item.rawSha256) ||
            !/^[a-f0-9]{64}$/.test(item.canonicalSha256) || (item.lineEndingSha256 && !/^[a-f0-9]{64}$/.test(item.lineEndingSha256)) ||
            (item.directivesSha256 && !/^[a-f0-9]{64}$/.test(item.directivesSha256)) ||
            !['text-lf-v1', 'typescript-printer-v1'].includes(item.normalizer) ||
            (item.normalizer === 'typescript-printer-v1' && typeof item.normalizerVersion !== 'string')) {
          throw new Error(`Invalid file fingerprint in ${name}`);
        }
        paths.add(item.path);
      }
      if ((!paths.has(`${id}.ts`) && !paths.has(`${id}.tsx`)) || !paths.has('.registry/audit.mjs')) throw new Error('Entry manifest is missing its wrapper or audit tool');
      if (snapshots.has(manifest.snapshot) && snapshots.get(manifest.snapshot).declaredVersion !== manifest.declaredVersion) throw new Error('Snapshot has inconsistent declared versions');
      report.entries.push(id);
      if (!snapshots.has(manifest.snapshot)) snapshots.set(manifest.snapshot, { snapshot: manifest.snapshot, declaredVersion: manifest.declaredVersion, entries: [] });
      snapshots.get(manifest.snapshot).entries.push(id);
      for (const item of manifest.files) {
        if (!expected.has(item.path)) expected.set(item.path, []);
        expected.get(item.path).push({ ...item, entry: id, snapshot: manifest.snapshot });
      }
    } catch (error) { report.invalid.push({ manifest: name, reason: error.message }); }
  }
  report.snapshots = [...snapshots.values()];
  for (const [filename, records] of expected) {
    const values = new Map();
    for (const record of records) {
      const key = `${record.normalizer}:${record.canonicalSha256}:${record.directivesSha256 || ''}`;
      if (!values.has(key)) values.set(key, { hash: record.canonicalSha256, ...(record.directivesSha256 ? { directivesHash: record.directivesSha256 } : {}), entries: [], snapshots: [] });
      const group = values.get(key);
      if (!group.entries.includes(record.entry)) group.entries.push(record.entry);
      if (!group.snapshots.includes(record.snapshot)) group.snapshots.push(record.snapshot);
    }
    if (values.size > 1) report.conflicts.push({ path: filename, expected: [...values.values()] });
    let text;
    try { text = await safeRead(root, filename); }
    catch (error) {
      if (error.code === 'ENOENT') report.missing.push(filename);
      else report.invalid.push({ path: filename, reason: error.message });
      continue;
    }
    const actual = fingerprintFile(filename, text, ts);
    if (records.some((record) => record.rawSha256 === actual.rawSha256 ||
      (record.lineEndingSha256 && record.lineEndingSha256 === actual.lineEndingSha256) ||
      (actual.canonicalSha256 && record.normalizer === actual.normalizer && record.canonicalSha256 === actual.canonicalSha256 &&
        (!record.directivesSha256 || record.directivesSha256 === actual.directivesSha256)))) continue;
    const unknownPrinter = isCode(filename) && (!ts || records.some((record) => record.normalizerVersion !== ts.version));
    const destination = unknownPrinter ? report.uncertain : report.modified;
    destination.push({ path: filename, reason: unknownPrinter ? 'Source differs, or the installed TypeScript printer version differs.' : 'Installed content differs from its recorded source; it may be an intentional edit.' });
  }
  let rootNames;
  try { rootNames = await readdir(root); } catch (error) { if (error.code === 'ENOENT') throw new Error(`Morphic directory does not exist: ${root}`); throw error; }
  report.untrackedEntries = rootNames.filter((name) => /\.(?:ts|tsx|js|jsx)$/.test(name) && !name.endsWith('.d.ts') && !report.entries.includes(name.replace(/\.(?:ts|tsx|js|jsx)$/, ''))).sort();
  report.untrackedSources = (await sourceFiles(path.join(root, '_src'))).map((name) => `_src/${slash(name)}`).filter((name) => !expected.has(name)).sort();
  report.status = report.snapshots.length > 1 || report.conflicts.length ? 'mixed'
    : report.invalid.length || report.missing.length ? 'incomplete'
      : !report.entries.length && report.untrackedEntries.length ? 'legacy'
        : !report.entries.length ? 'empty'
        : report.modified.length || report.uncertain.length || report.untrackedEntries.length || report.untrackedSources.length ? 'review' : 'consistent';
  return report;
}

function argumentsFor(argv) {
  const installed = path.basename(path.dirname(fileURLToPath(import.meta.url))) === '.registry';
  const options = { directory: installed ? path.dirname(path.dirname(fileURLToPath(import.meta.url))) : undefined, json: false, strict: false };
  for (let index = 0; index < argv.length; index++) {
    if (argv[index] === '--morphic-dir') options.directory = path.resolve(argv[++index]);
    else if (argv[index] === '--json') options.json = true;
    else if (argv[index] === '--strict') options.strict = true;
    else throw new Error(`Unknown argument: ${argv[index]}`);
  }
  if (!options.directory) throw new Error('Pass --morphic-dir <installed Morphic directory>, or run the installed .registry/audit.mjs');
  return options;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = argumentsFor(process.argv.slice(2));
    const report = await auditRegistry(options.directory);
    if (options.json) console.log(JSON.stringify(report, null, 2));
    else {
      console.log(`Morphic registry: ${report.status} (${report.entries.length} entries, ${report.snapshots.length} snapshots)`);
      for (const snapshot of report.snapshots) console.log(`  ${snapshot.snapshot} (declared package ${snapshot.declaredVersion}): ${snapshot.entries.join(', ')}`);
      for (const key of ['conflicts', 'missing', 'modified', 'uncertain', 'untrackedEntries', 'untrackedSources', 'invalid']) {
        if (report[key].length) console.log(`  ${key}: ${report[key].map((item) => typeof item === 'string' ? item : item.path || item.manifest).join(', ')}`);
      }
      console.log('Local edits are preserved. Compare changes before choosing any overwrite.');
    }
    if (['mixed', 'incomplete', 'legacy', 'empty'].includes(report.status) || (options.strict && report.status !== 'consistent')) process.exitCode = 1;
  } catch (error) { console.error(error.message); process.exitCode = 2; }
}
