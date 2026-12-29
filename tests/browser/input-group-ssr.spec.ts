import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '../../dist/index.js';

async function renderUnhydrated(
  page: Page,
  dir: 'ltr' | 'rtl',
  density: 'default' | 'compact' = 'compact',
  hideLabel = false,
  fieldDensity?: 'default' | 'compact',
) {
  const params = new URLSearchParams({ dir, density, hideLabel: String(hideLabel) });
  if (fieldDensity) params.set('fieldDensity', fieldDensity);
  await page.goto(`/checks/input-group-ssr.html?${params}`);
  await expect(page.getByRole('searchbox', { name: 'Search terms' })).toBeVisible();
}

for (const dir of ['ltr', 'rtl'] as const) {
  for (const density of ['compact', 'default'] as const)
    test(`unhydrated ${density} group keeps its addons beside the input in ${dir}, then hydrates without a jump`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await renderUnhydrated(page, dir, density);
      const group = page.locator('[data-slot="input-group"]');
      const field = page.getByRole('searchbox', { name: 'Search terms' });
      const label = page.locator('label[for="server-search"]');
      const start = group.locator('[data-align="inline-start"]');
      const end = group.locator('[data-align="inline-end"]');
      const clear = group.getByRole('button', { name: 'Clear search' });
      const action = group.getByRole('button', { name: 'Go' });
      await expect(field).toHaveCSS('height', density === 'compact' ? '32px' : '48px');
      await expect(field).toHaveAttribute('size', '18');
      await expect(page.getByText('Example help')).toBeVisible();
      const [inputBox, labelBox, startBox, endBox, groupBox] = await Promise.all([
        field.boundingBox(),
        label.boundingBox(),
        start.boundingBox(),
        end.boundingBox(),
        group.boundingBox(),
      ]);
      expect(startBox!.y).toBeGreaterThanOrEqual(inputBox!.y - 1);
      expect(endBox!.y).toBeGreaterThanOrEqual(inputBox!.y - 1);
      expect(startBox!.y + startBox!.height).toBeLessThanOrEqual(inputBox!.y + inputBox!.height + 1);
      expect(endBox!.y + endBox!.height).toBeLessThanOrEqual(inputBox!.y + inputBox!.height + 1);
      expect(labelBox!.y + labelBox!.height).toBeLessThanOrEqual(startBox!.y + 1);
      if (dir === 'ltr') expect(startBox!.x + startBox!.width).toBeLessThanOrEqual(inputBox!.x + 1);
      else expect(startBox!.x).toBeGreaterThanOrEqual(inputBox!.x + inputBox!.width - 1);
      const [clearBox, actionBox] = await Promise.all([clear.boundingBox(), action.boundingBox()]);
      const overlap =
        Math.max(
          0,
          Math.min(clearBox!.x + clearBox!.width, actionBox!.x + actionBox!.width) -
            Math.max(clearBox!.x, actionBox!.x),
        ) *
        Math.max(
          0,
          Math.min(clearBox!.y + clearBox!.height, actionBox!.y + actionBox!.height) -
            Math.max(clearBox!.y, actionBox!.y),
        );
      expect(overlap).toBeLessThan(0.5);
      await field.evaluate((node) => {
        (window as typeof window & { retained?: Element }).retained = node;
      });
      await page.evaluate(() => window.hydrateInputGroup!());
      await expect(group).toHaveAttribute('data-mp-group-ready', '');
      await expect.poll(async () => Math.abs((await start.boundingBox())!.y - inputBox!.y)).toBeLessThan(2);
      const [hydratedStart, hydratedEnd, hydratedGroup] = await Promise.all([
        start.boundingBox(),
        end.boundingBox(),
        group.boundingBox(),
      ]);
      expect(Math.abs(hydratedStart!.x - startBox!.x)).toBeLessThan(2);
      expect(Math.abs(hydratedEnd!.x - endBox!.x)).toBeLessThan(2);
      expect(Math.abs(hydratedGroup!.height - groupBox!.height)).toBeLessThan(2);
      expect(
        await field.evaluate((node) => node === (window as typeof window & { retained?: Element }).retained),
      ).toBe(true);
      await group.getByRole('button', { name: 'Go' }).click();
      await expect(page.locator('#action-count')).toHaveText('1');
      expect(errors).toEqual([]);
    });
}

test('a visually hidden label adds no empty server-side row', async ({ page }) => {
  await renderUnhydrated(page, 'ltr', 'compact', true);
  const group = page.locator('[data-slot="input-group"]');
  const field = page.getByRole('searchbox', { name: 'Search terms' });
  const start = group.locator('[data-align="inline-start"]');
  const [inputBox, startBox, groupBox] = await Promise.all([
    field.boundingBox(),
    start.boundingBox(),
    group.boundingBox(),
  ]);
  expect(Math.abs(inputBox!.y - groupBox!.y)).toBeLessThan(1);
  expect(Math.abs(startBox!.y - inputBox!.y)).toBeLessThan(1);
  await page.evaluate(() => window.hydrateInputGroup!());
  await expect(group).toHaveAttribute('data-mp-group-ready', '');
  await expect.poll(async () => Math.abs((await start.boundingBox())!.y - inputBox!.y)).toBeLessThan(2);
});

