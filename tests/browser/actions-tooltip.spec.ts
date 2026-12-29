import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 720 });
  await page.goto('/checks/actions-tooltip.html');
});

test('first hover works before the underlying native hover listener is installed', async ({ page }) => {
  await page.addInitScript(() => {
    const original = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, listener, options) {
      if (type === 'mouseenter' && this instanceof Element && this.hasAttribute('data-mp-tooltip-trigger')) {
        window.setTimeout(() => original.call(this, type, listener, options), 2000);
        return;
      }
      return original.call(this, type, listener, options);
    };
  });
  await page.reload();
  // A real pointer can arrive before the first stable frame. Waiting for
  // actionability here would miss the Strict Mode mount replay.
  const target = page.getByTestId('cursor-target');
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 30);
  await expect(page.getByTestId('pointer-moves')).not.toHaveText('0');
  const tip = page.getByRole('tooltip').filter({ hasText: 'A hint that follows the pointer' });
  await expect(tip).toBeVisible();
  await tip.hover();
  await page.waitForTimeout(200);
  await expect(tip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
});

test('followCursor tracks both axes, retains child events and remains hoverable', async ({ page }) => {
  const target = page.getByTestId('cursor-target');
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + 35, box.y + 20);
  const tip = page.getByRole('tooltip');
  await expect(tip).toHaveText('A hint that follows the pointer');
  await expect
    .poll(async () => {
      const popup = (await tip.boundingBox())!;
      return Math.abs(popup.x + popup.width / 2 - (box.x + 35));
    })
    .toBeLessThan(3);
  const first = (await tip.boundingBox())!;
  await page.mouse.move(box.x + 165, box.y + 65, { steps: 4 });
  await expect.poll(async () => (await tip.boundingBox())!.x).toBeGreaterThan(first.x + 70);
  await expect.poll(async () => (await tip.boundingBox())!.y).toBeGreaterThan(first.y + 20);
  await expect
    .poll(async () => Number(await page.getByTestId('pointer-moves').textContent()))
    .toBeGreaterThan(0);
  await tip.hover();
  await page.waitForTimeout(250);
  await expect(tip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
  await page.mouse.move(5, 5);
  await target.hover();
  await expect(tip).toBeVisible();
});

test('following can be disabled and re-enabled during a hover', async ({ page }) => {
  const target = page.getByTestId('cursor-target');
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 30);
  const tip = page.getByRole('tooltip');
  await expect(tip).toBeVisible();
  const toggle = page.getByRole('button', { name: 'Toggle following' });
  await toggle.evaluate((button: HTMLButtonElement) => button.click());
  await expect
    .poll(async () => {
      const popup = (await tip.boundingBox())!;
      return Math.abs(popup.x + popup.width / 2 - (box.x + box.width / 2));
    })
    .toBeLessThan(3);
  const anchored = (await tip.boundingBox())!;
  await page.mouse.move(box.x + 160, box.y + 60);
  await expect.poll(async () => (await tip.boundingBox())!.x).toBeCloseTo(anchored.x, 0);
  await toggle.evaluate((button: HTMLButtonElement) => button.click());
  await page.mouse.move(box.x + 50, box.y + 35);
  await expect.poll(async () => (await tip.boundingBox())!.x).toBeLessThan(anchored.x - 30);
});

test('focus and pointer cancellation discard stale cursor positions', async ({ page }) => {
  const target = page.getByTestId('cursor-target');
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 25);
  const tip = page.getByRole('tooltip');
  await expect(tip).toBeVisible();
  await target.focus();
  await expect
    .poll(async () => {
      const popup = (await tip.boundingBox())!;
      return Math.abs(popup.x + popup.width / 2 - (box.x + box.width / 2));
    })
    .toBeLessThan(3);
  await target.dispatchEvent('pointercancel', { pointerType: 'mouse', bubbles: true });
  await expect(tip).toBeVisible();
  await expect(target).toBeFocused();
  await target.blur();
  await page.mouse.move(5, 5);
  await expect(tip).toHaveCount(0);
  await page.mouse.move(box.x + 20, box.y + 25);
  await expect(tip).toBeVisible();
  await target.dispatchEvent('pointercancel', { pointerType: 'mouse', bubbles: true });
  await expect(tip).toHaveCount(0);
});

