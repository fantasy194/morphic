import { expect, test, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

async function visit(page: Page, options: { clock?: boolean; reduced?: boolean } = {}) {
  if (options.clock) await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.emulateMedia({ reducedMotion: options.reduced ? 'reduce' : 'no-preference' });
  const response = await page.goto('/checks/source-toast-stack.html');
  expect(response?.ok()).toBe(true);
  if (options.clock) await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
}
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test('capsules expand and return through the same fixed source, and can reverse mid-flight', async ({
  page,
}) => {
  await visit(page, { clock: true });
  const root = page.locator('.mp-source-toast-stack');
  const source = root.locator('.mp-source-stack-source');
  await expect(source).toHaveAttribute('aria-disabled', 'true');
  await source.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('count')).toHaveText('0');
  const sourceBefore = await source.boundingBox();
  await page
    .getByRole('button', { name: 'Add first' })
    .evaluate((button: HTMLButtonElement) => button.click());
  const first = root.locator('[data-toast-id="first"]');
  await expect(first).toHaveAttribute('data-state', 'open');
  const origin = await first.boundingBox();
  expect((await root.boundingBox())!.height).toBeCloseTo(80, 0);
  const sourceBox = await source.boundingBox();
  expect(sourceBox).toEqual(sourceBefore);
  expect(Math.abs(origin!.y + 40 - (sourceBox!.y + sourceBox!.height / 2))).toBeLessThan(1);
  await page.clock.runFor(100);
  const moving = await first.boundingBox();
  expect(moving!.y).toBeGreaterThan(origin!.y + 1);
  const growingHeight = (await root.boundingBox())!.height;
  expect(growingHeight).toBeGreaterThan(80);
  expect(growingHeight).toBeLessThan(152);
  await expect(first.locator('.mp-source-toast-art [data-mp-bridge]')).toHaveCount(1);
  await expect(first.locator('.mp-source-stack-joint [data-mp-bridge]')).toHaveCount(1);
  await page.clock.runFor(1200);
  const firstSettled = await first.boundingBox();
  expect(firstSettled!.y - origin!.y).toBeCloseTo(72, 0);
  expect((await root.boundingBox())!.height).toBeCloseTo(152, 0);
  await expect(first.locator('.mp-source-toast-leading')).toHaveAttribute('r', '32');

  await page
    .getByRole('button', { name: 'Add second' })
    .evaluate((button: HTMLButtonElement) => button.click());
  const second = root.locator('[data-toast-id="second"]');
  const secondStart = await second.boundingBox();
  expect(Math.abs(secondStart!.y - origin!.y)).toBeLessThan(1);
  await page.clock.runFor(100);
  await expect(first.locator('[data-mp-wave]')).toHaveCount(1);
  expect((await first.boundingBox())!.y).toBeGreaterThan(firstSettled!.y);
  await page.clock.runFor(1200);
  expect((await second.boundingBox())!.y - origin!.y).toBeCloseTo(72, 0);
  const firstAfterSecond = await first.boundingBox();
  expect(firstAfterSecond!.y - origin!.y).toBeCloseTo(144, 0);
  expect(await source.boundingBox()).toEqual(sourceBefore);

  await first.getByRole('button', { name: 'Dismiss notification: first message' }).click();
  await expect(first).toHaveAttribute('data-state', 'closing');
  await expect(first).toHaveAttribute('aria-hidden', 'true');
  await page.clock.runFor(100);
  const returning = await first.boundingBox();
  expect(returning!.y).toBeLessThan(firstAfterSecond!.y);
  await page
    .getByRole('button', { name: 'Add first' })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(first).toHaveAttribute('data-state', 'open');
  expect((await first.boundingBox())!.y).toBeCloseTo(returning!.y, 1);
  await page.clock.runFor(1300);
  expect((await first.boundingBox())!.y - origin!.y).toBeCloseTo(72, 0);
  expect(await source.boundingBox()).toEqual(sourceBefore);
  await root.getByRole('button', { name: 'Dismiss all notifications' }).click();
  await expect(root.locator('[data-state="closing"]')).toHaveCount(2);
  await expect(source).toHaveAttribute('aria-expanded', 'false');
  await page.clock.runFor(1300);
  await expect(root.locator('.mp-source-stack-row')).toHaveCount(0);
  expect(await source.boundingBox()).toEqual(sourceBefore);
});

