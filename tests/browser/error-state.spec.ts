import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('retry prevents duplicate requests and neither rejection nor completion confirms recovery', async ({
  page,
}) => {
  await page.goto('/#/components/ErrorState');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Unable to load collections');
  const retry = page.getByRole('button', { name: 'Try again' });
  await retry.evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect(page.locator('output[aria-label="Retry attempts"]')).toHaveText('1 attempt requested');
  await expect(page.getByRole('button', { name: 'Trying…' })).toBeDisabled();
  await expect(retry).toBeEnabled();
  await expect(alert).toBeVisible();

  await page.getByRole('button', { name: 'Resolve next attempt' }).click();
  await expect(page.getByRole('button', { name: 'Resolve next attempt' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await retry.click();
  await expect(page.getByRole('button', { name: 'Trying…' })).toBeDisabled();
  await expect(retry).toBeEnabled();
  await expect(page.locator('output[aria-label="Retry attempts"]')).toHaveText('2 attempts requested');
  await expect(alert).toBeVisible();
  await page.getByRole('button', { name: 'Confirm recovery' }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'The host confirmed recovery.' })).toBeVisible();
});

test('external retry state and table retry share the same accessible behavior', async ({ page }) => {
  await page.goto('/#/components/ErrorState');
  await page.getByRole('button', { name: 'Simulate external retry' }).click();
  await expect(page.getByRole('button', { name: 'Trying…' })).toBeDisabled();
  await expect(page.locator('output[aria-label="Retry attempts"]')).toHaveText('0 attempts requested');
  await page.getByRole('button', { name: 'Simulate external retry' }).click();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled();

  await page.goto('/#/components/MorphicTable/states');
  await page.getByRole('button', { name: 'Error', exact: true }).click();
  const table = page.getByRole('region', { name: 'State example', exact: true });
  await expect(table.locator('.mp-error-state[data-size="compact"]')).toBeVisible();
  await expect(table.getByRole('alert')).toContainText('Could not load the rows.');
  await table.getByRole('button', { name: 'Retry' }).click();
  await expect(table.locator('[data-row-id="A-01"]')).toBeVisible();
});

test('localized error remains readable in both themes at 320px with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/components/ErrorState');
  await page.getByRole('button', { name: '简体中文' }).click();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('无法加载收藏');
  await expect(page.getByRole('button', { name: '再试一次' })).toBeVisible();
  for (const theme of ['light', 'dark']) {
    await page
      .locator('html')
      .evaluate((element, value) => element.setAttribute('data-mp-theme', value), theme);
    await expect(alert).toBeVisible();
    expect((await alert.boundingBox())!.width).toBeLessThanOrEqual(320);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
