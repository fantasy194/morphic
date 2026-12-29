import { expect, test, type Page } from '@playwright/test';

const fixture = (page: Page, variant: string) => page.goto('/checks/calendar.html?case=' + variant);
const trigger = (page: Page) => page.locator('.mp-cal-trigger');

async function clock(page: Page) {
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 5000);
}

async function advance(page: Page, ms: number) {
  await page.clock.runFor(ms);
}

async function expectNoZoomOverlap(page: Page) {
  for (let i = 0; i < 24; i++) {
    await advance(page, 35);
    const sample = await page.locator('.mp-cal-stage').evaluate((stage) => {
      const grid = stage.querySelector<HTMLElement>('.mp-cal-grid, .mp-cal-year')!;
      const zoom = stage.querySelector<SVGElement>('.mp-cal-zoom');
      const style = zoom && getComputedStyle(zoom);
      return {
        text: Number(getComputedStyle(grid).opacity),
        dots: style?.display === 'none' ? 0 : Number(style?.opacity ?? 0),
      };
    });
    expect(sample.text * sample.dots).toBeLessThan(0.001);
  }
}

for (const variant of ['single', 'range', 'multiple', 'manual', 'menu', 'hours', 'second']) {
  test(`${variant}: the popover unfolds from the same field and can reverse`, async ({ page }, testInfo) => {
    await clock(page);
    await fixture(page, variant);
    await trigger(page).click();
    await advance(page, 160);
    const popup = page.locator('.mp-cal-popup');
    await expect(popup).toBeVisible();
    const progress = Number(await popup.evaluate((el) => el.style.getPropertyValue('--mp-cal-unfold')));
    expect(progress).toBeGreaterThan(0);
    expect(progress).toBeLessThan(1);
    if (variant === 'single') await page.screenshot({ path: testInfo.outputPath('calendar-unfold.png') });
    await trigger(page).evaluate((el) => (el as HTMLElement).click());
    // The spring preserves forward velocity at the instant it is reversed.
    await advance(page, 250);
    const closing = Number(await popup.evaluate((el) => el.style.getPropertyValue('--mp-cal-unfold')));
    expect(closing).toBeLessThan(progress);
    await trigger(page).evaluate((el) => (el as HTMLElement).click());
    await advance(page, 1600);
    await expect(trigger(page)).toHaveAttribute('aria-expanded', 'true');
    expect(Number(await popup.evaluate((el) => el.style.getPropertyValue('--mp-cal-unfold')))).toBe(1);
    if (['single', 'manual', 'menu', 'hours'].includes(variant)) {
      await page.screenshot({ path: testInfo.outputPath(`calendar-${variant}.png`) });
    }
    await expect(page.locator('.mp-cal-drops')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await advance(page, 1600);
    await expect(trigger(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(popup).toBeHidden();
    expect(await page.pageErrors()).toEqual([]);
  });
}

test('changing from shortcuts to a custom range mid-unfold keeps Apply under the pointer', async ({
  page,
}) => {
  await clock(page);
  await fixture(page, 'menu');
  await trigger(page).press('Enter');
  await advance(page, 900);
  await page.getByRole('button', { name: 'Last 15 min' }).press('Enter');
  await advance(page, 900);
  await trigger(page).press('Enter');
  const popup = page.locator('.mp-cal-popup');
  const progress = () => popup.evaluate((el) => Number(el.style.getPropertyValue('--mp-cal-unfold')));
  for (let i = 0; i < 60 && (await progress()) < 0.98; i++) await advance(page, 16);
  expect(await progress()).toBeGreaterThanOrEqual(0.98);
  expect(await progress()).toBeLessThan(1);
  await page.getByRole('button', { name: 'Custom range' }).press('Enter');
  await page.getByRole('spinbutton').last().press('ArrowDown');
  const apply = page.getByRole('button', { name: 'Apply', exact: true });
  const box = (await apply.boundingBox())!;
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  for (let i = 0; i < 12; i++) {
    await advance(page, 16);
    expect(await apply.evaluate((el, { x, y }) => el.contains(document.elementFromPoint(x, y)), point)).toBe(
      true,
    );
  }
  expect(await progress()).toBe(1);
  await page.mouse.up();
  await advance(page, 900);
  await expect(popup).toBeHidden();
  await expect(page.getByTestId('calls')).toHaveText(/"end":"2024-02-29T11:45:06"\}\]$/);
  expect(await page.pageErrors()).toEqual([]);
});

test('the final panel determines collision side before the capsule opens', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await clock(page);
  await fixture(page, 'multiple&empty&locale=zh-CN');
  await page.addStyleTag({ content: '.mp-calendar { position: fixed; top: 535px; left: 165px; }' });
  await trigger(page).click();
  await advance(page, 100);
  const popup = page.locator('.mp-cal-popup');
  const initialSide = await popup.getAttribute('data-side');
  const initial = (await page.locator('[data-date="2024-02-05"]').boundingBox())!;
  for (let i = 0; i < 12; i++) {
    await advance(page, 60);
    expect(await popup.getAttribute('data-side')).toBe(initialSide);
    const current = (await page.locator('[data-date="2024-02-05"]').boundingBox())!;
    expect(Math.hypot(initial.x - current.x, initial.y - current.y)).toBeLessThan(1);
  }
});

