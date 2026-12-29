import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fillet } from '../dist/core/index.js';

const target = new URL('../site/public/', import.meta.url);
const source = new URL('../', import.meta.url);
await mkdir(target, { recursive: true });
await mkdir(new URL('../site/generated/', import.meta.url), { recursive: true });
await mkdir(new URL('assets/', source), { recursive: true });
const read = (file) =>
  readFile(new URL(file, source), 'utf8').then((content) =>
    content
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+$/gm, '')
      .trim(),
  );
const save = (file, contents) => writeFile(new URL(file, source), contents + '\n');

// Sample |x/a|^4 + |y/a|^4 = 1 at equal angles around the center.
const contour = Array.from({ length: 144 }, (_, i) => {
  const t = (i * Math.PI) / 72;
  const x = Math.cos(t),
    y = Math.sin(t);
  const radius = 31.5 / (x ** 4 + y ** 4) ** 0.25;
  return `${i ? 'L' : 'M'}${(32 + radius * x).toFixed(2)} ${(32 + radius * y).toFixed(2)}`;
}).join('');
const join = fillet(21.8, 32, 12.6, 44.4, 32, 10.3, 4.4);
const mark = `<svg id="mark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Morphic">
  <defs>
    <filter id="f" x="-20%" y="-30%" width="140%" height="160%" color-interpolation-filters="sRGB">
      <feGaussianBlur stdDeviation="1.5"/>
    </filter>
    <linearGradient id="seam" gradientUnits="userSpaceOnUse" x1="25" x2="43">
      <stop stop-color="black"/><stop offset=".35" stop-color="white"/>
      <stop offset=".67" stop-color="white"/><stop offset="1" stop-color="black"/>
    </linearGradient>
    <mask id="neck"><rect width="64" height="64" fill="url(#seam)"/></mask>
    <g id="fluid" fill="var(--mp-logo-body, #c1a9ff)">
      <path d="${join.d}"/><circle cx="21.8" cy="32" r="12.6"/><circle cx="44.4" cy="32" r="10.3"/>
    </g>
  </defs>
  <path d="${contour}Z" fill="var(--mp-logo-ink, #211c32)"/>
  <use href="#fluid"/>
  <g mask="url(#neck)">
    <rect x="24" y="12" width="20" height="40" fill="var(--mp-logo-ink, #211c32)"/>
    <use href="#fluid" filter="url(#f)"/>
  </g>
</svg>`;
await save('assets/morphic.svg', mark);

// Keep original license texts together with the compiled site that bundles them.
const packages = [
  'react',
  'react-dom',
  'scheduler',
  '@base-ui/react',
  '@base-ui/utils',
  '@babel/runtime',
  '@floating-ui/core',
  '@floating-ui/dom',
  '@floating-ui/react-dom',
  '@floating-ui/utils',
  'use-sync-external-store',
  'reselect',
  'lucide-react',
  'class-variance-authority',
  'clsx',
  'tailwind-merge',
  'tailwindcss',
  '@fontsource-variable/manrope',
  '@fontsource-variable/noto-sans-sc',
];
const notices = new Map();
const licenseFiles = new Map([
  ['clsx', 'license'],
  ['tailwind-merge', 'LICENSE.md'],
]);
for (const name of packages) {
  const text = await read(`node_modules/${name}/${licenseFiles.get(name) ?? 'LICENSE'}`);
  const names = notices.get(text) ?? [];
  names.push(name);
  notices.set(text, names);
}
const header =
  '# Third-party notices\n\nMorphic is licensed under MIT. The browser module bundles Base UI, its supporting libraries, Lucide icons, class-variance-authority, clsx and tailwind-merge. It imports React and React DOM from the host. The precompiled utilities use Tailwind CSS. The interactive site also bundles React, Manrope and Noto Sans SC. Their original terms follow.';
await save(
  'THIRD_PARTY_NOTICES.md',
  [
    header,
    ...Array.from(
      notices,
      ([license, names]) => '## ' + names.join(', ') + '\n\n~~~text\n' + license + '\n~~~',
    ),
  ].join('\n\n'),
);

for (const [file, output] of [
  ['index.html', 'original.html'],
  ['LICENSE', 'LICENSE.txt'],
  ['THIRD_PARTY_NOTICES.md', 'notices.md'],
  ['assets/morphic.svg', 'morphic.svg'],
])
  await copyFile(new URL(file, source), new URL(output, target));