test('an explicit input density determines the server-side addon height', async ({ page }) => {
  for (const [groupDensity, fieldDensity] of [
    ['default', 'compact'],
    ['compact', 'default'],
  ] as const) {
    await renderUnhydrated(page, 'ltr', groupDensity, false, fieldDensity);
    const group = page.locator('[data-slot="input-group"]');
    const field = page.getByRole('searchbox', { name: 'Search terms' });
    const start = group.locator('[data-align="inline-start"]');
    const before = (await start.boundingBox())!;
    const input = (await field.boundingBox())!;
    expect(before.height).toBeCloseTo(fieldDensity === 'compact' ? 32 : 48, 1);
    expect(Math.abs(before.y - input.y)).toBeLessThan(1);
    await page.evaluate(() => window.hydrateInputGroup!());
    await expect(group).toHaveAttribute('data-mp-group-ready', '');
    await expect.poll(async () => Math.abs((await start.boundingBox())!.y - before.y)).toBeLessThan(2);
  }
});

test('compact filter, clear and composed action have separate hit targets at narrow widths', async ({
  page,
}) => {
  await page.goto('/checks/input-group-ssr.html?mode=live');
  const input = page.getByRole('searchbox', { name: 'Search terms' });
  const group = input.locator('xpath=ancestor::*[@data-slot="input-group"][1]');
  await input.fill('Test');
  const action = group.getByRole('button', { name: 'Search', exact: true });
  const filter = group.getByRole('button', { name: 'Search filters' });
  const clear = group.getByRole('button', { name: 'Clear search' });
  const output = page.getByTestId('submissions');
  await expect(output).toHaveText('0');
  for (const dir of ['ltr', 'rtl']) {
    await group.evaluate((node: HTMLElement, value) => {
      node.dir = value;
    }, dir);
    for (const width of [160, 180, 200, 220, 240]) {
      await group.evaluate((node: HTMLElement, width) => {
        node.style.width = `${width}px`;
      }, width);
      await expect.poll(async () => (await group.boundingBox())!.width).toBe(width);
      await page.waitForTimeout(100);
      const boxes = await Promise.all([action.boundingBox(), filter.boundingBox(), clear.boundingBox()]);
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!;
          const b = boxes[j]!;
          const overlap =
            Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
            Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
          expect(overlap, `${dir} width ${width}`).toBeLessThan(0.5);
        }
      const box = boxes[1]!;
      const hit = await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label'),
        { x: box.x + box.width / 2, y: box.y + 1 },
      );
      expect(hit, `${dir} filter top edge at width ${width}`).toBe('Search filters');
    }
  }
  await filter.click();
  await expect(page.getByRole('dialog', { name: 'Filters', exact: true })).toBeVisible();
  await expect(output).toHaveText('0');
  await page.keyboard.press('Escape');
  await action.click();
  await expect(output).toHaveText('1');
});

test.describe('static HTML without client scripts', () => {
  test.use({ javaScriptEnabled: false });
  for (const dir of ['ltr', 'rtl'] as const) {
    test('multiple ' + dir + ' adornments never cover the label or each other', async ({ page }) => {
      const addon = (align: 'inline-start' | 'inline-end', text: string) =>
        h(InputGroupAddon, { align }, h(InputGroupText, null, text));
      const html = renderToString(
        h(
          InputGroup,
          { dir, density: 'compact' },
          h(InputGroupInput, { label: 'Duration', defaultValue: '42', clearable: true }),
          addon('inline-start', 'From'),
          addon('inline-start', 'intro'),
          addon('inline-end', 'min'),
          addon('inline-end', 'total'),
        ),
      );
      const css = await readFile('dist/styles.css', 'utf8');
      await page.setContent(
        '<!doctype html><style>' + css + '</style><main style="width: 210px">' + html + '</main>',
      );
      await expect(page.getByRole('textbox', { name: 'Duration' })).toHaveValue('42');
      const items = page.locator('[data-slot="input-group-addon"]');
      await expect(items).toHaveCount(4);
      const intersects = await page
        .locator('label, input, [data-slot="input-group-addon"]')
        .evaluateAll((nodes) => {
          const rects = nodes.map((node) => node.getBoundingClientRect());
          return rects.some((a, i) =>
            rects
              .slice(i + 1)
              .some(
                (b) =>
                  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
                  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5,
              ),
          );
        });
      expect(intersects).toBe(false);
    });
  }
});
