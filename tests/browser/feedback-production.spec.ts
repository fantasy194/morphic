import { expect, test, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

async function visit(page: Page, clock = false) {
  if (clock) await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const response = await page.goto('/checks/feedback-production.html');
  expect(response?.ok()).toBe(true);
  if (clock) await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
}

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test('status and count stay legible and placeholders have one loading announcement', async ({ page }) => {
  await visit(page);
  await expect(page.getByText('Ready')).toBeVisible();
  await expect(page.getByTestId('count').locator('.mp-badge__count')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.getByTestId('count').locator('.mp-rolling-sr')).toHaveText('99+');
  await expect(page.getByTestId('count').locator('.mp-badge__sr')).toHaveText('125');
  await expect(page.getByTestId('zero').locator('.mp-badge__sr')).toHaveText('0');
  const anchor = page.locator('.mp-badge-anchor');
  const control = await anchor.getByRole('button', { name: 'Inbox' }).boundingBox();
  const indicator = await anchor.locator('.mp-badge-anchor__badge').boundingBox();
  expect(
    control && indicator && indicator.x + indicator.width / 2 > control.x + control.width / 2,
  ).toBeTruthy();
  await page.mouse.click(control!.x + control!.width - 1, control!.y + 1);
  await expect(page.getByTestId('anchor-clicks')).toHaveText('1');
  const group = page.getByRole('status').filter({ hasText: 'Loading cards' });
  await expect(group).toHaveCount(1);
  await expect(group.locator('.mp-skeleton')).toHaveCount(3);
  await expect(page.getByTestId('reduced-skeleton')).toHaveCSS('animation-name', 'none');
  const audit = await new AxeBuilder({ page }).include('main').analyze();
  expect(audit.violations).toEqual([]);
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  const lightAudit = await new AxeBuilder({ page }).include('main').analyze();
  expect(lightAudit.violations).toEqual([]);
});

test('timed dismissal pauses for pointer and focus, then spends the remaining budget', async ({ page }) => {
  await visit(page, true);
  await page.getByRole('button', { name: 'Add timed' }).click();
  const card = page.locator('.mp-toast').filter({ hasText: 'timed message' });
  await expect(card).toBeVisible();
  await page.clock.fastForward(400);
  await card.hover();
  await page.clock.fastForward(1500);
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Dismiss notification' }).focus();
  await page.mouse.move(0, 0);
  await page.clock.fastForward(1500);
  await expect(card).toBeVisible();
  await page.getByRole('button', { name: 'Add timed' }).focus();
  await page.clock.fastForward(700);
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId('events')).toHaveText('timed-1:timeout');
});

test('the host can refuse dismissal, and timeout requests are not repeated', async ({ page }) => {
  await visit(page, true);
  await page.getByRole('button', { name: 'Toggle refusal' }).click();
  await page.getByRole('button', { name: 'Add timed' }).click();
  await page.clock.fastForward(1100);
  await expect(page.getByTestId('events')).toHaveText('timed-1:timeout');
  await page.clock.fastForward(5000);
  await expect(page.getByTestId('events')).toHaveText('timed-1:timeout');
  await expect(page.locator('.mp-toast')).toBeVisible();
  await page.locator('.mp-toast__close').click();
  await expect(page.getByTestId('events')).toHaveText('timed-1:timeout,timed-1:close');
  await expect(page.locator('.mp-toast')).toBeVisible();
});

test('each timer is independent and a hidden document pauses its remaining time', async ({ page }) => {
  await visit(page, true);
  await page.getByRole('button', { name: 'Add timed' }).click();
  await page.clock.fastForward(400);
  await page.getByRole('button', { name: 'Add timed' }).click();
  const first = page.locator('.mp-toast').filter({ hasText: 'Detail timed-1' });
  const second = page.locator('.mp-toast').filter({ hasText: 'Detail timed-2' });
  await first.hover();
  await page.clock.fastForward(1100);
  await expect(second).toHaveCount(0);
  await expect(first).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.mouse.move(0, 0);
  await page.clock.fastForward(1500);
  await expect(first).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.fastForward(700);
  await expect(first).toHaveCount(0);
  await expect(page.getByTestId('events')).toHaveText('timed-2:timeout,timed-1:timeout');
});

test('actions and Escape request distinct dismissals; live regions use the supplied priority', async ({
  page,
}) => {
  await visit(page);
  await page.getByRole('button', { name: 'Add action' }).click();
  await expect(page.locator('.mp-toast__sr[role="status"]')).toContainText('action message. Detail action-1');
  await page.getByRole('button', { name: 'Apply action' }).click();
  await expect(page.getByTestId('actions')).toHaveText('1');
  await expect(page.getByTestId('events')).toHaveText('action-1:action');
  await page.getByRole('button', { name: 'Add urgent' }).click();
  await expect(page.locator('.mp-toast__sr[role="alert"]')).toContainText(
    'Attention needed. Detail urgent-2',
  );
  // Pointer activation does not focus a button on every platform. Establish
  // the focus origin explicitly so this exercises keyboard focus restoration.
  await page.getByRole('button', { name: 'Add urgent' }).focus();
  const close = page.getByRole('button', { name: 'Dismiss notification' });
  await close.focus();
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.mp-toast')).toHaveCount(0);
  await expect(page.getByTestId('events')).toHaveText('action-1:action,urgent-2:escape');
  await expect(page.getByRole('button', { name: 'Add urgent' })).toBeFocused();
});

test('the portal follows its local theme, reduced motion and a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await visit(page);
  await page.getByRole('button', { name: 'Add persistent' }).click();
  const viewport = page.locator('.mp-toast-viewport');
  const card = page.locator('.mp-toast');
  await expect(viewport).toHaveAttribute('data-mp-theme', 'dark');
  await expect(card).toHaveCSS('animation-name', 'none');
  const dark = await card.evaluate((element) => getComputedStyle(element).backgroundColor);
  const box = await card.boundingBox();
  expect(box && box.x >= 0 && box.x + box.width <= 320).toBeTruthy();
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(viewport).toHaveAttribute('data-mp-theme', 'light');
  await expect
    .poll(() => card.evaluate((element) => getComputedStyle(element).backgroundColor))
    .not.toBe(dark);
});
