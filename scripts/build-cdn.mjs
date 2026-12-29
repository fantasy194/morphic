import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';

// Resolve Rolldown from Vite's own locked dependencies, even when npm nests it.
const viteRequire = createRequire(import.meta.resolve('vite'));
const { esmExternalRequirePlugin } = await import(
  pathToFileURL(viteRequire.resolve('rolldown/plugins')).href
);

const root = fileURLToPath(new URL('../', import.meta.url));
const destination = join(root, 'cdn');
const read = (file) => readFile(join(root, file), 'utf8');
const [manifestText, licenseText, noticesText] = await Promise.all([
  read('package.json'),
  read('LICENSE'),
  read('THIRD_PARTY_NOTICES.md'),
]);
const { version } = JSON.parse(manifestText);
const license = licenseText.trim();
const notices = noticesText.trim();
if (!version || [license, notices].some((text) => text.includes('*/'))) {
  throw new Error('Cannot safely include the version and licenses in the CDN files');
}

const header = (thirdParty = false) =>
  `/*! Morphic v${version} | MIT License

${license}${thirdParty ? `\n\n${notices}` : ''}
*/\n`;

const react = /^(?:react|react-dom)(?:\/|$)/;
const bundledLicenses = new Set(
  [...notices.matchAll(/^## (.+)$/gm)].flatMap((match) => match[1].split(', ')),
);

async function bundle(entry, name, css = false) {
  const result = await build({
    configFile: false,
    root,
    logLevel: 'warn',
    define: { 'process.env.NODE_ENV': '"production"' },
    // Some bundled dependencies are CommonJS and require React. The plugin
    // turns those calls into imports of the same external React instance.
    plugins: [esmExternalRequirePlugin({ external: [react] })],
    build: {
      write: false,
      target: 'es2022',
      cssTarget: 'esnext',
      cssCodeSplit: css,
      cssMinify: 'lightningcss',
      minify: 'oxc',
      sourcemap: false,
      lib: { entry: join(root, entry), formats: ['es'], fileName: name },
      rolldownOptions: {
        // Ship compact ESM to browsers. Leave the independent core and the
        // individual modules compiled by tsc unchanged.
        output: { codeSplitting: false, ...(entry === 'src/index.ts' ? { minify: true } : {}) },
        onLog(level, log, handler) {
          if (log.code === 'MODULE_LEVEL_DIRECTIVE' && log.message.includes('use client')) return;
          handler(level, log);
        },
      },
    },
  });
  const groups = Array.isArray(result) ? result : [result];
  const output = groups.flatMap((group) => group.output);
  if (output.length !== 1 || output[0].type !== (css ? 'asset' : 'chunk')) {
    throw new Error(`Expected one ${css ? 'stylesheet' : 'JavaScript file'} for ${name}`);
  }
  return output[0];
}

// Each entry is built separately so React components and the dependency-free
// geometry API never share a generated chunk.
const [component, core, styles] = await Promise.all([
  bundle('src/index.ts', 'morphic'),
  bundle('src/core/index.ts', 'core'),
  bundle('dist/styles.css', 'morphic', true),
]);

for (const chunk of [component, core]) {
  if (chunk.dynamicImports.length || chunk.imports.some((specifier) => !react.test(specifier))) {
    throw new Error(`Unexpected external import or chunk in ${chunk.fileName}`);
  }
  if (/\bprocess\s*\.\s*env\b|\btypeof\s+require\b|\brequire\s*(?:\(|\.)/.test(chunk.code)) {
    throw new Error(`Node-only runtime reference in ${chunk.fileName}`);
  }
  for (const id of Object.keys(chunk.modules)) {
    const match = id.replaceAll('\\', '/').match(/\/node_modules\/((?:@[^/]+\/)?[^/]+)/);
    if (match && !bundledLicenses.has(match[1])) {
      throw new Error(`Missing bundled dependency license in THIRD_PARTY_NOTICES.md: ${match[1]}`);
    }
  }
}
if (core.imports.length) throw new Error('The CDN core must not depend on React or another module');

const css = styles.source.toString();
if (
  /@import\b/.test(css) ||
  !['light-dark(', 'color-mix(', 'corner-shape:'].every((token) => css.includes(token))
) {
  throw new Error('The CDN stylesheet is incomplete or its color syntax changed');
}

// Only these three files are written. Existing neighboring files are untouched.
await mkdir(destination, { recursive: true });
const files = [
  ['morphic.js', header(true) + component.code],
  ['core.js', header() + core.code],
  ['morphic.css', header() + css],
];
await Promise.all(files.map(([name, content]) => writeFile(join(destination, name), content)));
for (const [name, content] of files) {
  const gzip = gzipSync(content, { level: 9 }).length;
  console.log(`cdn/${name} ${Buffer.byteLength(content)} bytes, ${gzip} bytes gzip`);
}
