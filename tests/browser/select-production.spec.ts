import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test('an initially open sheet measures and follows viewport resize without observers', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'ResizeObserver', { value: undefined, configurable: true });
    Object.defineProperty(window, 'MutationObserver', { value: undefined, configurable: true });
  });
  await page.goto('/checks/select-production.html?width-probe');
  await expect(page.getByLabel('Measured width')).toHaveText('640');
  await page.setViewportSize({ width: 800, height: 850 });
  await expect(page.getByLabel('Measured width')).toHaveText('400');
});

test('search, keyboard, a custom value and clearing', async ({ page }) => {
  await page.goto('/checks/select-production.html');
  const field = page.getByRole('combobox', { name: 'Search choice' });
  await field.click();
  const search = page.getByRole('searchbox', { name: 'Search options: Search choice' });
  await expect(search).toBeFocused();
  await search.fill('gam');
  await expect(page.getByRole('option', { name: 'Gamma' })).toBeVisible();
  await search.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(field).toHaveText('Gamma');
  await field.click();
  await search.fill('Delta');
  await page.getByRole('option', { name: 'Add “Delta”' }).click();
  await expect(field).toHaveText('Delta');
  await page.getByRole('button', { name: 'Clear selection: Search choice' }).click();
  await expect(field).toHaveText('Select an option');
});

test('draft values cancel, apply, reset and submit; refused controlled updates stay refused', async ({
  page,
}) => {
  await page.goto('/checks/select-production.html');
  const field = page.getByRole('combobox', { name: 'Draft choice' });
  await field.click();
  await page.getByRole('option', { name: 'Beta' }).click();
  await expect(field).toHaveText('Alpha');
  await expect(page.getByRole('option', { name: 'Gamma' })).toHaveAttribute('aria-disabled', 'true');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await field.click();
  await expect(page.getByRole('option', { name: 'Beta' })).toHaveAttribute('aria-selected', 'false');
  await page.getByRole('option', { name: 'Beta' }).click();
  await page.keyboard.press('Escape');
  await field.click();
  await expect(page.getByRole('option', { name: 'Beta' })).toHaveAttribute('aria-selected', 'false');
  await page.getByRole('option', { name: 'Beta' }).click();
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(field).toHaveText('Alpha, Beta');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByLabel('Submitted')).toHaveText(
    '[["topic","alpha"],["topic","beta"],["refused","alpha"]]',
  );
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(field).toHaveText('Alpha');
  const refused = page.getByRole('combobox', { name: 'Refused choice' });
  await refused.click();
  await page.getByRole('option', { name: 'Beta' }).click();
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByLabel('Proposal')).toHaveText('alpha,beta');
  await expect(refused).toHaveText('Alpha');
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByLabel('Submitted')).toContainText('["refused","alpha"]');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(refused).toHaveText('Alpha');
});

test('an over-limit value can be reduced incrementally', async ({ page }) => {
  await page.goto('/checks/select-production.html');
  const field = page.getByRole('combobox', { name: 'Over limit' });
  await field.click();
  await page.getByRole('option', { name: 'Beta' }).click();
  await expect(field).toHaveText('Alpha, Gamma');
  await page.getByRole('option', { name: 'Gamma' }).click();
  await expect(field).toHaveText('Alpha');
});

test('custom renderers retain the plain option name and work without search', async ({ page }) => {
  await page.goto('/checks/select-production.html');
  const field = page.getByRole('combobox', { name: 'Rendered choice' });
  await expect(field).toHaveText('Selected Alpha');
  await field.click();
  const option = page.getByRole('option', { name: 'Beta', exact: true });
  await expect(option).toContainText('Beta detail');
  await option.click();
  await expect(field).toHaveText('Selected Beta');
});

test('remote pages deduplicate, ignore stale results and show errors', async ({ page }) => {
  await page.goto('/checks/select-production.html');
  const field = page.getByRole('combobox', { name: 'Remote choice' });
  await field.click();
  const search = page.getByRole('searchbox', { name: 'Search options: Remote choice' });
  await expect(page.getByRole('option', { name: 'One' })).toBeVisible();
  await page.getByRole('button', { name: 'Load more' }).click();
  await expect(page.getByRole('option', { name: 'Two' })).toBeVisible();
  await expect(page.getByRole('option', { name: 'One' })).toHaveCount(1);
  await search.fill('old');
  await page.waitForTimeout(40);
  await search.fill('new');
  await expect(page.getByRole('option', { name: 'New result' })).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByRole('option', { name: 'Old result' })).toHaveCount(0);
  await search.fill('error');
  await expect(page.getByRole('alert')).toContainText('Load failed');
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  await search.fill('retry');
  await expect(page.getByRole('alert')).toContainText('Try again');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('option', { name: 'Retried result' })).toBeVisible();
  await search.fill('loop');
  await expect(page.getByRole('option', { name: 'Cycle' })).toBeVisible();
  await page.getByRole('button', { name: 'Load more' }).click();
  await expect(page.getByRole('alert')).toContainText('next page did not advance');
});

