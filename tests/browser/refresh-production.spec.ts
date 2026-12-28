import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.goto('/checks/refresh-production.html');
});

test('keyboard refresh, pending, failure, retry and confirmed success remain host controlled', async ({
  page,
}) => {
  const status = page.locator('.mp-refresh').getByRole('status');
  const refresh = page.getByRole('button', { name: 'Refresh', exact: true });
  await expect(status).toContainText('Last updated');
  await expect(status.locator('time')).toHaveAttribute('datetime', '2025-01-02T03:04:00.000Z');
  await refresh.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('count')).toHaveText('1');
  await expect(status).toHaveText('Refreshing…');
  await expect(refresh).toBeDisabled();
  await expect(page.locator('.mp-refresh__detail time')).toHaveAttribute(
    'datetime',
    '2025-01-02T03:04:00.000Z',
  );
  await page.getByRole('button', { name: 'Fail request' }).click();
  await expect(status).toHaveText('Refresh failed: Connection unavailable');
  await expect(page.locator('.mp-refresh__detail time')).toHaveAttribute(
    'datetime',
    '2025-01-02T03:04:00.000Z',
  );
  const retry = page.getByRole('button', { name: 'Retry refresh' });
  await retry.focus();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('count')).toHaveText('2');
  await expect(status).toHaveText('Refreshing…');
  await expect(page.getByRole('button', { name: 'Retry refresh' })).toBeDisabled();
  await page.getByRole('button', { name: 'Succeed request' }).click();
  await expect(status.locator('time')).toHaveAttribute('datetime', '2025-02-03T04:05:00.000Z');
  await expect(status).toContainText('Last updated');
  await page.getByRole('button', { name: 'Clear success time' }).click();
  await expect(status).toHaveText('Not refreshed yet');
});

test('deadline never starts work, pauses when requested and stops at zero', async ({ page }) => {
  await page.getByRole('button', { name: 'Set deadline' }).click();
  const detail = page.locator('.mp-refresh__detail');
  await expect(detail).toContainText('Next refresh in 0:0');
  await expect(detail).toHaveAttribute('aria-live', 'off');
  await page.getByRole('button', { name: 'Toggle pause' }).click();
  await expect(detail).toHaveText('Auto refresh paused');
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Toggle pause' }).click();
  await expect(detail).toHaveText('Next refresh in 0:00', { timeout: 4500 });
  await expect(page.getByTestId('count')).toHaveText('0');
  await page.getByRole('button', { name: 'Fail request' }).click();
  await expect(page.locator('.mp-refresh__detail').last()).toHaveText('Retry in 0:00');
  await page.getByRole('button', { name: 'Succeed request' }).click();
  await page.getByRole('button', { name: 'Toggle active' }).click();
  await expect(detail).toHaveText('Auto refresh paused');
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Toggle active' }).click();
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Set invalid deadline' }).click();
  await expect(detail).toHaveCount(0);
});

test('document visibility suspends the display clock and recomputes it on return', async ({ page }) => {
  await page.getByRole('button', { name: 'Set deadline' }).click();
  const detail = page.locator('.mp-refresh__detail');
  await expect(detail).toContainText('Next refresh in');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const frozen = await detail.textContent();
  await page.waitForTimeout(1300);
  await expect(detail).toHaveText(frozen!);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(detail).not.toHaveText(frozen!);
  await expect(page.getByTestId('count')).toHaveText('0');
});

for (const theme of ['light', 'dark'] as const) {
  test(`${theme} narrow layout, reduced motion, localization and accessibility`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page
      .locator('html')
      .evaluate((element, value) => element.setAttribute('data-mp-theme', value), theme);
    await page
      .getByRole('button', { name: 'Toggle language' })
      .evaluate((element: HTMLButtonElement) => element.click());
    const refresh = page.getByRole('button', { name: '刷新', exact: true });
    await expect(refresh).toBeVisible();
    await refresh.focus();
    await expect(page.getByRole('tooltip')).toHaveText('更新当前视图');
    await expect(refresh).toHaveAttribute(
      'aria-describedby',
      (await page.getByRole('tooltip').getAttribute('id')) as string,
    );
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    const violations = await new AxeBuilder({ page }).include('[data-mp-refresh]').analyze();
    expect(violations.violations).toEqual([]);
  });
}

test('the composed task header demonstrates failure, retry and a local action', async ({ page }) => {
  await page.goto('/checks/refresh-production.html?example=en');
  await page.getByRole('button', { name: 'Pause auto refresh' }).click();
  await page.getByRole('button', { name: 'Simulate next failure' }).click();
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page.locator('.mp-refresh').getByRole('status')).toContainText('Refreshing');
  await expect(page.locator('.mp-refresh').getByRole('status')).toContainText('Refresh failed', {
    timeout: 4000,
  });
  await page.getByRole('button', { name: 'Retry refresh' }).click();
  await expect(page.locator('.mp-refresh').getByRole('status')).toContainText('Last updated', {
    timeout: 4000,
  });
  await page.getByRole('button', { name: 'New task' }).click();
  await expect(page.getByText('4 tasks · Moving forward together')).toBeVisible();
  await expect(page.getByText('Untitled task')).toBeVisible();
});
