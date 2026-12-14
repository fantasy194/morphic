// Verify a built preview or a deployed project site, including static guide URLs.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const base = new URL(process.argv[2] || 'http://127.0.0.1:4173/');
if (!base.pathname.endsWith('/')) base.pathname += '/';
const project = new URL('../', import.meta.url);
const { homepage } = JSON.parse(await readFile(new URL('package.json', project), 'utf8'));
const browser = await chromium.launch();

try {
  const context = await browser.newContext({
    locale: 'en-US',
    colorScheme: 'light',
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
  const get = async (path) => {
    const response = await context.request.get(new URL(path, base).href);
    assert.equal(response.status(), 200, path + ' HTTP ' + response.status());
    return response.body();
  };
  const index = await get('llms.txt');
  assert.deepEqual(index, await readFile(new URL('llms.txt', project)), 'llms.txt is stale');
  const links = Array.from(index.toString().matchAll(/\]\((https?:\/\/[^)]+)\)/g), (match) => match[1]);
  const catalog = JSON.parse(await readFile(new URL('site/catalog.json', project), 'utf8'));
  assert.ok(links.length >= catalog.length + 5);
  const files = [
    'original.html',
    'morphic.svg',
    'index.md',
    ...links.map((link) => {
      assert.ok(link.startsWith(homepage), link);
      return link.slice(homepage.length);
    }),
  ];
  for (let i = 0; i < files.length; i += 4) {
    await Promise.all(
      files.slice(i, i + 4).map(async (file) => {
        const response = await get(file);
        const local = await readFile(new URL('site-dist/' + file, project));
        assert.equal(response.equals(local), true, file + ' differs from site-dist');
      }),
    );
  }
  await page.goto(base.href);
  await page.getByTestId('lab').press('End');
  await page.getByTestId('lab').locator('[data-mp-bridge]').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByTestId('lab').locator('[data-mp-bridge]').waitFor();
  const preset = page.getByRole('combobox', { name: 'Material' });
  await preset.click();
  await page.locator('.mp-select-sheet [data-mp-bridge]').waitFor();
  await page.getByRole('option', { name: 'Viscous' }).click();
  await page.locator('.mp-select-sheet').waitFor({ state: 'hidden' });
  assert.equal(await preset.textContent(), 'Viscous');
  assert.equal(await page.getByRole('slider', { name: 'Fusion blur' }).inputValue(), '7');
  await page.getByRole('link', { name: 'Components', exact: true }).click();
  await page.locator('[data-example="LiquidSlider"]').waitFor();
  await page.getByRole('link', { name: 'Showcase' }).click();
  await page.getByRole('button', { name: /Solar Radio/ }).click();
  await page.getByRole('heading', { name: 'Solar Radio' }).waitFor();
  assert.equal(await page.locator('.mix-count .mp-rolling-sr').textContent(), '183,604');
  await page.getByRole('link', { name: 'Docs', exact: true }).click();
  await page.getByRole('heading', { name: 'Get started' }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    base.href + ' verified the playground, catalog, playlist, guide and ' + links.length + ' llms.txt links.',
  );
} finally {
  await browser.close();
}
