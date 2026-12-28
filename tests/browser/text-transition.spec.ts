import { expect, test, type Page } from '@playwright/test';

async function visit(page: Page, hydrate = false) {
  const response = await page.goto(`/checks/text-transition.html${hydrate ? '?hydrate' : ''}`);
  expect(response?.ok()).toBe(true);
  await expect(page.getByTestId('text')).toBeVisible();
  await expect(page.locator('#root')).toHaveAttribute('data-ready', 'true');
}

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test('Chinese status labels never break onto a clipped second line as the surface rebounds', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await visit(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  const badge = page.getByTestId('zh-status');
  for (const name of ['Long value', 'Short value']) {
    await page.getByRole('button', { name }).dispatchEvent('click');
    for (const step of [32, 32, 32, 48, 48, 96, 160]) {
      await page.clock.runFor(step);
      const wrapped = await badge
        .locator('.mp-text-transition__layer')
        .evaluateAll((labels) =>
          labels
            .filter((node) => node.clientHeight > parseFloat(getComputedStyle(node).lineHeight) + 1)
            .map((node) => node.textContent),
        );
      expect(wrapped).toEqual([]);
    }
    await page.clock.runFor(1000);
    await expect(badge).toHaveText(name === 'Long value' ? '等待检查' : '已就绪');
    await expect(badge.locator('.mp-text-transition')).not.toHaveAttribute('data-mp-resizing');
  }
});

test('text, intrinsic bounds and multiline height move together and settle without idle writes', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await visit(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  const text = page.getByTestId('text');
  const multiline = page.getByTestId('multiline');
  const start = await text.boundingBox();
  const multilineStart = await multiline.boundingBox();
  await page.getByRole('button', { name: 'Long value' }).dispatchEvent('click');
  await page.clock.runFor(100);
  const mid = await text.boundingBox();
  const layer = text.locator('[data-current]');
  const visual = await layer.evaluate((element) => ({
    filter: getComputedStyle(element).filter,
    transform: getComputedStyle(element).transform,
  }));
  await page.clock.runFor(1400);
  const end = await text.boundingBox();
  const multilineEnd = await multiline.boundingBox();
  expect(start && end && end.width > start.width + 40).toBeTruthy();
  expect(multilineStart && multilineEnd && multilineEnd.height > multilineStart.height + 5).toBeTruthy();
  expect(mid && mid.width > start!.width + 3 && mid.width < end!.width - 3).toBeTruthy();
  expect(visual.filter !== 'none' && visual.transform !== 'none').toBeTruthy();
  await expect(text.locator('[data-current]')).toHaveText('Ready for review');
  await expect(text.locator('[aria-hidden="true"]')).toHaveCount(0);
  await expect(text).not.toHaveAttribute('data-mp-resizing');
  await text.evaluate((node) => {
    document.body.dataset.idleChanges = '0';
    const observer = new MutationObserver((records) => {
      document.body.dataset.idleChanges = String(Number(document.body.dataset.idleChanges) + records.length);
    });
    observer.observe(node, { attributes: true, characterData: true, childList: true, subtree: true });
  });
  await page.clock.runFor(350);
  await expect(page.locator('body')).toHaveAttribute('data-idle-changes', '0');
});

test('an interrupted reversal reuses the visible text layer and exposes only the latest value', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await visit(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  const text = page.getByTestId('text');
  await text.locator('[data-current]').evaluate((node) => {
    (node as HTMLElement).dataset.sentinel = 'original';
  });
  await page.getByRole('button', { name: 'Long value' }).dispatchEvent('click');
  await expect(text.locator('[aria-hidden="true"]')).toHaveAttribute('data-sentinel', 'original');
  await expect(text.locator('[aria-hidden="true"]')).toHaveCSS('user-select', 'none');
  await expect(page.getByTestId('sized-button')).toHaveAccessibleName('Ready for review');
  await page.clock.runFor(80);
  await page.getByRole('button', { name: 'Short value' }).dispatchEvent('click');
  await expect(text.locator('[data-current]')).toHaveAttribute('data-sentinel', 'original');
  await expect(page.getByTestId('sized-button')).toHaveAccessibleName('Ready');
  await page.clock.runFor(112);
  const offset = await text
    .locator('[aria-hidden="true"]')
    .evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).m42);
  expect(offset).toBeGreaterThan(0);
  await page.clock.runFor(1400);
  await expect(text.locator('[aria-hidden="true"]')).toHaveCount(0);
  await expect(text.locator('[data-current]')).toHaveText('Ready');
  const selected = await text.locator('[data-current]').evaluate((node) => {
    const selection = getSelection()!;
    const range = document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
    return selection.toString();
  });
  expect(selected).toBe('Ready');
});

