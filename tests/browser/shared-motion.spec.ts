import { expect, test, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function openDemo(page: Page, name: string) {
  await page.clock.install({ time: 0 });
  await page.goto('/#/components/' + name);
  const demo = page.locator('.preview [data-example="' + name + '"]');
  await expect(demo).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  await page.clock.runFor(900);
  return demo;
}

async function bounds(target: Locator) {
  return target.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return {
      x: box.left,
      y: box.top,
      width: box.width,
      height: box.height,
      phase: node.getAttribute('data-mp-phase'),
    };
  });
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('artwork crosses containers, carries velocity on reversal and leaves all targets in place', async ({
  page,
}) => {
  const demo = await openDemo(page, 'SharedElement');
  const stage = demo.locator(':scope > div > .mp-shared');
  const orbit = demo.getByRole('button', { name: 'Orbit' });
  const tide = demo.getByRole('button', { name: 'Tide' });
  const full = await bounds(stage);
  const small = await bounds(orbit.locator('.mp-shared'));
  const hit = await bounds(orbit);
  expect(hit.height).toBeCloseTo((await bounds(tide)).height, 1);
  expect(full.width).toBeGreaterThan(100);
  expect(small.width).toBeCloseTo(32, 1);
  await orbit.press('Enter');
  await expect(orbit).toHaveAttribute('aria-pressed', 'true');
  const start = await bounds(stage);
  expect(start.phase).toBe('expand');
  expect(start.x).toBeCloseTo(small.x, 0);
  expect(start.y).toBeCloseTo(small.y, 0);
  expect(start.width).toBeCloseTo(small.width, 0);
  await page.clock.runFor(48);
  const raised = await bounds(stage);
  expect(raised.width).toBeGreaterThan(small.width);
  expect(raised.x + raised.width / 2).toBeCloseTo(small.x + small.width / 2, 0);
  await page.clock.runFor(64);
  const middle = await bounds(stage);
  expect(middle.phase).toBe('travel');
  expect(middle.width).toBeGreaterThan(raised.width);
  expect(middle.width).toBeLessThan(full.width);
  expect(await bounds(orbit)).toEqual(hit);
  await expect(orbit).toBeFocused();
  await tide.press('Enter');
  const before = await bounds(orbit.locator('.mp-shared'));
  expect(before.width).toBeCloseTo(middle.width, 0);
  expect(before.x).toBeCloseTo(middle.x, 0);
  // On a fresh frame subscription the first timestamp establishes the clock.
  // The next frame must keep moving left briefly, even with a new target.
  await page.clock.runFor(32);
  const continuing = await bounds(orbit.locator('.mp-shared'));
  expect(continuing.x).toBeLessThan(before.x);
  await page.clock.runFor(1300);
  expect(await bounds(stage)).toEqual(full);
  expect(await bounds(orbit.locator('.mp-shared'))).toEqual(small);
  await expect(demo.locator('[data-mp-phase]')).toHaveCount(0);
  await expect(tide).toBeFocused();
});

test('all three transfer examples are linked and keep their distinct semantics at 320px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('/#/components/SharedElement');
  const preview = page.locator('.preview');
  const family = page.getByRole('navigation', { name: 'Shared motion' });
  await expect(family.getByRole('link')).toHaveCount(3);
  await preview.getByRole('button', { name: 'Peak' }).click();
  await expect(preview.getByRole('button', { name: 'Peak' })).toHaveAttribute('aria-pressed', 'true');
  await expect(preview.locator('.mp-shared[style*="--mp-flip"]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const audit = await new AxeBuilder({ page }).include('.preview').include('.transfer-links').analyze();
  expect(audit.violations.map(({ id }) => id)).toEqual([]);
  await family.getByRole('link', { name: /Segmented Control/ }).click();
  await preview.getByRole('radio', { name: 'List' }).click();
  await expect(preview.getByRole('radio', { name: 'List' })).toBeChecked();
  await family.getByRole('link', { name: /Gooey Tabs/ }).click();
  await preview.getByRole('tab', { name: 'Liked' }).click();
  await expect(preview.getByRole('tabpanel')).toHaveText('8 favorites');
  await expect(preview.locator('.mp-selection-surface')).toHaveAttribute('data-moving', 'false');
});

test('the switch moves its thumb through the same phases, keeping a fixed hit area', async ({ page }) => {
  const demo = await openDemo(page, 'Switch');
  const thumb = demo.locator('.mp-switch__thumb');
  const hit = demo.getByRole('switch');
  const original = await bounds(thumb);
  const before = await bounds(hit);
  await hit.press('Space');
  await expect(thumb).toHaveAttribute('data-mp-phase', 'expand');
  await page.clock.runFor(48);
  expect((await bounds(thumb)).width).toBeGreaterThan(original.width);
  await page.clock.runFor(64);
  expect((await bounds(thumb)).phase).toBe('travel');
  expect(await bounds(hit)).toEqual(before);
  await page.clock.runFor(1300);
  const after = await bounds(thumb);
  expect(after.phase).toBe('rest');
  expect(after.width).toBeCloseTo(original.width, 1);
  expect(Math.abs(after.x - original.x)).toBeCloseTo(20, 0);
});