test('an externally closed controlled popover stays mounted until a slow spring folds', async ({ page }) => {
  await clock(page);
  await fixture(page, 'controlled&slow');
  await trigger(page).click();
  await advance(page, 10000);
  const popup = page.locator('.mp-cal-popup');
  expect(Number(await popup.evaluate((el) => el.style.getPropertyValue('--mp-cal-unfold')))).toBe(1);
  await page.getByRole('button', { name: 'Toggle disabled' }).click();
  await advance(page, 2000);
  await expect(trigger(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(popup).toBeVisible();
  expect(Number(await popup.evaluate((el) => el.style.getPropertyValue('--mp-cal-unfold')))).toBeGreaterThan(
    0,
  );
  await advance(page, 10000);
  await expect(popup).toBeHidden();
});

test('month navigation has no ghost dots; the year zoom reverses without overlapping its destination', async ({
  page,
}) => {
  await clock(page);
  await fixture(page, 'single&expand');
  await trigger(page).click();
  await advance(page, 1600);
  await page.getByRole('button', { name: 'Next month' }).click();
  await advance(page, 50);
  await expect(page.locator('.mp-cal-zoom')).toHaveCount(0);
  await expect(page.locator('[data-date="2024-03-01"]')).toBeVisible();
  const march = page.locator('[data-date="2024-03-01"]');
  const hitArea = (await march.boundingBox())!;
  expect(
    Number.parseFloat(
      await page.locator('.mp-cal-stage').evaluate((el) => el.style.getPropertyValue('--mp-cal-slide')),
    ),
  ).toBeGreaterThan(0);
  await advance(page, 200);
  expect(await march.boundingBox()).toEqual(hitArea);
  for (const name of ['Previous month', 'Next month', 'Previous month', 'Next month']) {
    await page.getByRole('button', { name }).evaluate((el) => (el as HTMLElement).click());
    await advance(page, 25);
    await expect(page.locator('.mp-cal-zoom')).toHaveCount(0);
  }
  await page.locator('.mp-cal-title').click();
  await expectNoZoomOverlap(page);
  await advance(page, 1000);
  await page.locator('[data-month="2024-01"]').click();
  await expectNoZoomOverlap(page);
  await advance(page, 1000);
  await page.locator('.mp-cal-title').click();
  await advance(page, 100);
  await expect(page.locator('.mp-cal-zoom')).toHaveCount(1);
  await page.evaluate(() => {
    (window as Window & { zoom?: Element | null }).zoom = document.querySelector('.mp-cal-zoom');
  });
  await page.locator('.mp-cal-title').evaluate((el) => (el as HTMLElement).click());
  expect(
    await page.evaluate(
      () => (window as Window & { zoom?: Element | null }).zoom === document.querySelector('.mp-cal-zoom'),
    ),
  ).toBe(true);
  await expectNoZoomOverlap(page);
  await advance(page, 1000);
  await expect(page.locator('.mp-cal-zoom')).toHaveCount(0);
  await expect(page.locator('[data-date]')).toHaveCount(31);
});

for (const locale of ['en-US', 'zh-CN']) {
  for (const theme of ['light', 'dark']) {
    test(`${locale} ${theme}: narrow layout, keyboard and global corner settings`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await fixture(page, `hours&locale=${locale}${theme === 'dark' ? '&dark' : ''}`);
      await trigger(page).focus();
      await page.keyboard.press('Enter');
      const popup = page.locator('.mp-cal-popup');
      await expect(popup).toBeVisible();
      await expect(page.getByRole('spinbutton').first()).toBeFocused();
      await page.keyboard.press('ArrowUp');
      const box = (await popup.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      const shape = await popup.evaluate((node) => ({
        exponent: getComputedStyle(node).getPropertyValue('--mp-corner-k').trim(),
        corner: getComputedStyle(node).getPropertyValue('corner-shape'),
      }));
      expect(Number(shape.exponent)).toBe(2);
      if (await page.evaluate(() => CSS.supports('corner-shape', 'superellipse(2)'))) {
        expect(shape.corner).toContain('superellipse(2)');
        expect(
          await trigger(page).evaluate((node) => getComputedStyle(node).getPropertyValue('corner-shape')),
        ).toContain('superellipse(2)');
      }
      await page.keyboard.press('Escape');
      await expect(trigger(page)).toBeFocused();
      expect(await page.pageErrors()).toEqual([]);
    });
  }
}

test('reduced motion shows the destination immediately with no travelling material', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fixture(page, 'single');
  await trigger(page).click();
  await expect(page.locator('.mp-cal-drops, .mp-cal-zoom')).toHaveCount(0);
  await page.locator('.mp-cal-title').click();
  await expect(page.locator('[data-month]')).toHaveCount(12);
  await expect(page.locator('.mp-cal-drops, .mp-cal-zoom')).toHaveCount(0);
});

for (const presentation of ['expand', 'popover']) {
  test(
    'a date stays under the pointer when reopening during a close (' + presentation + ')',
    async ({ page }) => {
      await clock(page);
      await fixture(page, presentation === 'expand' ? 'multiple&expand&cancelReset' : 'multiple&cancelReset');
      const action = trigger(page);
      const panel = page.locator('.mp-cal-expansion, .mp-cal-window');
      const reveal = () =>
        panel.evaluate((node) => Number((node as HTMLElement).style.getPropertyValue('--mp-cal-reveal')));
      await action.press('Enter');
      await advance(page, 1700);
      await page.evaluate(() => document.fonts.ready);
      await page.keyboard.press('Escape');
      // Reverse while the editor is still visible and moving toward the trigger.
      for (let i = 0; i < 20 && (await reveal()) > 0.9; i++) await advance(page, 16);
      const start = await reveal();
      expect(start).toBeGreaterThan(0.55);
      expect(start).toBeLessThan(1);
      await action.press('Enter');
      expect(await reveal()).toBeCloseTo(start, 4);
      // The portalled version clears its exit attribute on the next frame.
      await advance(page, 16);
      const day = page.locator('[data-date="2024-02-29"]');
      const box = (await day.boundingBox())!;
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const hit = () =>
        day.evaluate((node, { x, y }) => node.contains(document.elementFromPoint(x, y)), point);
      expect(await hit()).toBe(true);
      await page.mouse.move(point.x, point.y);
      await page.mouse.down();
      const frames = [];
      for (let i = 0; i < 8; i++) {
        await advance(page, 16);
        expect(await hit()).toBe(true);
        frames.push(await reveal());
      }
      await page.mouse.up();
      expect(Math.min(...frames)).toBeGreaterThanOrEqual(start);
      expect(await reveal()).toBeGreaterThan(start);
      await expect(page.locator('.mp-cal-grid [aria-selected="true"]')).toHaveCount(2);
      await page.getByRole('button', { name: 'Apply', exact: true }).press('Enter');
      await advance(page, 1200);
      await expect(page.getByTestId('calls')).toHaveText('[["2024-02-28","2024-02-29"]]');
      expect(await page.pageErrors()).toEqual([]);
    },
  );
}
