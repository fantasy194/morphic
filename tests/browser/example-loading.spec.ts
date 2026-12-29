import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('the directory requests no demos and a detail only loads its own example and source', async ({
  page,
}) => {
  const files = new Set<string>();
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/examples/')) {
      files.add(url.pathname + (url.searchParams.has('raw') ? '?raw' : ''));
    }
  });
  await page.goto('/#/components');
  await expect(page.getByRole('heading', { name: 'Components', exact: true })).toBeVisible();
  expect([...files]).toEqual([]);
  await page.goto('/#/components/Input/loading');
  await expect(page.locator('.preview').getByRole('textbox', { name: 'Find tasks' })).toBeVisible();
  await expect(page.locator('.detail pre code')).toContainText('Find tasks');
  expect([...files].sort()).toEqual(['/examples/InputLoading.tsx', '/examples/InputLoading.tsx?raw']);
});

test('a delayed source file cannot replace a newer tab or reset the new editor', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const raw = /\/examples\/InputLoading\.tsx\?[^#]*raw/;
  await page.route(raw, async (request) => {
    await gate;
    await request.continue();
  });
  const pending = page.waitForRequest(raw);
  await page.goto('/#/components/Input/loading', { waitUntil: 'domcontentloaded' });
  try {
    await expect(page.locator('.preview').getByRole('textbox', { name: 'Find tasks' })).toBeVisible();
    await pending;
    await page.getByRole('radio', { name: 'Composition', exact: true }).click();
    const input = page.getByRole('searchbox', { name: 'Search terms' });
    await input.fill('Current draft');
    const code = page.locator('.detail pre code');
    await expect(code).toContainText('InputGroupInput');
    const settled = page.waitForResponse(raw);
    release();
    await (await settled).finished();
    await page.evaluate(
      () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    );
    await expect(code).toContainText('InputGroupInput');
    await expect(input).toHaveValue('Current draft');
    await expect(input).toBeFocused();
  } finally {
    release();
  }
});

test('a failed source chunk leaves the live form and the other examples available', async ({ page }) => {
  await page.route(/\/examples\/Input\.tsx\?[^#]*raw/, (route) => route.abort());
  await page.goto('/#/components/Input');
  const field = page.getByRole('textbox', { name: 'Collection name' });
  await field.fill('Mixtape');
  await expect(page.getByRole('alert')).toContainText('could not be loaded');
  await expect(page.getByRole('button', { name: 'Reload page' })).toBeVisible();
  await expect(field).toHaveValue('Mixtape');
  await page.getByRole('radio', { name: 'Composition', exact: true }).click();
  await expect(page.locator('.detail pre code')).toContainText('InputGroupInput');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('a missing studio chunk leaves navigation and the component directory available', async ({ page }) => {
  await page.route(/\/studio\.tsx(\?.*)?$/, (route) => route.abort());
  await page.goto('/#/showcase/studio');
  await expect(page.getByRole('alert')).toContainText('could not be loaded');
  await page.getByRole('banner').getByRole('link', { name: 'Components', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Components', exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});