test('delayed hover cancels on Escape, activation and pointer cancellation, then can reopen', async ({
  page,
}) => {
  // Keep the page clock below the 300 ms deadline even if the test worker
  // is descheduled between pointer delivery and a cancellation.
  const start = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: start });
  await page.reload();
  await page.clock.pauseAt(new Date(+start + 60_000));
  const target = page.getByTestId('delayed-target');
  const tip = page.getByRole('tooltip');
  await target.hover();
  await page.clock.runFor(100);
  await expect(tip).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.clock.runFor(400);
  await expect(tip).toHaveCount(0);
  await page.mouse.move(5, 5);
  await target.hover();
  await page.clock.runFor(100);
  await target.dispatchEvent('pointercancel', { pointerType: 'mouse', bubbles: true });
  await page.clock.runFor(400);
  await expect(tip).toHaveCount(0);
  await page.mouse.move(5, 5);
  await target.hover();
  await page.clock.runFor(100);
  await page.keyboard.press('Enter');
  await page.clock.runFor(400);
  await expect(tip).toHaveCount(0);
  await page.mouse.move(5, 5);
  await target.hover();
  await page.clock.runFor(299);
  await expect(tip).toHaveCount(0);
  await page.clock.runFor(101);
  await expect(tip).toHaveText('Delayed hint');
});

test('a nested tooltip does not open its parent on first hover', async ({ page }) => {
  await page.getByTestId('inner-target').hover();
  const tip = page.getByRole('tooltip');
  await expect(tip).toHaveText('Inner hint');
  await page.waitForTimeout(250);
  await expect(tip).toHaveCount(1);
  await expect(page.getByText('Outer hint')).toHaveCount(0);
});

test('RTL and a cramped viewport retain the source direction and stay on screen', async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 240 });
  const target = page.getByTestId('rtl-target');
  await target.hover();
  const tip = page.getByRole('tooltip');
  await expect(tip).toBeVisible();
  await expect(page.locator('.mp-tooltip-positioner')).toHaveAttribute('dir', 'rtl');
  const box = (await tip.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(280);
  expect(box.y + box.height).toBeLessThanOrEqual(240);
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
});

test('RTL start alignment is anchored to the logical start edge on focus', async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 400 });
  const target = page.getByTestId('rtl-target');
  await target.evaluate((element: HTMLElement) => {
    element.style.right = '120px';
    element.style.bottom = '180px';
  });
  await target.focus();
  const tip = page.getByRole('tooltip');
  await expect(tip).toBeVisible();
  const triggerBox = (await target.boundingBox())!;
  await expect
    .poll(async () => {
      const popup = (await tip.boundingBox())!;
      return Math.abs(popup.x + popup.width - (triggerBox.x + triggerBox.width));
    })
    .toBeLessThan(3);
});

test('an oversized image preview remains inside a short viewport', async ({ page }) => {
  await page.setViewportSize({ width: 220, height: 160 });
  await page.getByRole('button', { name: 'Inspect artwork' }).focus();
  const tip = page.getByRole('tooltip').filter({ hasText: 'Purple abstract artwork preview' });
  await expect(tip).toBeVisible();
  const box = (await tip.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(220);
  expect(box.y + box.height).toBeLessThanOrEqual(160);
  await expect(tip).toHaveCSS('overflow-y', 'auto');
});

test('the image preview and cursor examples work on focus without external assets', async ({ page }) => {
  const failedRequests: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1:5189/')) failedRequests.push(request.url());
  });
  const trigger = page.getByRole('button', { name: 'Inspect artwork' });
  await trigger.focus();
  const tip = page.getByRole('tooltip').filter({ hasText: 'Purple abstract artwork preview' });
  await expect(tip).toContainText('Purple abstract artwork preview');
  await expect(tip.locator('svg[aria-hidden="true"]')).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-describedby', (await tip.getAttribute('id')) as string);
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
  await trigger.blur();
  await page.mouse.move(5, 5);
  await trigger.hover();
  await expect(tip).toContainText('Purple abstract artwork preview');
  await tip.hover();
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
  await trigger.hover();
  await expect(tip).toContainText('Purple abstract artwork preview');
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
  await page.getByRole('button', { name: 'Move pointer or focus' }).focus();
  await expect(page.getByRole('tooltip').filter({ hasText: 'The hint follows the pointer' })).toBeVisible();
  expect(failedRequests).toEqual([]);
});

test('the image preview exposes a named trigger and passes accessibility checks', async ({ page }) => {
  const trigger = page.getByRole('button', { name: 'Inspect artwork' });
  await trigger.focus();
  const tip = page.getByRole('tooltip');
  await expect(tip).toBeVisible();
  await expect(tip).toHaveCSS('opacity', '1');
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(audit.violations).toEqual([]);
});
