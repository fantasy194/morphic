import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/cell05.html');
  expect(response?.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('double click, keyboard editing and blur keep the host value authoritative', async ({ page }) => {
  await page.locator('.mp-data-cell__value').filter({ hasText: 'Plan release' }).dblclick();
  const input = page.getByRole('textbox', { name: 'Task title' });
  const confirmed = page.getByTestId('title');
  await expect(input).toBeFocused();
  await input.fill('Review the release');
  await page.getByRole('button', { name: 'External update' }).click();
  await expect(confirmed).toHaveText('Changed by host');
  await expect(input).toHaveValue('Review the release');
  await input.focus();
  await input.press('Enter');
  await expect(confirmed).toHaveText('Review the release');
  await expect(page.getByTestId('submits')).toHaveText('0');
  const edit = page.getByRole('button', { name: 'Edit Task title' });
  await expect(edit).toBeFocused();
  await edit.press('F2');
  await expect(input).toHaveValue('Review the release');
  await input.fill('A draft to discard');
  await input.press('Escape');
  await expect(confirmed).toHaveText('Review the release');
  await expect(edit).toBeFocused();
  await expect(page.getByTestId('calls')).toHaveText('1');
  await edit.press('Space');
  await expect(input).toBeFocused();
  await input.fill('redirect');
  await page.getByRole('button', { name: 'Save Task title' }).click();
  await expect(confirmed).toHaveText('Redirected');
});

test('invalid values, rejected updates and exceptions preserve the draft', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit Task title' }).click();
  const input = page.getByRole('textbox', { name: 'Task title' });
  await input.fill('');
  await input.press('Enter');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toHaveText('Enter a task title.');
  await expect(page.getByTestId('title')).toHaveText('Plan release');
  await expect(page.getByTestId('calls')).toHaveText('0');
  await input.fill('A revised task');
  await expect(input).not.toHaveAttribute('aria-invalid');
  await input.press('Escape');

  for (const name of ['Rejected task', 'Thrown task']) {
    await page.getByRole('button', { name: 'Edit ' + name }).click();
    const field = page.getByRole('textbox', { name });
    await field.fill('Proposed');
    await field.press('Enter');
    await expect(page.getByRole('alert')).toHaveText('Could not save. Try again.');
    await expect(field).toHaveValue('Proposed');
    await field.press('Escape');
    await expect(page.getByRole('button', { name: 'Edit ' + name })).toBeFocused();
  }
  await expect(page.getByRole('button', { name: 'Edit Locked task' })).toBeDisabled();
});

test('an asynchronous save waits for the host and allows a rejected draft to be retried', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Edit Async task' }).click();
  const input = page.getByRole('textbox', { name: 'Async task' });
  await input.fill('Publish release notes');
  await input.press('Enter');
  await expect(page.locator('.mp-data-cell__control[aria-busy="true"]')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Save Async task' })).toBeDisabled();
  await expect(input).toHaveAttribute('readonly');
  await expect(page.getByText('Saving…')).toBeVisible();
  await expect(page.getByTestId('async-value')).toHaveText('Prepare notes');
  await page.getByRole('button', { name: 'Reject async' }).click();
  await expect(page.getByRole('alert')).toHaveText('Could not save. Try again.');
  await expect(input).toHaveValue('Publish release notes');
  await expect(input).not.toHaveAttribute('readonly');
  await page.getByRole('button', { name: 'Save Async task' }).click();
  await expect(page.getByText('Saving…')).toBeVisible();
  await expect(input).toBeFocused();
  await page.getByRole('button', { name: 'Accept async' }).click();
  await expect(page.getByTestId('async-value')).toHaveText('Publish release notes');
  await expect(page.getByRole('button', { name: 'Edit Async task' })).toBeVisible();
});

test('an outstanding request can settle after the row unmounts', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit Async task' }).click();
  const input = page.getByRole('textbox', { name: 'Async task' });
  await input.fill('Prepare launch');
  await input.press('Enter');
  await page.getByRole('button', { name: 'Toggle async cell' }).click();
  await expect(input).toHaveCount(0);
  await page.getByRole('button', { name: 'Accept async' }).click();
  await expect(page.getByTestId('async-value')).toHaveText('Prepare launch');
  await page.getByRole('button', { name: 'Toggle async cell' }).click();
  await expect(page.getByText('Prepare launch', { exact: true }).first()).toBeVisible();
});

