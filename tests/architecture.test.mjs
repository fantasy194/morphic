import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectArchitecture, moduleProblems, compiledProblems } from '../scripts/architecture.mjs';

test('Morphic respects the import direction and distributes every referenced utility', async () => {
  const result = await inspectArchitecture({ compiled: true });
  assert.deepEqual(result.findings, []);
  assert.ok(result.stats.modules.core > 0);
  assert.ok(result.stats.modules.ui > result.stats.modules.core);
  assert.ok(result.stats.utilities > 0 && result.stats.families > 0);
});

test('architectural checks detect upward imports, dependency leaks, missing selectors and host resets', () => {
  const codes = (file, content) => moduleProblems('src/' + file, content).map((item) => item.code);
  assert.deepEqual(codes('core/x.ts', "import type { X } from 'react';"), ['core-dependency']);
  assert.deepEqual(codes('lib/x.ts', "export { Button } from '../components/ui/button.js'"), [
    'upward-import',
  ]);
  assert.deepEqual(codes('components/ui/x.tsx', "const part = import('../data/timeline.js')"), [
    'upward-import',
  ]);
  assert.deepEqual(codes('components/data/x.tsx', "import { Button } from '../ui/button.js'"), []);
  assert.deepEqual(codes('motion/x.ts', "import { cn } from '@fantasy194/morphic'"), ['self-import']);
  const issues = compiledProblems('.mp\\:text-title-xl {} @property --tw-leading {}', ['mp:text-title']);
  assert.deepEqual(
    issues.map((issue) => issue.code),
    ['host-reset', 'missing-utility'],
  );
});
