import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('retained tabs follow the accepted selection and preserve drafts while inactive', async ({ page }) => {
  await page.goto('/checks/activity-production.html?mode=tabs');
  const one = page.getByTestId('one');
  const two = page.getByTestId('two');
  const draft = page.getByRole('textbox', { name: 'one draft' });
  const select = (name: string) => page.getByRole('tab', { name, exact: true }).click();
  await draft.fill('Keep my draft');
  await select('two');
  await expect(one).toHaveText('active');
  await expect(two).toHaveText('inactive');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await select('two');
  await expect(one).toHaveText('inactive');
  await expect(two).toHaveText('active');
  const refresh = page.getByRole('button', { name: 'Refresh', exact: true });
  await expect(refresh).toBeEnabled();
  await page.getByRole('button', { name: 'Toggle workspace' }).click();
  await expect(refresh).toBeDisabled();
  await expect(two).toHaveText('inactive');
  await select('one');
  await expect(draft).toHaveValue('Keep my draft');
  await expect(one).toHaveText('inactive');
  await page.getByRole('button', { name: 'Toggle workspace' }).click();
  await expect(one).toHaveText('active');
  await expect(two).toHaveText('inactive');
});

test('nested scopes, explicit activity and document visibility all compose and recover', async ({ page }) => {
  await page.goto('/checks/activity-production.html');
  const state = (name: string) => page.getByTestId(name);
  const refresh = page.getByRole('button', { name: 'Refresh', exact: true });
  for (const name of ['outside', 'parent', 'child', 'sibling'])
    await expect(state(name)).toHaveText('active');
  await refresh.click();
  await expect(state('requests')).toHaveText('1');

  await page.getByRole('button', { name: 'Toggle child' }).click();
  await expect(state('child')).toHaveText('inactive');
  await expect(state('sibling')).toHaveText('active');
  await expect(refresh).toBeDisabled();
  await page.getByRole('button', { name: 'Toggle parent' }).click();
  await page.getByRole('button', { name: 'Toggle child' }).click();
  await expect(state('outside')).toHaveText('active');
  await expect(state('child')).toHaveText('inactive');
  await expect(state('sibling')).toHaveText('inactive');
  await page.getByRole('button', { name: 'Toggle parent' }).click();
  await expect(state('child')).toHaveText('active');
  await expect(state('sibling')).toHaveText('active');
  await expect(refresh).toBeEnabled();

  await page.getByRole('button', { name: 'Toggle explicit activity' }).click();
  await expect(state('child')).toHaveText('active');
  await expect(refresh).toBeDisabled();
  await page.getByRole('button', { name: 'Toggle explicit activity' }).click();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  for (const name of ['outside', 'parent', 'child', 'sibling'])
    await expect(state(name)).toHaveText('inactive');
  await expect(refresh).toBeDisabled();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  for (const name of ['outside', 'parent', 'child', 'sibling'])
    await expect(state(name)).toHaveText('active');
  await expect(refresh).toBeEnabled();
  await expect(state('requests')).toHaveText('1');
});

test('all consumers share a document listener and release it after unmount', async ({ page }) => {
  await page.addInitScript(() => {
    const counts = { add: 0, remove: 0 };
    const add = document.addEventListener.bind(document);
    const remove = document.removeEventListener.bind(document);
    document.addEventListener = ((type: string, ...args: unknown[]) => {
      if (type === 'visibilitychange') counts.add++;
      return (add as (...parameters: unknown[]) => void)(type, ...args);
    }) as typeof document.addEventListener;
    document.removeEventListener = ((type: string, ...args: unknown[]) => {
      if (type === 'visibilitychange') counts.remove++;
      return (remove as (...parameters: unknown[]) => void)(type, ...args);
    }) as typeof document.removeEventListener;
    (window as Window & { activityCounts?: typeof counts }).activityCounts = counts;
  });
  await page.goto('/checks/activity-production.html?mode=subscriptions');
  await expect(page.getByTestId('third')).toHaveText('active');
  const counts = () =>
    page.evaluate(
      () => (window as Window & { activityCounts?: { add: number; remove: number } }).activityCounts,
    );
  await expect.poll(counts).toEqual({ add: 1, remove: 0 });
  await page.getByRole('button', { name: 'Toggle consumers' }).click();
  await expect.poll(counts).toEqual({ add: 1, remove: 1 });
  await page.getByRole('button', { name: 'Toggle consumers' }).click();
  await expect.poll(counts).toEqual({ add: 2, remove: 1 });
});

test('hidden client hydrates the visible server snapshot and then becomes inactive', async ({ page }) => {
  await page.goto('/checks/activity-production.html?mode=hydrate');
  await expect(page.getByTestId('hydration')).toHaveText('inactive');
  await expect(page.locator('#root')).not.toHaveAttribute('data-hydration-error');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByTestId('hydration')).toHaveText('active');
  await expect(page.locator('#root')).not.toHaveAttribute('data-hydration-error');
});

test('the activity example pauses local work and resumes only after both scopes reactivate', async ({
  page,
}) => {
  await page.goto('/checks/activity-production.html?mode=example&locale=en');
  const checks = page.getByText(/^Simulated checks: \d+$/);
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(checks).toHaveText('Simulated checks: 1');
  await page.getByRole('button', { name: 'Background workspace' }).click();
  await expect(page.getByText('Workspace work is paused')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeDisabled();
  const frozen = await checks.textContent();
  await page.waitForTimeout(2200);
  await expect(checks).toHaveText(frozen!);
  await page.getByRole('button', { name: 'Deactivate panel' }).click();
  await page.getByRole('button', { name: 'Return to workspace' }).click();
  await expect(page.getByText('Workspace work is paused')).toBeVisible();
  await page.getByRole('button', { name: 'Activate panel' }).click();
  await expect(page.getByText('Workspace work is active')).toBeVisible();
  await expect(checks).not.toHaveText(frozen!, { timeout: 4000 });
});

test('the Chinese example fits a narrow dark viewport and has no activity panel violations', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/checks/activity-production.html?mode=example&locale=zh');
  await page.locator('html').evaluate((element) => element.setAttribute('data-mp-theme', 'dark'));
  await expect(page.getByText('工作区运行中')).toBeVisible();
  await page.getByRole('button', { name: '将工作区放到后台' }).click();
  await expect(page.getByText('工作区已暂停')).toBeVisible();
  await expect(page.getByRole('button', { name: '刷新', exact: true })).toBeDisabled();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page }).include('[aria-label="活动面板"]').analyze();
  expect(result.violations).toEqual([]);
});