test('bulk close includes queued items, including the per-item callback fallback', async ({ page }) => {
  await visit(page, { reduced: true });
  const root = page.locator('.mp-source-toast-stack');
  await page.getByRole('button', { name: 'Add first' }).click();
  await page.getByRole('button', { name: 'Add second' }).click();
  await page.getByRole('button', { name: 'Add third' }).click();
  const clear = root.getByRole('button', { name: 'Dismiss all notifications' });
  await clear.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('events')).toHaveText('all:3');
  await expect(page.getByTestId('count')).toHaveText('0');
  await expect(root.locator('.mp-source-stack-source')).toBeFocused();
  await page.getByRole('button', { name: 'Toggle batch fallback' }).click();
  await page.getByRole('button', { name: 'Add first' }).click();
  await page.getByRole('button', { name: 'Add second' }).click();
  await page.getByRole('button', { name: 'Add third' }).click();
  await root.getByRole('button', { name: 'Dismiss all notifications' }).click();
  await expect(page.getByTestId('events')).toHaveText('all:3,first:close,second:close,third:close');
  await expect(page.getByTestId('count')).toHaveText('0');
});

test('controlled queues promote waiting items, reject changes, and close the full batch', async ({
  page,
}) => {
  await visit(page, { reduced: true });
  const root = page.locator('.mp-source-toast-stack');
  await page.getByRole('button', { name: 'Add first' }).click();
  await page.getByRole('button', { name: 'Add second' }).click();
  await page.getByRole('button', { name: 'Add third' }).click();
  await expect(root).toHaveAttribute('data-visible-count', '2');
  await expect(root).toHaveAttribute('data-pending-count', '1');
  await expect(root.locator('.mp-source-stack-source')).toHaveAccessibleDescription(
    '3 notifications 1 more notification waiting',
  );
  await expect(root.locator('.mp-source-stack-source .lucide-bell')).toHaveCount(1);
  await expect(root.locator('.mp-source-stack-count')).toHaveText('3');
  await expect(root.locator('[data-toast-id="third"]')).toHaveCount(0);
  await expect(root.locator('[role="alert"]')).toContainText('second message. Detail second');

  await page.getByRole('button', { name: 'Toggle refusal' }).click();
  await root.getByRole('button', { name: 'Dismiss notification: second message' }).click();
  await expect(page.getByTestId('count')).toHaveText('3');
  await expect(root.locator('[data-toast-id="second"]')).toHaveAttribute('data-state', 'open');
  await page.getByRole('button', { name: 'Toggle refusal' }).click();
  await root.getByRole('button', { name: 'Dismiss notification: second message' }).click();
  await expect(root.locator('[data-toast-id="third"][data-state="open"]')).toHaveCount(1);
  await expect(root).toHaveAttribute('data-pending-count', '0');
  await expect(root.locator('[role="status"]')).toContainText('third message. Detail third');
  await root.getByRole('button', { name: 'Dismiss all notifications' }).click();
  await expect(page.getByTestId('count')).toHaveText('0');
  await expect(page.getByTestId('events')).toHaveText('second:close,second:close,all:2');
  await expect(root.locator('.mp-source-stack-row')).toHaveCount(0);
  await expect(root.locator('.mp-source-stack-source')).toHaveAttribute('aria-disabled', 'true');
});

test('an optional source action works in the empty and populated states', async ({ page }) => {
  await visit(page, { reduced: true });
  await page.getByRole('button', { name: 'Toggle source action' }).click();
  const root = page.locator('.mp-source-toast-stack');
  const source = root.getByRole('button', { name: 'Add source reminder' });
  await expect(source).toBeEnabled();
  const bellBefore = await source.locator('svg').boundingBox();
  await source.click();
  await expect(root.locator('[data-toast-id="source-1"][data-state="open"]')).toHaveCount(1);
  const bellAfter = await source.locator('svg').boundingBox();
  expect(bellAfter!.x).toBeCloseTo(bellBefore!.x, 1);
  expect(bellAfter!.y).toBeCloseTo(bellBefore!.y, 1);
  await source.click();
  await expect(root.locator('[data-toast-id="source-2"][data-state="open"]')).toHaveCount(1);
  await expect(root.locator('.mp-source-stack-count')).toHaveText('2');
});

