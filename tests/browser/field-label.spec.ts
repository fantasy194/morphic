import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/field-label.html');
  expect(response?.ok()).toBeTruthy();
});

test('native labels focus the field and the control owns required semantics', async ({ page }) => {
  const example = page.getByRole('region', { name: 'English example' });
  const input = example.getByRole('textbox', { name: 'Project name', exact: true });
  const label = example.locator('label').filter({ hasText: 'Project name' });
  await expect(label.locator('.mp-field__required-indicator')).toHaveAttribute('aria-hidden', 'true');
  await expect(input).toHaveAttribute('required', '');
  expect(await input.evaluate((element: HTMLInputElement) => element.checkValidity())).toBe(false);
  await label.click();
  await expect(input).toBeFocused();
  await input.fill('Orbit');
  expect(await input.evaluate((element: HTMLInputElement) => element.checkValidity())).toBe(true);
  await expect(label).toHaveAttribute('for', (await input.getAttribute('id')) ?? '');
});

test('an id labels a composite group without pretending it is a native label', async ({ page }) => {
  const example = page.getByRole('region', { name: 'English example' });
  const group = example.getByRole('group', { name: 'Project features' });
  const labelledBy = await group.getAttribute('aria-labelledby');
  expect(labelledBy).toBeTruthy();
  const label = example.locator('.mp-field-label').filter({ hasText: 'Project features' });
  await expect(label).toHaveJSProperty('tagName', 'SPAN');
  await expect(label).toHaveAttribute('id', labelledBy!);
  const notes = group.getByRole('checkbox', { name: 'Notes' });
  await notes.focus();
  await page.keyboard.press('Space');
  await expect(notes).toBeChecked();
  await expect(group.getByRole('checkbox', { name: 'Search' })).toBeChecked();
});

test('Input and LiquidTokens reuse the shared label while retaining focus and required behavior', async ({
  page,
}) => {
  const region = page.getByRole('region', { name: 'Existing fields' });
  const input = region.getByRole('textbox', { name: 'Shared input', exact: true });
  const tokens = region.getByRole('textbox', { name: 'Shared tokens', exact: true });
  const inputLabel = region.locator('label[for="builtin-input"]');
  const tokenLabel = region.locator('label[for="builtin-tokens"]');
  await expect(inputLabel).toHaveClass(/mp-field-label/);
  await expect(inputLabel).toHaveClass(/mp-liquid-field__label/);
  await expect(tokenLabel).toHaveClass(/mp-field-label/);
  await expect(tokenLabel).toHaveClass(/mp-field__label/);
  await expect(region.locator('.mp-field__required-indicator')).toHaveCount(2);
  await expect(tokens).toHaveAttribute('aria-required', 'true');
  await inputLabel.click();
  await expect(input).toBeFocused();
  await tokenLabel.click();
  await expect(tokens).toBeFocused();
  await expect(region.getByRole('textbox', { name: 'Hidden input label' })).toBeAttached();
  const hidden = region.locator('.mp-liquid-field__sr').first();
  await expect(hidden).toHaveCSS('position', 'absolute');
  await page.getByRole('button', { name: 'Toggle required' }).click();
  await expect(region.locator('.mp-field__required-indicator')).toHaveCount(0);
  await expect(input).not.toHaveAttribute('required', '');
  await expect(tokens).not.toHaveAttribute('aria-required', 'true');
});

test('both languages work in dark, reduced motion and a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.getByRole('button', { name: 'Toggle reduced motion' }).click();
  const example = page.getByRole('region', { name: 'Chinese example' });
  await expect(example.getByRole('textbox', { name: '项目名称', exact: true })).toBeVisible();
  await expect(example.getByRole('group', { name: '项目功能' })).toBeVisible();
  await expect(example.getByText('必填')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