test('searchable choice opens inside a modal and Escape closes only the sheet', async ({ page }) => {
  await page.goto('/checks/select-production.html');
  await page.getByRole('button', { name: 'Open preferences' }).click();
  const dialog = page.getByRole('dialog', { name: 'Preferences' });
  const field = dialog.getByRole('combobox', { name: 'Nested choice' });
  await field.click();
  const search = page.getByRole('searchbox', { name: 'Search options: Nested choice' });
  await expect(search).toBeFocused();
  await search.fill('beta');
  await search.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(field).toHaveText('Beta');
  await field.click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await expect(field).toBeFocused();
});

test('nested sheet remains stable while filtering and changing size repeatedly', async ({ page }) => {
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.goto('/checks/select-production.html');
    await page.getByRole('button', { name: 'Open preferences' }).click();
    const dialog = page.getByRole('dialog', { name: 'Preferences' });
    const field = dialog.getByRole('combobox', { name: 'Nested choice' });
    await field.click();
    const search = page.getByRole('searchbox', { name: 'Search options: Nested choice' });
    await search.fill('beta');
    await search.press('ArrowDown');
    const option = page.getByRole('option', { name: 'Beta', exact: true });
    await expect(option).toBeFocused();
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    await expect(option).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(field).toHaveText('Beta');
    await field.click();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(field).toBeFocused();
    await expect(page.locator('.mp-select-positioner:not([hidden])')).toHaveCount(0);
    expect(await page.pageErrors()).toEqual([]);
  }
});

test('the portaled sheet follows the trigger when its width changes inside a dialog', async ({ page }) => {
  // Reuse the page: a second open can overlap the observer teardown of the
  // first. Also resize before the opening spring has finished.
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.goto('/checks/select-production.html');
    await page.getByRole('button', { name: 'Open preferences' }).click();
    const field = page.getByRole('dialog', { name: 'Preferences' }).getByRole('combobox', {
      name: 'Nested choice',
    });
    await field.click();
    const positioner = page.locator('.mp-select-positioner:not([hidden])');
    const widthDifference = async () => {
      const trigger = await field.boundingBox();
      const sheet = await positioner.boundingBox();
      return trigger && sheet ? Math.abs(trigger.width - sheet.width) : Infinity;
    };
    await expect.poll(widthDifference).toBeLessThan(1.5);
    await field.evaluate((element) => {
      element.parentElement!.style.width = '260px';
    });
    await expect(field).toHaveJSProperty('offsetWidth', 260);
    await expect.poll(widthDifference).toBeLessThan(1.5);
    await field.evaluate((element) => {
      element.parentElement!.style.width = '360px';
    });
    await expect(field).toHaveJSProperty('offsetWidth', 360);
    await expect.poll(widthDifference).toBeLessThan(1.5);
    const dialog = page.getByRole('dialog', { name: 'Preferences' });
    await expect
      .poll(() =>
        dialog.evaluate((element) => {
          const matrix = new DOMMatrix(getComputedStyle(element).transform);
          return Math.abs(matrix.a - 1) + Math.abs(matrix.f);
        }),
      )
      .toBeLessThan(0.01);
    await dialog.evaluate((element) => {
      element.style.transform = 'scale(0.75)';
    });
    await expect.poll(widthDifference).toBeLessThan(1.5);
    await page.keyboard.press('Escape');
    await expect(field).toBeFocused();
    await dialog.evaluate((element) => {
      element.style.transform = 'scale(0.6)';
    });
    await field.click();
    await expect.poll(widthDifference).toBeLessThan(1.5);
    await page.keyboard.press('Escape');
    await expect(field).toBeFocused();
    expect(await page.pageErrors()).toEqual([]);
  }
});

test('enhanced sheet works in both themes with reduced motion and narrow layout', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const theme of ['light', 'dark']) {
    await page.goto(`/checks/select-production.html?theme=${theme}`);
    await page.getByRole('combobox', { name: 'Search choice' }).click();
    await expect(page.locator('.mp-select-popup .mp-select-sheet')).toHaveAttribute('data-extent', '1.000');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
      0,
    );
    const result = await new AxeBuilder({ page })
      .include('.mp-select-field')
      .include('.mp-select-popup')
      .analyze();
    expect(result.violations.map(({ id }) => id)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('combobox', { name: 'Search choice' })).toBeFocused();
  }
});
