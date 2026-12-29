import { expect, test } from '@playwright/test';

test('opt-in host roles, nested palette, host utilities and system scheme stay scoped through portals', async ({
  page,
}) => {
  await page.goto('/checks/theme-scope.html');
  const scope = page.locator('#scope');
  const hostButton = page.getByRole('button', { name: 'Host theme' });
  const localPaint = page.getByRole('button', { name: 'Local theme' }).locator('[data-slot=button-surface]');
  const paint = hostButton.locator('[data-slot=button-surface]');
  await expect(page.locator('#native')).toHaveCSS('color-scheme', 'dark');
  await expect(scope).toHaveCSS('color-scheme', 'light');
  await expect(hostButton).toHaveCSS('min-width', '155px');
  await expect(hostButton).toHaveCSS('color', 'rgb(250, 252, 251)');
  await expect(paint).toHaveCSS('background-color', 'rgb(19, 100, 70)');
  await expect(localPaint).toHaveCSS('background-color', 'rgb(19, 169, 189)');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await expect(scope).toHaveCSS('color-scheme', 'dark');
  await expect(scope).toHaveAttribute('data-mp-feedback-reduced', '');
  await expect(page.locator('#inner')).toHaveCSS('color-scheme', 'light');
  const trigger = page.locator('[data-slot=select-trigger]');
  await expect(trigger).toHaveCSS('height', '36px');
  await trigger.press('Enter');
  const popup = page.locator('[data-slot=select-popup]');
  await expect(popup).toBeVisible();
  await expect(popup).toHaveCSS('--mp-floating', '#f4f9f5');
  await page.locator('html').evaluate((node) => node.classList.add('custom'));
  await expect(paint).toHaveCSS('background-color', 'rgb(107, 38, 73)');
  await expect(localPaint).toHaveCSS('background-color', 'rgb(19, 169, 189)');
  await expect(popup).toHaveCSS('--mp-floating', '#f8edf2');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  expect(await page.pageErrors()).toEqual([]);
});
