import { expect, test, type Page } from '@playwright/test';

type Harness = {
  pushPrimary: (title: string, duration?: number) => string;
  pushSecondary: (title: string) => string;
  dismissPrimary: (id?: string) => void;
};

async function visit(page: Page, clock = false) {
  if (clock) await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const response = await page.goto('/checks/toast-store.html');
  expect(response?.ok()).toBe(true);
  if (clock) await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
}

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test('external dispatch, request-local hydration and multiple stores remain independent', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  await visit(page);
  await expect(page.getByTestId('hydrated-count')).toHaveText('1');
  const first = await page.evaluate(() =>
    (window as Window & { toastStoreHarness: Harness }).toastStoreHarness.pushPrimary('External event'),
  );
  const second = await page.evaluate(() =>
    (window as Window & { toastStoreHarness: Harness }).toastStoreHarness.pushSecondary('Other instance'),
  );
  expect(first).not.toBe(second);
  await expect(page.getByRole('region', { name: 'Primary notifications' })).toContainText('External event');
  await expect(page.getByRole('region', { name: 'Secondary notifications' })).toContainText('Other instance');
  await expect(page.locator('.mp-toast-viewport--top-end .mp-toast__sr[role="status"]')).toContainText(
    'External event',
  );
  await page.evaluate(
    (id) => (window as Window & { toastStoreHarness: Harness }).toastStoreHarness.dismissPrimary(id),
    second,
  );
  await expect(page.getByTestId('primary-count')).toHaveText('1');
  await expect(page.getByTestId('secondary-count')).toHaveText('1');
  await page.getByRole('button', { name: 'Switch observed store' }).click();
  await page.evaluate(() =>
    (window as Window & { toastStoreHarness: Harness }).toastStoreHarness.pushSecondary('Another event'),
  );
  await expect(page.getByTestId('observed-count')).toHaveText('2');
  await page.evaluate(
    (id) => (window as Window & { toastStoreHarness: Harness }).toastStoreHarness.dismissPrimary(id),
    first,
  );
  await expect(page.getByTestId('primary-count')).toHaveText('0');
  await expect(page.getByTestId('secondary-count')).toHaveText('2');
  await expect(page.getByTestId('observed-count')).toHaveText('2');
  expect(consoleErrors).toEqual([]);
});

test('a dismissing action handles rapid activation once and remains keyboard operable', async ({ page }) => {
  await visit(page);
  await page.getByRole('button', { name: 'Add undo' }).click();
  const action = page.getByRole('button', { name: 'Undo', exact: true });
  await action.evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect(page.getByTestId('undo-count')).toHaveText('1');
  await expect(page.getByTestId('primary-count')).toHaveText('0');
  await page.getByRole('button', { name: 'Add undo' }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('undo-count')).toHaveText('2');
  await expect(page.getByTestId('primary-count')).toHaveText('0');
});

test('overflow restores focus from an evicted toast and Escape still dismisses', async ({ page }) => {
  await visit(page);
  await page.evaluate(() =>
    (window as Window & { toastStoreHarness: Harness }).toastStoreHarness.pushPrimary('First'),
  );
  const origin = page.getByRole('button', { name: 'Add undo' });
  await origin.focus();
  await page
    .getByRole('region', { name: 'Primary notifications' })
    .getByRole('button', { name: 'Dismiss notification' })
    .focus();
  await page.evaluate(() => {
    const store = (window as Window & { toastStoreHarness: Harness }).toastStoreHarness;
    store.pushPrimary('Second');
    store.pushPrimary('Third');
  });
  const region = page.getByRole('region', { name: 'Primary notifications' });
  await expect(region).not.toContainText('First');
  await expect(region).toContainText('Second');
  await expect(region).toContainText('Third');
  await expect(origin).toBeFocused();
  await region.getByRole('button', { name: 'Dismiss notification' }).last().focus();
  await page.keyboard.press('Escape');
  await expect(region).not.toContainText('Third');
  await expect(page.getByTestId('events')).toContainText('escape');
  await expect(origin).toBeFocused();
});

test('the viewport alone runs the timer and forwards dismissal to the store', async ({ page }) => {
  await visit(page, true);
  await page.evaluate(() =>
    (window as Window & { toastStoreHarness: Harness }).toastStoreHarness.pushPrimary('Timed', 1000),
  );
  await expect(page.getByTestId('primary-count')).toHaveText('1');
  await page.clock.fastForward(1100);
  await expect(page.getByTestId('primary-count')).toHaveText('0');
  await expect(page.getByTestId('events')).toHaveText('timeout');
});
