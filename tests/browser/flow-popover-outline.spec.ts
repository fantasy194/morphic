import { expect, test, type Page } from '@playwright/test';

async function visit(page: Page, query = '') {
  const response = await page.goto(`/checks/flow-popover.html${query}`);
  expect(response?.ok()).toBe(true);
}

async function pixels(page: Page, points: Array<{ x: number; y: number }>) {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ({ png, points }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return points.map(({ x, y }) =>
        Array.from(context.getImageData(Math.round(x), Math.round(y), 1, 1).data),
      );
    },
    { png, points },
  );
}

for (const sample of [
  { trigger: 'Circle trigger', title: 'Circle panel', side: 'bottom', subpaths: 1 },
  { trigger: 'Wide trigger', title: 'Wide panel', side: 'top', subpaths: 1 },
  { trigger: 'Detached trigger', title: 'Detached panel', side: 'bottom', subpaths: 2 },
  { trigger: 'Matched trigger', title: 'Matched panel', side: 'top', subpaths: 1 },
]) {
  test(`${sample.trigger}: one perimeter follows the actual trigger and panel`, async ({ page }) => {
    await page.setViewportSize({ width: 960, height: 650 });
    await visit(page, '?shape=5');
    const trigger = page.getByRole('button', { name: sample.trigger });
    const before = await trigger.boundingBox();
    // Pointer activation does not focus buttons on every browser.
    await trigger.focus();
    await trigger.click();
    await page.mouse.move(480, 20);
    const popup = page.getByRole('dialog', { name: sample.title });
    const outline = popup.locator('.mp-popover-outline__line');
    await expect(popup).toHaveAttribute('data-side', sample.side);
    await expect(outline).toBeVisible();
    await expect(popup.locator('.mp-popover-inner')).toHaveCSS('opacity', '1');
    await expect(outline).toHaveCSS('stroke', 'rgb(112, 72, 203)');
    await expect(outline).toHaveCSS('stroke-width', '1px');
    await expect(outline).toHaveCSS('filter', 'none');
    await expect
      .poll(() =>
        popup.locator('.mp-popover-surface').evaluate((element) => (element as HTMLElement).style.height),
      )
      .toBe('100%');
    const [after, body, edge] = await Promise.all([
      trigger.boundingBox(),
      popup.boundingBox(),
      outline.boundingBox(),
    ]);
    expect(before && after && body && edge).toBeTruthy();
    expect(after!.x).toBeCloseTo(before!.x, 1);
    expect(after!.y).toBeCloseTo(before!.y, 1);
    expect(Math.abs(edge!.x - Math.min(after!.x, body!.x))).toBeLessThan(1);
    expect(Math.abs(edge!.y - Math.min(after!.y, body!.y))).toBeLessThan(1);
    expect(
      Math.abs(edge!.x + edge!.width - Math.max(after!.x + after!.width, body!.x + body!.width)),
    ).toBeLessThan(1);
    expect(
      Math.abs(edge!.y + edge!.height - Math.max(after!.y + after!.height, body!.y + body!.height)),
    ).toBeLessThan(1);
    const d = (await outline.getAttribute('d'))!;
    expect(d).not.toMatch(/NaN|Infinity/);
    expect((d.match(/M /g) ?? []).length).toBe(sample.subpaths);
    expect(body!.x).toBeGreaterThanOrEqual(0);
    expect(body!.x + body!.width).toBeLessThanOrEqual(960);
    if (sample.subpaths === 1) {
      // The trigger/body join is filled, with no internal stroke across it.
      const overlapLeft = Math.max(after!.x, body!.x);
      const overlapRight = Math.min(after!.x + after!.width, body!.x + body!.width);
      const x = (overlapLeft + overlapRight) / 2;
      const y = sample.side === 'top' ? after!.y : after!.y + after!.height;
      await page.waitForTimeout(300);
      const colors = await pixels(page, [
        { x, y: y - 2 },
        { x, y },
        { x, y: y + 2 },
      ]);
      for (const color of colors) expect(color.slice(0, 3)).toEqual([255, 255, 255]);
    }
    await popup.locator('.mp-overlay-close').focus();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  });
}

test('local dark colors and RTL stay on the stroked portal', async ({ page }) => {
  await visit(page, '?dark&shape=2');
  await page.evaluate(() => {
    document.documentElement.dir = 'rtl';
  });
  await page.getByRole('button', { name: 'Circle trigger' }).click();
  const popup = page.getByRole('dialog', { name: 'Circle panel' });
  await expect(popup).toHaveAttribute('dir', 'rtl');
  await expect(popup.locator('.mp-popover-outline__fill')).toHaveCSS('fill', 'rgb(36, 33, 44)');
  await expect(popup.locator('.mp-popover-outline__line')).toHaveCSS('stroke', 'rgb(163, 140, 255)');
});