test('empty text still resizes and frequent interruptions leave no stale layers', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await visit(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  const text = page.getByTestId('text');
  const width = () => text.evaluate((element) => element.getBoundingClientRect().width);
  const initial = await width();
  await page.getByRole('button', { name: 'Empty value' }).dispatchEvent('click');
  await page.clock.runFor(100);
  const shrinking = await width();
  expect(shrinking).toBeGreaterThan(0);
  expect(shrinking).toBeLessThan(initial - 2);
  await page.clock.runFor(1400);
  expect(await width()).toBe(0);
  await page.getByRole('button', { name: 'Long value' }).dispatchEvent('click');
  await page.clock.runFor(100);
  const growing = await width();
  expect(growing).toBeGreaterThan(0);
  await page.clock.runFor(1400);
  expect(await width()).toBeGreaterThan(growing + 2);
  for (let index = 0; index < 12; index += 1) {
    await page.getByRole('button', { name: 'Next distinct value' }).dispatchEvent('click');
    await page.clock.runFor(16);
    expect(await text.locator('.mp-text-transition__layer').count()).toBeLessThanOrEqual(4);
  }
  await expect(text.locator('[data-current]')).toHaveText('State 11');
  await page.clock.runFor(1400);
  await expect(text.locator('.mp-text-transition__layer')).toHaveCount(1);
});

test('Button owns its dimensions and the Badge preserves capped count semantics', async ({ page }) => {
  await visit(page);
  const button = page.getByTestId('sized-button');
  const child = button.locator('.mp-text-transition');
  const automatic = page.getByTestId('automatic-button');
  const start = await button.boundingBox();
  await expect(child).toHaveAttribute('data-mp-size-owner', 'button');
  await expect(automatic.locator('.mp-text-transition')).toHaveCount(1);
  await expect(automatic.locator('.mp-text-transition')).toHaveAttribute('data-mp-size-owner', 'button');
  await page.getByRole('button', { name: 'Long value' }).click();
  await expect(button).toHaveAccessibleName('Ready for review');
  await expect(automatic).toHaveAccessibleName('Ready for review');
  await expect(button).toHaveAttribute('data-mp-resizing', '');
  await expect(child).not.toHaveAttribute('data-mp-resizing');
  await expect.poll(async () => (await button.boundingBox())!.width).toBeGreaterThan(start!.width + 30);
  await expect(button).not.toHaveAttribute('data-mp-resizing');
  const badge = page.getByTestId('badge-action');
  await expect(badge).toHaveAccessibleName('Ready for review 98');
  await page.getByRole('button', { name: 'Add count' }).click();
  await page.getByRole('button', { name: 'Add count' }).click();
  await expect(badge).toHaveAccessibleName('Ready for review 100');
  await expect(badge.locator('.mp-rolling-sr')).toHaveText('99+');
  await expect(badge.locator('.mp-badge__sr')).toHaveText('100');
  await expect(page.getByTestId('dot').locator('.mp-badge__dot')).toHaveCount(1);
});

test('SSR hydration, reduced motion, themes and narrow layout retain the latest value', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, true);
  await expect(page.locator('#root')).not.toHaveAttribute('data-hydration-error');
  await page.getByRole('button', { name: 'Long value' }).click();
  const text = page.getByTestId('text');
  await expect(text.locator('.mp-text-transition__layer')).toHaveCount(1);
  await expect(text.locator('[data-current]')).toHaveCSS('filter', 'none');
  await expect(text).not.toHaveAttribute('data-mp-resizing');
  await expect(page.getByTestId('reduced').locator('.mp-text-transition__layer')).toHaveCount(1);
  await expect(page.getByTestId('badge-action')).toHaveAccessibleName('Ready for review 98');
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(page.locator('main')).toHaveAttribute('data-mp-theme', 'light');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('button', { name: 'Empty value' }).click();
  await expect(text.locator('[data-current]')).toHaveText('');
  await expect(page.getByTestId('sized-button')).toHaveAccessibleName('');
});
