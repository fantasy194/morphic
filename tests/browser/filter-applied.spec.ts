import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/filter-applied.html');
  expect(response?.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('controlled removal follows the accepted state and moves focus to the next action', async ({ page }) => {
  const group = page.getByRole('group', { name: 'Applied filters' });
  const alpha = group.getByRole('button', { name: 'Remove Alpha' });
  const beta = group.getByRole('button', { name: 'Remove Beta' });
  await expect(alpha).not.toHaveAttribute('aria-pressed');
  await expect(beta).toBeVisible();
  await page.getByRole('button', { name: 'Refuse removals' }).click();
  await beta.focus();
  await beta.press('Enter');
  await expect(page.getByTestId('applied-request')).toHaveText('["alpha"]');
  await expect(beta).toBeVisible();
  await expect(beta).toBeFocused();
  await expect(group.locator('[data-removing]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Accept removals' }).click();
  await beta.focus();
  await beta.press('Space');
  await expect(alpha).toBeFocused();
  await expect(beta).toHaveCount(0);
  await alpha.press('Enter');
  await expect(page.getByRole('button', { name: 'Restore filters' })).toBeFocused();
  await expect(group).toHaveCount(0, { timeout: 5000 });
});

test('a delayed acceptance does not steal focus after the person moves elsewhere', async ({ page }) => {
  const group = page.getByRole('group', { name: 'Applied filters' });
  await page.getByRole('button', { name: 'Defer removal' }).click();
  const beta = group.getByRole('button', { name: 'Remove Beta' });
  await beta.focus();
  await beta.press('Enter');
  const other = page.getByRole('button', { name: 'Other action' });
  await other.focus();
  await expect(beta).toHaveCount(0);
  await expect(other).toBeFocused();
});

test('restoring a condition interrupts its exit, and reduced motion removes it immediately', async ({
  page,
}) => {
  const group = page.getByRole('group', { name: 'Applied filters' });
  const alpha = group.getByRole('button', { name: 'Remove Alpha' });
  await expect
    .poll(() =>
      alpha.evaluate((element) =>
        Number(getComputedStyle(element.parentElement!).getPropertyValue('--mp-condition-p')),
      ),
    )
    .toBeGreaterThan(0.95);
  await alpha.click();
  await expect(group.locator('.mp-condition[data-removing]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Restore filters' }).click();
  await expect(group.getByRole('button', { name: 'Remove Alpha' })).toBeEnabled();
  await expect(group.locator('.mp-condition[data-removing]')).toHaveCount(0);
  await page.waitForTimeout(500);
  await expect(group.getByRole('button', { name: 'Remove Alpha' })).toBeEnabled();

  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await group.getByRole('button', { name: 'Remove Alpha' }).click();
  await expect(group.locator('.mp-condition[data-removing]')).toHaveCount(0);
  await expect(group.getByRole('button', { name: 'Remove Alpha' })).toHaveCount(0);
});

test('uncontrolled choices, disabled options, variant changes and the legacy adapter preserve semantics', async ({
  page,
}) => {
  const uncontrolled = page.getByRole('group', { name: 'Uncontrolled filters' });
  await expect(uncontrolled.getByRole('button', { name: 'Remove Gamma' })).toBeDisabled();
  await uncontrolled.getByRole('button', { name: 'Remove Alpha' }).click();
  await expect(page.getByTestId('applied-request')).toHaveText('["gamma"]');
  await expect(uncontrolled.getByRole('button', { name: 'Remove Alpha' })).toHaveCount(0);
  await expect(uncontrolled.getByRole('button', { name: 'Remove Gamma' })).toBeDisabled();

  const shared = page.getByRole('group', { name: 'Shared choice' });
  await shared.getByRole('button', { name: 'Beta' }).click();
  await expect(shared.getByRole('button', { name: 'Beta' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Switch variant' }).click();
  await expect(shared.getByRole('button', { name: 'Remove Alpha' })).toBeVisible();
  await expect(shared.getByRole('button', { name: 'Remove Beta' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Switch variant' }).click();
  await expect(shared.getByRole('button', { name: 'Beta' })).toHaveAttribute('aria-pressed', 'false');
  await expect(shared).toHaveAttribute('data-geometry', 'true');

  const legacy = page.getByRole('group', { name: 'Legacy filters' });
  await legacy.getByRole('button', { name: 'Remove Legacy' }).click();
  await expect(legacy).toHaveCount(0, { timeout: 5000 });
});

test('the two variants remain usable in a narrow viewport and pass accessibility checks', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const result = await new AxeBuilder({ page }).include('main').analyze();
  expect(result.violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