test('the main example starts with an actionable bell and undo changes the real reminder list', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const response = await page.goto('/#/components/SourceToast');
  expect(response?.ok()).toBe(true);
  const demo = page.locator('.preview .demo[data-example="SourceToast"]');
  const source = demo.getByRole('button', { name: 'Add reminder' });
  await expect(source).toBeVisible();
  await expect(demo.locator('.mp-source-stack-row')).toHaveCount(0);
  const label = await source.locator('.mp-source-stack-source-label').boundingBox();
  const circle = await demo.locator('.mp-source-stack-source-paint circle').boundingBox();
  const bellBefore = await source.locator('svg').boundingBox();
  expect(label!.x + label!.width).toBeLessThanOrEqual(circle!.x - 6);
  await source.click();
  await source.click();
  await expect(demo.locator('.mp-source-stack-row[data-state="open"]')).toHaveCount(2);
  const bellAfter = await source.locator('svg').boundingBox();
  expect(bellAfter!.x).toBeCloseTo(bellBefore!.x, 0);
  expect(bellAfter!.y).toBeCloseTo(bellBefore!.y, 0);
  const firstRow = demo.locator('.mp-source-stack-row[data-state="open"]').first();
  const paint = await firstRow.locator('.mp-source-toast-art').boundingBox();
  const copy = await firstRow.locator('.mp-source-stack-copy').boundingBox();
  expect(copy!.y - (paint!.y + 8)).toBeGreaterThanOrEqual(6);
  expect(paint!.y + 72 - (copy!.y + copy!.height)).toBeGreaterThanOrEqual(6);
  await expect(demo.locator('ul')).toContainText('Review design notes');
  await expect(demo.locator('ul')).toContainText('Prepare agenda');
  await demo.getByRole('button', { name: 'Undo', exact: true }).first().click();
  await expect(demo.locator('ul')).toContainText('Review design notes');
  await expect(demo.locator('ul')).not.toContainText('Prepare agenda');
  await demo.getByRole('button', { name: 'Clear notifications' }).click();
  await expect(demo.locator('.mp-source-stack-row')).toHaveCount(0);
  await expect(demo.locator('ul')).toContainText('Review design notes');
});

test('an inline stack grows with the document on a narrow screen instead of covering preceding content', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/components/SourceToast');
  const demo = page.locator('.preview .demo[data-example="SourceToast"]');
  await demo.scrollIntoViewIfNeeded();
  const source = demo.getByRole('button', { name: 'Add reminder' });
  await source.click();
  await source.click();
  const root = demo.locator('.mp-source-toast-stack');
  await expect(root).toHaveAttribute('data-placement', 'below');
  await expect(root.locator('[data-state="open"]')).toHaveCount(2);
  const sourceBounds = await source.boundingBox();
  for (const row of await root.locator('[data-state="open"]').all()) {
    const bounds = await row.boundingBox();
    expect(
      bounds && bounds.y > sourceBounds!.y && bounds.x >= 0 && bounds.x + bounds.width <= 320,
    ).toBeTruthy();
  }
});

test('closing a focused item returns focus to the source and the undo action is keyboard operable', async ({
  page,
}) => {
  await visit(page, { reduced: true });
  await page.getByRole('button', { name: 'Add first' }).click();
  const root = page.locator('.mp-source-toast-stack');
  await root.getByRole('button', { name: 'Undo first' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('actions')).toHaveText('1');
  await expect(page.getByTestId('events')).toHaveText('first:action');
  await expect(root.locator('.mp-source-stack-source')).toBeFocused();
  await page.getByRole('button', { name: 'Add first' }).click();
  await root.getByRole('button', { name: 'Dismiss notification: first message' }).focus();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('events')).toHaveText('first:action,first:escape');
  await expect(root.locator('.mp-source-stack-source')).toBeFocused();
});