test('a small global curvature change updates the open outline', async ({ page }) => {
  await visit(page, '?shape=3');
  await page.getByRole('button', { name: 'Circle trigger' }).click();
  const popup = page.getByRole('dialog', { name: 'Circle panel' });
  await expect
    .poll(() => popup.locator('.mp-popover-surface').evaluate((node) => (node as HTMLElement).style.height))
    .toBe('100%');
  const outline = popup.locator('.mp-popover-outline__line');
  const before = await outline.getAttribute('d');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('flow-test-shape', { detail: 3.04 })));
  await expect.poll(() => outline.getAttribute('d')).not.toBe(before);
});

test('an open outline tracks local radius changes without a size change', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, '?shape=3');
  await page.getByRole('button', { name: 'Circle trigger' }).click();
  const popup = page.getByRole('dialog', { name: 'Circle panel' });
  const outline = popup.locator('.mp-popover-outline__line');
  const surface = popup.locator('.mp-popover-surface');
  await expect(outline).toBeVisible();
  await expect(surface).toHaveCSS('--mp-radius', '14px');
  const original = await outline.getAttribute('d');
  const size = await popup.boundingBox();
  const setRadius = (value: string) =>
    page.locator('main').evaluate((node, radius) => node.style.setProperty('--mp-radius', radius), value);
  await setRadius('28px');
  await expect(surface).toHaveCSS('--mp-radius', '28px');
  await expect.poll(() => outline.getAttribute('d')).not.toBe(original);
  const larger = await outline.getAttribute('d');
  await setRadius('6px');
  await expect(surface).toHaveCSS('--mp-radius', '6px');
  await expect.poll(() => outline.getAttribute('d')).not.toBe(larger);
  await setRadius('');
  await expect(surface).toHaveCSS('--mp-radius', '14px');
  await expect.poll(() => outline.getAttribute('d')).toBe(original);
  expect(await popup.boundingBox()).toEqual(size);
});

test('the contour follows a panel resized by a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 460 });
  await visit(page);
  const trigger = page.getByRole('button', { name: 'Circle trigger' });
  await trigger.click();
  const popup = page.getByRole('dialog', { name: 'Circle panel' });
  await expect(popup.locator('.mp-popover-outline__line')).toBeVisible();
  await page.setViewportSize({ width: 180, height: 460 });
  await expect
    .poll(async () => {
      const [anchor, body, edge] = await Promise.all([
        trigger.boundingBox(),
        popup.boundingBox(),
        popup.locator('.mp-popover-outline__line').boundingBox(),
      ]);
      if (!anchor || !body || !edge) return false;
      return (
        body.x >= 0 &&
        body.x + body.width <= 180 &&
        Math.abs(edge.x - Math.min(anchor.x, body.x)) < 1 &&
        Math.abs(edge.x + edge.width - Math.max(anchor.x + anchor.width, body.x + body.width)) < 1
      );
    })
    .toBe(true);
});

test('motion changes the single outline without moving the trigger', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await visit(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  const trigger = page.getByRole('button', { name: 'Circle trigger' });
  const initial = await trigger.boundingBox();
  await page.mouse.click(initial!.x + initial!.width / 2, initial!.y + initial!.height / 2);
  await page.clock.runFor(80);
  const path = page.locator('.mp-popover-outline__line');
  const mid = await path.getAttribute('d');
  await page.clock.runFor(1400);
  const settled = await path.getAttribute('d');
  expect(mid).not.toBe(settled);
  expect((mid!.match(/M /g) ?? []).length).toBe(1);
  expect((settled!.match(/M /g) ?? []).length).toBe(1);
  const final = await trigger.boundingBox();
  expect(final!.x).toBeCloseTo(initial!.x, 1);
  expect(final!.y).toBeCloseTo(initial!.y, 1);
});

test('menu and dialog retain a solid border and forced colors keep a visible panel', async ({ page }) => {
  await visit(page);
  await page.getByRole('button', { name: 'Regular menu' }).click();
  const menu = page.getByRole('menu', { name: 'Regular menu' });
  await expect(menu).toHaveCSS('border-top-color', 'rgb(112, 72, 203)');
  await expect(menu).toHaveCSS('box-shadow', 'none');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Open dialog' }).click();
  const dialog = page.getByRole('dialog', { name: 'Dialog panel' });
  await expect(dialog).toHaveCSS('border-top-color', 'rgb(112, 72, 203)');
  await expect(dialog).toHaveCSS('box-shadow', 'none');
  await page.keyboard.press('Escape');
  await page.emulateMedia({ forcedColors: 'active' });
  await page.getByRole('button', { name: 'Circle trigger' }).click();
  const popup = page.getByRole('dialog', { name: 'Circle panel' });
  await expect(popup.locator('.mp-popover-outline')).toBeVisible();
  await expect(popup.locator('.mp-popover-outline__line')).toHaveCSS('stroke-width', '1px');
  await expect(popup.locator('.mp-popover-outline__line')).toHaveCSS('stroke', 'rgb(0, 0, 0)');
  await expect(popup.locator('.mp-popover-surface')).toHaveCSS('border-top-width', '0px');
});
