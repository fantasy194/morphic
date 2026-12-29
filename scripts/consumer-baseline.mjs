// Replay the examples of a trusted local release against the package under test.
// Never fetch refs, execute the old build, or touch the developer's checkout.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import ts from 'typescript';

function publicNames(entry) {
  const program = ts.createProgram([entry], {
    jsx: ts.JsxEmit.ReactJSX,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    types: [],
    skipLibCheck: true,
  });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(entry);
  assert.ok(source, 'Missing public entry ' + entry);
  const exports = checker.getExportsOfModule(checker.getSymbolAtLocation(source));
  assert.ok(exports.length, 'Expected a public surface at ' + entry);
  const names = new Set();
  for (const item of exports) {
    const target = item.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(item) : item;
    if (target.flags & ts.SymbolFlags.Value && !checker.getTypeOnlyAliasDeclaration(item))
      names.add('value ' + item.name);
    if (target.flags & ts.SymbolFlags.Type) names.add('type ' + item.name);
  }
  assert.ok(names.size, 'Could not resolve names in ' + entry);
  return names;
}

export async function consumerBaseline(root, directory, args) {
  assert.ok(
    args.length === 2 && args[0] === '--baseline' && /^v\d+\.\d+\.\d+$/.test(args[1]),
    'Expected --baseline vX.Y.Z',
  );
  const tag = args[1];
  const git = (...argv) =>
    execFileSync('git', argv, { cwd: root, windowsHide: true, encoding: 'utf8' }).trim();
  const commit = git('rev-parse', '--verify', 'refs/tags/' + tag + '^{commit}');
  git('merge-base', '--is-ancestor', commit, 'HEAD');
  const dir = join(directory, 'release');
  await mkdir(dir);
  const paths = [
    'package.json',
    'site/examples',
    'site/recipes',
    'site/catalog.json',
    'docs/getting-started.md',
    'src',
  ];
  for (const row of git('ls-tree', '-r', commit, '--', ...paths).split('\n'))
    assert.match(row, /^100(?:644|755) blob /, 'Expected regular files in the release');
  const archive = join(directory, 'release.tar');
  git('archive', '--format=tar', '--output', archive, commit, '--', ...paths);
  execFileSync('tar', ['-xf', archive], { cwd: dir, windowsHide: true });
  const pkg = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
  assert.equal(pkg.name, '@fantasy194/morphic');
  assert.equal('v' + pkg.version, tag);
  for (const subpath of ['', 'core']) {
    const before = publicNames(join(dir, 'src', subpath, 'index.ts'));
    const after = publicNames(join(root, 'dist', subpath, 'index.d.ts'));
    assert.deepEqual(
      [...before].filter((name) => !after.has(name)),
      [],
      'Missing exports in ' + (subpath || 'root'),
    );
    console.log(tag, commit, subpath || 'root', before.size, 'public type/value names retained.');
  }
  return dir;
}
