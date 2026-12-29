import { copyFile, readFile, writeFile } from 'node:fs/promises';

const file = (name) => new URL('../' + name, import.meta.url);
const css = await readFile(file('dist/styles.css'), 'utf8');
if (/@(import|theme|source|tailwind)\b/.test(css) || !css.includes('.mp\\:text-foreground')) {
  throw new Error('Expected a standalone stylesheet with compiled Morphic utilities');
}
// The opt-in host integration is a Tailwind input, never loaded by styles.css.
await copyFile(file('src/styles/tailwind.css'), file('dist/tailwind.css'));
for (const sheet of ['styles', 'tailwind']) {
  await writeFile(file('dist/' + sheet + '.css.d.ts'), 'export {};\n');
}
