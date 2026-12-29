import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/#/components/InputGroup');
  await expect(page.locator('.preview').getByRole('searchbox', { name: 'Search terms' })).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('one editable native field shares its material with independently reachable addons', async ({
  page,
}) => {
  const preview = page.locator('.preview');
  const field = preview.getByRole('searchbox', { name: 'Search terms' });
  const group = field.locator('xpath=ancestor::*[@data-slot="input-group"][1]');
  const start = group.locator('[data-slot="input-group-addon"][data-align="inline-start"]');
  const action = group.getByRole('button', { name: 'Search', exact: true });
  const clear = group.getByRole('button', { name: 'Clear search' });
  await expect(field).toHaveCSS('height', '32px');
  await expect(field).toHaveAttribute('size', '18');
  await expect(group.locator('input')).toHaveCount(1);
  await expect(group.locator('[data-mp-layer="material"]')).toHaveCount(1);
  await expect(field).toHaveCSS('filter', 'none');
  await expect(field).toHaveCSS('transform', 'none');
  await expect
    .poll(async () => {
      const inputBox = (await field.boundingBox())!;
      const startBox = (await start.boundingBox())!;
      const padding = await field.evaluate((node) => parseFloat(getComputedStyle(node).paddingInlineStart));
      return inputBox.x + padding - (startBox.x + startBox.width);
    })
    .toBeGreaterThanOrEqual(0);
  const [clearBox, actionBox] = await Promise.all([clear.boundingBox(), action.boundingBox()]);
  expect(clearBox!.x + clearBox!.width).toBeLessThanOrEqual(actionBox!.x + 1);
  await start.click();
  await expect(field).toBeFocused();
  await field.fill('Edited');
  await field.press('Tab');
  await expect(clear).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
  await field.fill('Design');
  await action.click();
  await expect(preview.locator('output')).toHaveText('Design · Design systems');
  await expect(field).toBeFocused();
  await field.fill('Motion');
  await field.press('Enter');
  await expect(preview.locator('output')).toHaveText('Motion');
});

test('loading, native reset and density changes retain the same input and its editing state', async ({
  page,
}) => {
  const preview = page.locator('.preview');
  const field = preview.getByRole('searchbox', { name: 'Search terms' });
  const address = preview.getByRole('textbox', { name: 'Example address' });
  await field.fill('Kept');
  await field.evaluate((node: HTMLInputElement) => {
    node.setSelectionRange(1, 3);
    (window as typeof window & { composedInput?: HTMLInputElement }).composedInput = node;
  });
  await preview.getByRole('switch', { name: 'Loading' }).click();
  await expect(field).toHaveAttribute('aria-busy', 'true');
  await expect(field).toBeEditable();
  await expect(field.locator('..').locator('[data-mp-glide-wave]')).toHaveCount(1);
  await preview.getByRole('switch', { name: 'Compact layout' }).click();
  await expect(field).toHaveCSS('height', '48px');
  expect(
    await field.evaluate((node: HTMLInputElement) => [
      node === (window as typeof window & { composedInput?: HTMLInputElement }).composedInput,
      node.selectionStart,
      node.selectionEnd,
    ]),
  ).toEqual([true, 1, 3]);
  await address.fill('changed');
  await preview.getByRole('button', { name: 'Reset form' }).click();
  await expect(address).toHaveValue('morphic');
  await expect(field).toHaveValue('Design');
  await expect(field).toHaveCSS('height', '32px');
  await expect(field).not.toHaveAttribute('aria-busy', 'true');
  await expect(preview.locator('output')).toHaveText('Press Enter to search local topics');
});

test('composition events and focus stay on the same editor while material state changes', async ({
  page,
}) => {
  const preview = page.locator('.preview');
  const field = preview.getByRole('searchbox', { name: 'Search terms' });
  await field.focus();
  await field.evaluate((node: HTMLInputElement) => {
    const scope = window as typeof window & {
      compositionInput?: HTMLInputElement;
      compositionEvents?: string[];
    };
    scope.compositionInput = node;
    scope.compositionEvents = [];
    for (const name of ['compositionstart', 'compositionupdate', 'compositionend'])
      node.addEventListener(name, () => scope.compositionEvents!.push(name));
  });
  await field.dispatchEvent('compositionstart', { data: '' });
  await preview.getByRole('switch', { name: 'Loading' }).evaluate((node: HTMLElement) => node.click());
  await field.dispatchEvent('compositionupdate', { data: '拼' });
  await field.dispatchEvent('compositionend', { data: '拼' });
  await expect(field).toBeFocused();
  expect(
    await field.evaluate((node: HTMLInputElement) => {
      const scope = window as typeof window & {
        compositionInput?: HTMLInputElement;
        compositionEvents?: string[];
      };
      return [node === scope.compositionInput, scope.compositionEvents];
    }),
  ).toEqual([true, ['compositionstart', 'compositionupdate', 'compositionend']]);
});

test('a filter remains at the material edge beside a composed end action', async ({ page }) => {
  const preview = page.locator('.preview');
  const field = preview.getByRole('searchbox', { name: 'Search terms' });
  const group = field.locator('xpath=ancestor::*[@data-slot="input-group"][1]');
  const end = group.locator('[data-align="inline-end"]');
  await preview.getByRole('switch', { name: 'Filter panel' }).click();
  const filter = group.getByRole('button', { name: 'Search filters' });
  await expect
    .poll(async () => {
      const addon = (await end.boundingBox())!;
      const trigger = (await filter.boundingBox())!;
      return trigger.x - addon.x - addon.width;
    })
    .toBeGreaterThanOrEqual(-1);
  const [inputBox, triggerBox] = await Promise.all([field.boundingBox(), filter.boundingBox()]);
  expect(Math.abs(triggerBox!.x + triggerBox!.width - inputBox!.x - inputBox!.width)).toBeLessThan(1);
  await filter.click();
  const panel = page.getByRole('dialog', { name: 'Filters', exact: true });
  await expect(panel).toBeVisible();
  await panel.getByRole('switch', { name: 'Exact match' }).click();
  await expect(panel.getByRole('switch', { name: 'Exact match' })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(filter).toBeFocused();
  await field.press('Enter');
  await expect(preview.locator('output')).toHaveText('Design');
});

test('RTL, narrow layout, dark mode and reduced motion retain access to each action', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 850 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.locator('html').evaluate((node) => {
    node.dataset.mpTheme = 'dark';
  });
  const preview = page.locator('.preview');
  const field = preview.getByRole('searchbox', { name: 'Search terms' });
  const group = field.locator('xpath=ancestor::*[@data-slot="input-group"][1]');
  const start = group.locator('[data-align="inline-start"]');
  const end = group.locator('[data-align="inline-end"]');
  await group.evaluate((node: HTMLElement) => {
    node.dir = 'rtl';
  });
  await expect
    .poll(async () => (await start.boundingBox())!.x - (await end.boundingBox())!.x)
    .toBeGreaterThan(0);
  await group.evaluate((node: HTMLElement) => {
    node.style.width = '120px';
  });
  await expect(group).toHaveAttribute('data-stacked', '');
  await field.fill('Narrow');
  await group.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(preview.locator('output')).toHaveText('No matching topics');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