test('Escape on the bell dismisses the latest visible item inside a dialog', async ({ page }) => {
  await visit(page, { reduced: true });
  await page.getByRole('button', { name: 'Toggle dialog context' }).click();
  await page.getByRole('button', { name: 'Add first' }).click();
  await page.getByRole('button', { name: 'Add second' }).click();
  const source = page.getByRole('button', { name: 'Notification source' });
  await source.focus();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('events')).toHaveText('second:escape');
  await expect(page.locator('[data-toast-id="first"][data-state="open"]')).toHaveCount(1);
  await expect(source).toBeFocused();
});

test('a keyboard target focused during entry immediately becomes visible at its destination', async ({
  page,
}) => {
  await visit(page, { clock: true });
  await page
    .getByRole('button', { name: 'Add first' })
    .evaluate((button: HTMLButtonElement) => button.click());
  const root = page.locator('.mp-source-toast-stack');
  const row = root.locator('[data-toast-id="first"]');
  const source = root.locator('.mp-source-stack-source');
  const sourceBounds = await source.boundingBox();
  const close = row.getByRole('button', { name: 'Dismiss notification: first message' });
  await close.focus();
  await expect(close).toBeFocused();
  await expect(row.locator('.mp-source-toast-leading')).toHaveAttribute('r', '32');
  expect((await row.boundingBox())!.y - (sourceBounds!.y - 18)).toBeCloseTo(72, 0);
});

test('hovering one visible item does not pause a different item', async ({ page }) => {
  await visit(page, { clock: true, reduced: true });
  await page.getByRole('button', { name: 'Add timed', exact: true }).click();
  await page.clock.runFor(200);
  await page.getByRole('button', { name: 'Add timed two' }).click();
  const root = page.locator('.mp-source-toast-stack');
  const first = root.locator('[data-toast-id="timed"]');
  await first.hover();
  await page.clock.runFor(1100);
  await expect(root.locator('[data-toast-id="timed2"]')).toHaveCount(0);
  await expect(first).toHaveAttribute('data-state', 'open');
  await page.mouse.move(0, 0);
  await page.clock.runFor(900);
  await expect(page.getByTestId('events')).toHaveText('timed2:timeout,timed:timeout');
});

test('timers pause for the source, item focus and hidden pages; queued timers start only when shown', async ({
  page,
}) => {
  await visit(page, { clock: true, reduced: true });
  await page.getByRole('button', { name: 'Add first' }).click();
  await page.getByRole('button', { name: 'Add second' }).click();
  await page.getByRole('button', { name: 'Add timed', exact: true }).click();
  await page.clock.runFor(3000);
  await expect(page.getByTestId('count')).toHaveText('3');
  const root = page.locator('.mp-source-toast-stack');
  await root.getByRole('button', { name: 'Dismiss notification: first message' }).click();
  await expect(root.locator('[data-toast-id="timed"][data-state="open"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Add timed', exact: true }).focus();
  await page.mouse.move(0, 0);
  await page.clock.runFor(250);
  await root.locator('.mp-source-stack-source').hover();
  await page.clock.runFor(2000);
  await expect(page.getByTestId('count')).toHaveText('2');
  await root.getByRole('button', { name: 'Dismiss notification: timed message' }).focus();
  await page.mouse.move(0, 0);
  await page.clock.runFor(2000);
  await expect(page.getByTestId('count')).toHaveText('2');
  await page.getByRole('button', { name: 'Add timed', exact: true }).focus();
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(2000);
  await expect(page.getByTestId('count')).toHaveText('2');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(800);
  await expect(page.getByTestId('events')).toHaveText('first:close,timed:timeout');
});

