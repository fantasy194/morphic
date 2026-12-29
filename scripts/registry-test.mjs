import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { writeRegistry } from './registry.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// A broken registry dependency must not resolve via Morphic's own node_modules.
const npm = process.env.npm_execpath;
assert.ok(npm, 'Run npm run test:registry');
const testRoot = await mkdtemp(path.join(tmpdir(), 'morphic-registry-'));
const consumer = path.join(testRoot, 'consumer');
const registry = path.join(testRoot, 'registry');
await mkdir(path.join(consumer, 'src'), { recursive: true });
const generated = await writeRegistry({ outDir: registry, styles: path.join(root, 'dist/styles.css') });

async function put(relative, content) {
  const target = path.join(consumer, relative);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content);
}
const packageFile = {
  name: 'morphic-registry-consumer', private: true, type: 'module',
  scripts: { build: 'tsc --noEmit && vite build' },
  dependencies: { react: '19.3.1', 'react-dom': '19.3.1' },
  devDependencies: { '@types/react': '^19.3.3', '@types/react-dom': '^19.3.0', '@tailwindcss/vite': '^4.0.0', tailwindcss: '^4.0.0', typescript: '^6.0.0', vite: '^8.4.2' },
};
await put('package.json', JSON.stringify(packageFile, null, 2));
await put('components.json', JSON.stringify({
  $schema: 'https://ui.shadcn.com/schema.json', style: 'new-york', rsc: false, tsx: true,
  // The real CLI fetches a remote palette whenever this optional field is set.
  // Morphic's compiled styles need no shadcn palette; keep the isolated fixture independent of that service.
  tailwind: { config: '', css: 'src/index.css', baseColor: '', cssVariables: true },
  aliases: { components: '@/components', utils: '@/lib/utils', ui: '@/components/ui', lib: '@/lib', hooks: '@/hooks' },
  iconLibrary: 'lucide',
}, null, 2));
await put('tsconfig.json', JSON.stringify({
  compilerOptions: { target: 'ES2022', lib: ['DOM', 'DOM.Iterable', 'ES2022'], module: 'ESNext', moduleResolution: 'Bundler', jsx: 'react-jsx', strict: true, skipLibCheck: true, noEmit: true, types: ['vite/client'], paths: { '@/*': ['./src/*'] } }, include: ['src'],
}, null, 2));
await put('vite.config.ts', `import { defineConfig } from 'vite';\nimport tailwindcss from '@tailwindcss/vite';\nimport { fileURLToPath, URL } from 'node:url';\nexport default defineConfig({ plugins: [tailwindcss()], resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } }, build: { rolldownOptions: { onLog(level, log, handler) { if (log.code !== 'MODULE_LEVEL_DIRECTIVE') handler(level, log); } } } });\n`);
await put('index.html', '<!doctype html><html><head><title>Registry test</title></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>\n');
await put('src/index.css', '@import "tailwindcss";\n:root { color-scheme: dark; }\n.host-check { color: rgb(1, 2, 3); }\n');
await put('src/unrelated.ts', 'export const keep = "host-owned";\n');
const exampleNames = ['InputGroup', 'ToastStore', 'HostTheme'];
const guide = await readFile(path.join(root, 'docs/registry.md'), 'utf8');
await put('src/examples/RegistryQuickstart.tsx', guide.split('```tsx')[1].split('```')[0].trim());
for (const name of exampleNames) await put(`src/examples/${name}.tsx`, generated.examples[name].source);
await put('src/main.tsx', `import * as React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { Button, type ButtonProps } from '@/components/ui/morphic/button';
import { Input } from '@/components/ui/morphic/input';
import { Switch } from '@/components/ui/morphic/switch';
import { InputGroup, InputGroupInput } from '@/components/ui/morphic/input-group';
import { MorphicProvider, MotionProvider } from '@/components/ui/morphic/provider';
import { fillet } from '@/components/ui/morphic/core';
import InputGroupExample from './examples/InputGroup';
import ToastStoreExample from './examples/ToastStore';
import HostThemeExample from './examples/HostTheme';

const props: ButtonProps = { size: 'compact' };
function App() {
  const [value, setValue] = React.useState('');
  const [checked, setChecked] = React.useState(false);
  const [count, setCount] = React.useState(0);
  const demo = new URLSearchParams(window.location.search).get('demo');
  return <MorphicProvider><MotionProvider><main>
    <div className="host-check">host</div>
    <Button {...props} onClick={() => setCount(count + 1)}>Count {count}</Button>
    <Input aria-label="Name" density="compact" value={value} onChange={(event) => setValue(event.target.value)} clearable />
    <Switch aria-label="Compact" size="compact" checked={checked} onCheckedChange={setChecked} />
    <InputGroup><InputGroupInput aria-label="Grouped" /></InputGroup>
    <output>{typeof fillet}</output>
    {demo === 'group' && <InputGroupExample />}
    {demo === 'toast' && <ToastStoreExample />}
    {demo === 'theme' && <HostThemeExample />}
  </main></MotionProvider></MorphicProvider>;
}
createRoot(document.getElementById('root')!).render(<App />);
`);

