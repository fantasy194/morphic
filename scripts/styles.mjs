import { readFile, writeFile } from 'node:fs/promises';

const input = new URL('../src/styles.css', import.meta.url);
const sheet = await readFile(input, 'utf8');
const files = [...sheet.matchAll(/@import ['"](.+?)['"];/g)].map(([, path]) => new URL(path, input));
if (!files.length) throw new Error('Missing stylesheet imports');
const contents = await Promise.all(files.map((file) => readFile(file, 'utf8')));
await writeFile(new URL('../dist/styles.css', import.meta.url), contents.join('\n'));
await writeFile(new URL('../dist/styles.css.d.ts', import.meta.url), 'export {};\n');