test('auto placement avoids the viewport edge and both themes pass accessibility checks', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 430 });
  await visit(page, { reduced: true });
  await page.getByRole('button', { name: 'Toggle edge' }).click();
  await page.getByRole('button', { name: 'Add first' }).click();
  await page.getByRole('button', { name: 'Add second' }).click();
  await page.getByRole('button', { name: 'Add third' }).click();
  const root = page.locator('.mp-source-toast-stack');
  await expect(root).toHaveAttribute('data-placement', 'above');
  for (const row of await root.locator('[data-state="open"]').all()) {
    const bounds = await row.boundingBox();
    expect(
      bounds &&
        bounds.x >= 0 &&
        bounds.x + bounds.width <= 320 &&
        bounds.y >= 0 &&
        bounds.y + bounds.height <= 430,
    ).toBeTruthy();
  }
  await expect(root.locator('[data-mp-wave]')).toHaveCount(0);
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => {
      document.documentElement.dataset.mpTheme = value;
    }, theme);
    const audit = await new AxeBuilder({ page }).include('.stage').analyze();
    expect(audit.violations).toEqual([]);
  }
});

test('a short viewport keeps only fitting items visible and preserves the rest as a queue', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 210 });
  await visit(page, { reduced: true });
  await page
    .getByRole('button', { name: 'Toggle edge' })
    .evaluate((button: HTMLButtonElement) => button.click());
  const source = page.locator('.mp-source-stack-source');
  const before = await source.boundingBox();
  await page
    .getByRole('button', { name: 'Add first' })
    .evaluate((button: HTMLButtonElement) => button.click());
  await page
    .getByRole('button', { name: 'Add second' })
    .evaluate((button: HTMLButtonElement) => button.click());
  const root = page.locator('.mp-source-toast-stack');
  await expect(root).toHaveAttribute('data-placement', 'above');
  await expect(root).toHaveAttribute('data-visible-count', '1');
  await expect(root).toHaveAttribute('data-pending-count', '1');
  expect((await source.boundingBox())!.y).toBeCloseTo(before!.y, 0);
  const row = root.locator('[data-state="open"]');
  const bounds = await row.boundingBox();
  expect(bounds && bounds.y >= 0 && bounds.y + bounds.height <= 210).toBeTruthy();
  await row
    .getByRole('button', { name: 'Dismiss notification: first message' })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(root.locator('[data-toast-id="second"][data-state="open"]')).toHaveCount(1);
  await expect(page.getByTestId('count')).toHaveText('1');
});

test('resizing a positioned stack queues clipped items and returns focus to the source', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 430 });
  await visit(page, { reduced: true });
  await page.getByRole('button', { name: 'Toggle edge' }).click();
  await page.getByRole('button', { name: 'Add first' }).click();
  await page.getByRole('button', { name: 'Add second' }).click();
  await page.getByRole('button', { name: 'Add third' }).click();
  const root = page.locator('.mp-source-toast-stack');
  await expect(root).toHaveAttribute('data-visible-count', '2');
  await root.getByRole('button', { name: 'Dismiss notification: second message' }).focus();
  await page.setViewportSize({ width: 320, height: 210 });
  await expect(root).toHaveAttribute('data-visible-count', '1');
  await expect(root).toHaveAttribute('data-pending-count', '2');
  await expect(root.locator('.mp-source-stack-source')).toBeFocused();
  await page.setViewportSize({ width: 320, height: 430 });
  await expect(root).toHaveAttribute('data-visible-count', '2');
  await expect(root).toHaveAttribute('data-pending-count', '1');
  await expect(page.getByTestId('count')).toHaveText('3');
});

test.describe('touch interaction', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  test('the source adds items and each item or the whole stack can be dismissed', async ({ page }) => {
    await visit(page, { reduced: true });
    await page.getByRole('button', { name: 'Toggle source action' }).tap();
    const root = page.locator('.mp-source-toast-stack');
    const source = root.getByRole('button', { name: 'Add source reminder' });
    await source.tap();
    await source.tap();
    await expect(page.getByTestId('count')).toHaveText('2');
    await root.getByRole('button', { name: 'Dismiss notification: source-2 message' }).tap();
    await expect(page.getByTestId('count')).toHaveText('1');
    await root.getByRole('button', { name: 'Dismiss all notifications' }).tap();
    await expect(page.getByTestId('count')).toHaveText('0');
  });
});