function run(command, args, cwd = consumer, answer) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, command === npm ? [npm, ...args] : args, { cwd, stdio: [answer ? 'pipe' : 'ignore', 'pipe', 'pipe'], env: { ...process.env, CI: '1', NO_COLOR: '1', npm_config_prefer_offline: 'true' } });
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; process.stdout.write(chunk); });
    child.stderr.on('data', (chunk) => { output += chunk; process.stderr.write(chunk); });
    if (answer) child.stdin.end(answer);
    child.once('error', reject);
    child.once('close', (code, signal) => code === 0 ? resolve(output) : reject(new Error(`${command} ${args.join(' ')} failed: ${signal || code}`)));
  });
}
// Check the production build, using one ephemeral port and an explicit set
// of bundled assets. No separate dev server or process tree to clean up.
const assets = new Map();
const contentTypes = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
async function serveBuild() {
  assets.clear();
  const dist = path.join(consumer, 'dist');
  for (const file of await readdir(dist, { recursive: true })) {
    const type = contentTypes[path.extname(file)];
    if (!type) continue;
    assets.set(file === 'index.html' ? '/' : '/' + file.split(path.sep).join('/'), {
      type,
      body: await readFile(path.join(dist, file)),
    });
  }
  assert.ok(assets.has('/'), 'Consumer build is missing its HTML');
}
const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const asset = assets.get(pathname);
    if (asset) { response.writeHead(200, { 'content-type': asset.type }).end(asset.body); return; }
    const match = /^\/preview\/nested\/r\/([a-z0-9-]+\.json)$/.exec(pathname);
    if (!match) { response.writeHead(404).end(); return; }
    response.setHeader('content-type', 'application/json');
    response.end(await readFile(path.join(registry, match[1])));
  } catch { response.writeHead(404).end(); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/preview/nested/r`;
const componentsPath = path.join(consumer, 'components.json');
const components = JSON.parse(await readFile(componentsPath, 'utf8'));
components.registries = { '@morphic': `${base}/{name}.json` };
await writeFile(componentsPath, JSON.stringify(components, null, 2));
async function checkBrowser(version) {
  await serveBuild();
  const port = server.address().port;
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.getByRole('button', { name: 'Count 0' }).click();
    await page.getByRole('button', { name: 'Count 1' }).waitFor();
    await page.getByRole('textbox', { name: 'Name' }).fill('Registry');
    assert.equal(await page.getByRole('textbox', { name: 'Name' }).inputValue(), 'Registry');
    const toggle = page.getByRole('switch', { name: 'Compact' });
    await toggle.focus(); await page.keyboard.press('Space');
    assert.equal(await toggle.getAttribute('aria-checked'), 'true');
    assert.equal(await page.locator('.host-check').evaluate((element) => getComputedStyle(element).color), 'rgb(1, 2, 3)');
    assert.equal(await page.locator('html').evaluate((element) => getComputedStyle(element).colorScheme), 'dark');
    await page.goto(`http://127.0.0.1:${port}/?demo=group`);
    await page.getByLabel('Search terms').fill('Copied example');
    assert.equal(await page.getByLabel('Search terms').inputValue(), 'Copied example');
    await page.goto(`http://127.0.0.1:${port}/?demo=toast`);
    await page.getByRole('button', { name: 'Add an item' }).click();
    await page.getByText('Added to the local list').first().waitFor();
    await page.goto(`http://127.0.0.1:${port}/?demo=theme`);
    await page.getByRole('button', { name: 'Use dark mode' }).click();
    const light = page.getByRole('button', { name: 'Use light mode' });
    await light.waitFor();
    assert.equal(await light.locator('[data-slot=button-surface]').evaluate((n) => getComputedStyle(n).backgroundColor), 'rgb(255, 171, 199)');
    assert.deepEqual(errors, []);
    console.log(`React ${version}: production build, pointer, keyboard, text input and host styles passed.`);
  } finally { await browser.close(); }
}
try {
  await run(npm, ['install', '--no-audit', '--no-fund']);
  const add = (names, answer) => run(npm, ['exec', '--yes', '--package=shadcn@4.24.1', '--', 'shadcn', 'add', ...names.map((name) => name.startsWith('@') ? name : `${base}/${name}.json`), '--yes'], consumer, answer);
  const requested = [...new Set(['button', 'input', 'switch', 'input-group', 'provider', 'core', ...exampleNames.flatMap((name) => generated.examples[name].items)])];
  await add(requested);
  const morphicDirectory = path.join(consumer, 'src/components/ui/morphic');
  const auditor = path.join(morphicDirectory, '.registry/audit.mjs');
  let audit = JSON.parse(await run(process.execPath, [auditor, '--json']));
  assert.equal(audit.status, 'consistent', 'shadcn formatting must not cause false edit reports');
  assert.deepEqual(audit.snapshots.map((entry) => entry.snapshot), [generated.provenance.snapshot]);
  const buttonItem = generated.items.get('button');
  const buttonRoot = buttonItem.files[0].content.match(/from ['"]\.\/_src\/(.+?)\.js['"]/)?.[1];
  assert.ok(buttonRoot, 'Button entry must export its local source');
  const buttonSource = buttonItem.files.find((file) => file.target.replace(/\.tsx?$/, '') === `@ui/morphic/_src/${buttonRoot}`);
  assert.ok(buttonSource, 'Button source must be in its transitive closure');
  const controls = path.join(consumer, 'src/components/ui', buttonSource.target.slice('@ui/'.length));
  const edited = `${await readFile(controls, 'utf8')}\nvoid 0; // registry consumer local edit\n`;
  await writeFile(controls, edited);
  const secondInstall = await add(['@morphic/button', '@morphic/checkbox'], 'n\n');
  assert.match(secondInstall, /\bno\b/i, 'CLI must actually decline overwriting the edited source');
  assert.match(secondInstall, /(?:Skipped|Created|Updated) \d+ files?/i, 'CLI must complete the second installation');
  assert.equal(await readFile(controls, 'utf8'), edited, 'Installing another entry must not overwrite edited shared source');
  assert.match(await readFile(path.join(consumer, 'src/components/ui/morphic/checkbox.ts'), 'utf8'), /\bCheckbox\b/, 'Second entry must actually be installed');
  audit = JSON.parse(await run(process.execPath, [auditor, '--json']));
  assert.equal(audit.status, 'review');
  assert.ok(audit.modified.some((entry) => entry.path === buttonSource.target.slice('@ui/morphic/'.length)));
  assert.equal(await readFile(path.join(consumer, 'src/unrelated.ts'), 'utf8'), 'export const keep = "host-owned";\n');
  await run(npm, ['run', 'build']);
  await checkBrowser('19');
  await run(npm, ['install', '--no-audit', '--no-fund', 'react@18.2.0', 'react-dom@18.2.0', '@types/react@^18', '@types/react-dom@^18']);
  await run(npm, ['run', 'build']);
  await checkBrowser('18');
  console.log('Registry consumer checks passed.');
} catch (error) {
  console.error('Registry fixture retained for inspection:', testRoot);
  throw error;
} finally {
  await new Promise((resolve) => server.close(resolve));
}
await rm(testRoot, { recursive: true, force: true, maxRetries: 3 });
