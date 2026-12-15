import { expect, test, type Locator } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

async function tokenColor(element: Locator, token: string) {
  return element.evaluate((node, property) => {
    const probe = document.createElement('span');
    probe.style.display = 'none';
    probe.style.color = `var(${property})`;
    node.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, token);
}

async function noFocusMark(element: Locator) {
  const content = await element.evaluate((node) => getComputedStyle(node, '::after').content);
  expect(['none', 'normal']).toContain(content);
}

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
  const displayButton = display.locator('..').locator('.mp-data-cell__edit');
  const displayAction = displayButton.locator('.mp-data-cell__action-surface');
  await display.hover();
  await expect(displaySurface).toHaveCSS('opacity', '0');
  await expect(displayAction).toHaveCSS('opacity', '1');
  const displayBox = await display.boundingBox();
  await page.mouse.down();
  await expect
    .poll(() => displayAction.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a))
    .toBeLessThan(0.97);
  await expect(displaySurface).toHaveCSS('opacity', '0');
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
  await expect(paint).toHaveCSS('opacity', '1');
  await noFocusMark(paint);
  const focusedColor = await paint.evaluate((node) => getComputedStyle(node).backgroundColor);
  await page.getByRole('button', { name: 'Toggle theme' }).focus();
  const unfocusedColor = await paint.evaluate((node) => getComputedStyle(node).backgroundColor);
  expect(focusedColor).not.toBe(unfocusedColor);
  await input.focus();
  await expect(input).toBeFocused();
});

test('keyboard focus fills only the pencil and leaves no focus line', async ({ page }) => {
  const cell = page
    .locator('.mp-data-cell')
    .filter({ has: page.getByRole('button', { name: 'Edit Task title' }) });
  const button = cell.getByRole('button', { name: 'Edit Task title' });
  const action = button.locator('.mp-data-cell__action-surface');
  const material = cell.locator('.mp-data-cell__surface');
  await expect(button).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(button).toBeFocused();
  expect(await button.evaluate((node) => node.matches(':focus-visible'))).toBe(true);
  await expect(material).toHaveCSS('opacity', '0');
  await expect(action).toHaveCSS('opacity', '1');
  await expect(action).toHaveCSS('background-color', await tokenColor(button, '--mp-focus'));
  await expect(button).toHaveCSS('color', await tokenColor(button, '--mp-accent-ink'));
  await expect(button).toHaveCSS('outline-style', 'none');
  await noFocusMark(button);
});

test('keyboard save restores a visible pencil while pointer cancellation leaves no keyboard marker', async ({
  page,
}) => {
  const button = page.getByRole('button', { name: 'Edit Task title' });
  await button.click();
  const input = page.getByRole('textbox', { name: 'Task title' });
  await input.fill('Publish the plan');
  await input.press('Enter');
  await expect(button).toBeFocused();
  const action = button.locator('.mp-data-cell__action-surface');
  await expect(action).toHaveCSS('background-color', await tokenColor(button, '--mp-focus'));
  await expect(button).toHaveCSS('color', await tokenColor(button, '--mp-accent-ink'));
  await noFocusMark(button);

  await button.click();
  await expect(input).toBeFocused();
  await page.getByRole('button', { name: 'Cancel editing Task title' }).press('Space');
  await expect(button).toBeFocused();
  await expect(action).toHaveCSS('background-color', await tokenColor(button, '--mp-focus'));
  await expect(button).toHaveCSS('color', await tokenColor(button, '--mp-accent-ink'));

  await button.click();
  await expect(input).toBeFocused();
  await page.getByRole('button', { name: 'Cancel editing Task title' }).click();
  await expect(button).toBeVisible();
  await expect(button).not.toHaveAttribute('data-mp-return-focus');
});

test('keyboard return keeps a system focus outline in forced colors', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  test.skip(
    !(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)),
    'Forced colors unavailable',
  );
  const button = page.getByRole('button', { name: 'Edit Task title' });
  await button.click();
  await page.getByRole('textbox', { name: 'Task title' }).press('Escape');
  await expect(button).toBeFocused();
  await expect(button).toHaveCSS('outline-style', 'solid');
  expect(await button.evaluate((node) => parseFloat(getComputedStyle(node).outlineWidth))).toBeGreaterThan(0);
  await noFocusMark(button);
});

test('selected task name and ID stay clear on hover and Escape returns focus to its pencil', async ({
  page,
}) => {
  await page.goto('/#/components/data');
  const row = page.locator('tr[data-row-id="MT-141"]');
  await expect(row).toHaveAttribute('data-selected', 'true');
  const cell = row.locator('[data-column="title"]');
  const display = cell.locator('.mp-data-cell__value');
  const title = display.locator('strong');
  const id = display.locator('small');
  const material = cell.locator('.mp-data-cell__surface');
  const button = cell.getByRole('button', { name: 'Edit Task · MT-141' });
  const action = button.locator('.mp-data-cell__action-surface');
  await expect(title).toHaveText('Define the search API');
  await expect(id).toHaveText('MT-141');

  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => {
      document.documentElement.dataset.mpTheme = value;
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }, theme);
    await title.hover();
    const selectedColor = await cell.evaluate((node) => getComputedStyle(node).backgroundColor);
    for (const part of [title, id]) {
      await part.hover();
      await expect(part).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(display).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(material).toHaveCSS('opacity', '0');
      await expect(action).toHaveCSS('opacity', '1');
      await expect(cell).toHaveCSS('background-color', selectedColor);
      const rowColors = await row.evaluate((node) =>
        [...node.querySelectorAll(':scope > td')].map((td) => getComputedStyle(td).backgroundColor),
      );
      expect(new Set(rowColors)).toEqual(new Set([selectedColor]));
    }
    const valueBox = await display.boundingBox();
    await page.mouse.down();
    await expect
      .poll(() => action.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a))
      .toBeLessThan(0.97);
    await expect(material).toHaveCSS('opacity', '0');
    expect(await display.boundingBox()).toEqual(valueBox);
    await page.mouse.up();

    await title.dblclick();
    const input = cell.getByRole('textbox', { name: 'Task · MT-141' });
    await expect(input).toBeFocused();
    await expect(material).toHaveCSS('opacity', '1');
    await noFocusMark(material);
    await input.fill('Uncommitted edit');
    await input.press('Escape');
    await expect(title).toHaveText('Define the search API');
    await expect(id).toHaveText('MT-141');
    await expect(row).toHaveAttribute('data-selected', 'true');
    await expect(cell).toHaveCSS('background-color', selectedColor);
    await expect(material).toHaveCSS('opacity', '0');
    await expect(button).toBeFocused();
    await expect(action).toHaveCSS('background-color', await tokenColor(button, '--mp-focus'));
    await expect(button).toHaveCSS('color', await tokenColor(button, '--mp-accent-ink'));
    await noFocusMark(button);
    await page.keyboard.press('Tab');
    await expect(button).not.toBeFocused();
    await expect(button).not.toHaveAttribute('data-mp-return-focus');
  }
});

test('server markup hydrates and table editing passes automated accessibility checks', async ({ page }) => {
  await page.goto('/checks/cell05.html?hydrate');
  await expect(page.locator('#root')).toHaveAttribute('data-hydration-errors', '0');
  await page.getByRole('button', { name: 'Edit Task title' }).click();
  await expect(page.getByRole('textbox', { name: 'Task title' })).toBeFocused();
  const result = await new AxeBuilder({ page }).include('table').analyze();
  expect(result.violations).toEqual([]);
});
