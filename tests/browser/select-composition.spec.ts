import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test('search and clear use the shared controls while keeping keyboard and composition behavior', async ({
  page,
}) => {
  await page.goto('/checks/select-production.html');
  const field = page.getByRole('combobox', { name: 'Search choice' });
  const clear = page.getByRole('button', { name: 'Clear selection: Search choice' });
  await expect(clear).toHaveClass(/\bmp-button\b/);
  await field.click();
  const search = page.getByRole('searchbox', { name: 'Search options: Search choice' });
  await expect(search).toHaveClass(/\bmp-input\b/);
  await expect(search).toBeFocused();
  await search.fill('beta');
  await search.dispatchEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', isComposing: true });
  await expect(search).toBeFocused();
  await search.press('ArrowDown');
  await expect(page.getByRole('option', { name: 'Beta' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(field).toHaveText('Beta');
  await clear.click();
  await expect(field).toHaveText('Select an option');
});

test('remote and draft actions retain their behavior in a dark reduced-motion portal', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/select-production.html?theme=dark');
  const field = page.getByRole('combobox', { name: 'Remote choice' });
  await field.click();
  const popup = page.locator('.mp-select-popup:visible');
  const search = popup.getByRole('searchbox', { name: 'Search options: Remote choice' });
  await expect(search).toBeFocused();
  const more = popup.getByRole('button', { name: 'Load more' });
  await expect(more).toHaveClass(/\bmp-button\b/);
  await more.click();
  await expect(popup.getByRole('option', { name: 'Two' })).toBeVisible();
  await search.fill('retry');
  const retry = popup.getByRole('button', { name: 'Retry' });
  await expect(retry).toHaveClass(/\bmp-button\b/);
  await retry.click();
  await expect(popup.getByRole('option', { name: 'Retried result' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(field).toBeFocused();

  const draft = page.getByRole('combobox', { name: 'Draft choice' });
  await draft.click();
  const cancel = popup.getByRole('button', { name: 'Cancel' });
  const apply = popup.getByRole('button', { name: 'Apply' });
  await expect(cancel).toHaveClass(/\bmp-button\b/);
  await expect(apply).toHaveClass(/\bmp-button\b/);
  await popup.getByRole('option', { name: 'Beta' }).click();
  await cancel.click();
  await expect(draft).toHaveText('Alpha');
  await draft.click();
  await popup.getByRole('option', { name: 'Beta' }).click();
  await apply.click();
  await expect(draft).toHaveText('Alpha, Beta');
});