test('input method composition does not submit on Enter', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit Task title' }).click();
  const input = page.getByRole('textbox', { name: 'Task title' });
  await input.fill('项目规划');
  await input.dispatchEvent('compositionstart');
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true, keyCode: 229 });
  await expect(page.getByTestId('calls')).toHaveText('0');
  await expect(input).toBeVisible();
  await input.dispatchEvent('compositionend');
  await input.press('Enter');
  await expect(page.getByTestId('title')).toHaveText('项目规划');
  await expect(page.getByTestId('calls')).toHaveText('1');
});

test('a host can disable an open editor without losing its draft', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit Dynamic task' }).click();
  const input = page.getByRole('textbox', { name: 'Dynamic task' });
  await input.fill('Continue later');
  await page.getByRole('button', { name: 'Toggle disabled' }).click();
  await expect(input).toBeDisabled();
  await expect(input).toHaveValue('Continue later');
  await expect(page.getByRole('button', { name: 'Save Dynamic task' })).toBeDisabled();
  await page.getByRole('button', { name: 'Toggle disabled' }).click();
  await expect(input).toBeEnabled();
  await input.press('Escape');
  await expect(page.getByText('Pause safely')).toBeVisible();
});

test('material moves independently of input, respects feedback and reduced motion, and fits narrow cells', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const display = page.locator('.mp-data-cell__value').filter({ hasText: 'Plan release' });
  const displaySurface = display.locator('..').locator('.mp-data-cell__surface');
  await display.hover();
  const displayBox = await display.boundingBox();
  await page.mouse.down();
  await page.waitForTimeout(120);
  expect(
    parseFloat(await displaySurface.evaluate((element) => getComputedStyle(element).scale)),
  ).toBeLessThan(0.99);
  expect(await display.boundingBox()).toEqual(displayBox);
  await page.mouse.up();
  const cell = page.locator('section[aria-label="Narrow cell"] .mp-data-cell');
  const button = cell.getByRole('button', { name: 'Edit Narrow task' });
  const surface = button.locator('.mp-data-cell__action-surface');
  await button.hover();
  const before = await button.boundingBox();
  await page.mouse.down();
  await page.waitForTimeout(120);
  const scale = await surface.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a);
  expect(scale).toBeLessThan(0.97);
  expect(await button.boundingBox()).toEqual(before);
  await page.mouse.up();
  const input = page.getByRole('textbox', { name: 'Narrow task' });
  await expect(input).toBeFocused();
  const first = await input.boundingBox();
  await page.waitForTimeout(200);
  expect(await input.boundingBox()).toEqual(first);
  await expect(input).toHaveCSS('transform', 'none');
  await expect(input).toHaveCSS('filter', 'none');
  expect(first?.width).toBeGreaterThan(25);
  await input.press('Escape');

  await cell.evaluate((element) => element.style.setProperty('--mp-feedback', '0'));
  await button.hover();
  await page.mouse.down();
  await page.waitForTimeout(120);
  await expect
    .poll(() => surface.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a))
    .toBe(1);
  await page.mouse.up();
  await input.press('Escape');

  await page.getByRole('button', { name: 'Toggle reduced motion' }).click();
  await expect(cell).toHaveAttribute('data-mp-reduced', 'true');
  await page.getByRole('button', { name: 'Exponent 5' }).click();
  await expect(cell).toHaveCSS('--mp-corner-scale', '0.4');
  await button.click();
  await expect(cell.locator('.mp-data-cell__surface')).toHaveCSS('transform', 'none');
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.setViewportSize({ width: 320, height: 740 });
  const dimensions = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  expect(dimensions[1]).toBeLessThanOrEqual(dimensions[0]);
  await expect(input).toBeVisible();
  await input.focus();
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS('outline-style', 'none');
  const paint = cell.locator('.mp-data-cell__surface');
  await expect(paint).toHaveCSS('outline-style', 'none');
  expect(await paint.evaluate((node) => getComputedStyle(node, '::after').height)).toBe('4px');
});

test('server markup hydrates and table editing passes automated accessibility checks', async ({ page }) => {
  await page.goto('/checks/cell05.html?hydrate');
  await expect(page.locator('#root')).toHaveAttribute('data-hydration-errors', '0');
  await page.getByRole('button', { name: 'Edit Task title' }).click();
  await expect(page.getByRole('textbox', { name: 'Task title' })).toBeFocused();
  const result = await new AxeBuilder({ page }).include('table').analyze();
  expect(result.violations).toEqual([]);
});
