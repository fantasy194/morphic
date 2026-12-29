import { expect, test, type Page } from '@playwright/test';

const route = '/checks/side-popover.html';

async function open(page: Page, query: string) {
  const response = await page.goto(route + '?' + query);
  expect(response?.ok()).toBe(true);
  const trigger = page.getByRole('button', { name: 'Open side panel' });
  await trigger.click();
  const panel = page.getByRole('dialog', { name: 'Side panel' });
  await expect(panel).toBeVisible();
  await expect(panel.locator('.mp-popover-inner')).toHaveCSS('opacity', '1');
  return { trigger, panel };
}

async function samplePixels(page: Page, points: Array<{ x: number; y: number }>) {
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
      const scale = window.devicePixelRatio;
      return points.map(({ x, y }) =>
        Array.from(context.getImageData(Math.round(x * scale), Math.round(y * scale), 1, 1).data).slice(0, 3),
      );
    },
    { png, points },
  );
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

for (const width of [320, 1280]) {
  test(`side example at ${width}px keeps compact search usable in either direction`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 720 });
    await page.goto('/#/components/MorphingPopover/side');
    const demo = page.locator('.preview .demo[data-example="PopoverSide"]');
    const trigger = demo.getByRole('button', { name: 'Open search' });
    const panel = page.getByRole('dialog', { name: 'Search', exact: true });
    for (const side of ['right', 'left'] as const) {
      if (side === 'left') {
        await demo.getByRole('radio', { name: 'Left' }).click();
        await demo.getByRole('switch', { name: 'Add an 8px gap' }).click();
      }
      await trigger.click();
      await expect(panel).toHaveAttribute('data-side', side);
      const input = panel.getByRole('searchbox', { name: 'Search text' });
      await input.fill('Example');
      await panel.getByRole('button', { name: 'Clear search' }).click();
      await expect(input).toHaveValue('');
      await expect(input).toBeFocused();
      const anchor = (await trigger.boundingBox())!;
      const body = (await panel.boundingBox())!;
      expect(anchor.width).toBeCloseTo(34, 0);
      expect(anchor.height).toBeCloseTo(34, 0);
      if (width === 1280) expect(body.width).toBeCloseTo(268, 0);
      const gap = side === 'right' ? body.x - anchor.x - anchor.width : anchor.x - body.x - body.width;
      expect(Math.abs(gap - (side === 'right' ? 0 : 8))).toBeLessThan(1.5);
      expect(body.x).toBeGreaterThanOrEqual(0);
      expect(body.x + body.width).toBeLessThanOrEqual(width);
      expect(await panel.locator('.mp-popover-inner').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(
        0,
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
      await expect(panel).toBeHidden();
    }
  });
}

for (const side of ['left', 'right'] as const) {
  for (const align of ['start', 'center', 'end'] as const) {
    test(`${side} placement aligns the 268px panel at ${align}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: 960, height: 720 });
      const { trigger, panel } = await open(page, `side=${side}&align=${align}`);
      await expect(panel).toHaveAttribute('data-side', side);
      await expect.poll(async () => (await panel.boundingBox())?.width).toBeCloseTo(268, 0);
      const anchor = (await trigger.boundingBox())!;
      const body = (await panel.boundingBox())!;
      expect(anchor.width).toBeCloseTo(34, 1);
      expect(anchor.height).toBeCloseTo(34, 1);
      const seam = side === 'right' ? body.x - (anchor.x + anchor.width) : anchor.x - (body.x + body.width);
      expect(Math.abs(seam)).toBeLessThan(1.5);
      const expectedY =
        align === 'start'
          ? anchor.y
          : align === 'end'
            ? anchor.y + anchor.height - body.height
            : anchor.y + (anchor.height - body.height) / 2;
      expect(Math.abs(body.y - expectedY)).toBeLessThan(1.5);
      expect(body.x).toBeGreaterThanOrEqual(0);
      expect(body.x + body.width).toBeLessThanOrEqual(960);

      // The boundary where the two surfaces meet is filled, with no interior
      // border. Sample rendered pixels instead of relying on SVG path syntax.
      const y = (Math.max(anchor.y, body.y) + Math.min(anchor.y + anchor.height, body.y + body.height)) / 2;
      const x = side === 'right' ? body.x : anchor.x;
      const colors = await samplePixels(page, [
        { x: x - 2, y },
        { x, y },
        { x: x + 2, y },
      ]);
      for (const color of colors) expect(color.every((channel) => channel >= 245)).toBe(true);
      await expect(panel.locator('.mp-popover-outline__line')).toHaveCSS('filter', 'none');
    });
  }
}

for (const side of ['left', 'right'] as const) {
  test(`${side} keeps a positive gap detached`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 960, height: 720 });
    const { trigger, panel } = await open(page, `side=${side}&align=center&gap=14`);
    await expect(panel).toHaveAttribute('data-side', side);
    await expect(panel).toHaveAttribute('data-detached', 'true');
    const anchor = (await trigger.boundingBox())!;
    const body = (await panel.boundingBox())!;
    const gap = side === 'right' ? body.x - (anchor.x + anchor.width) : anchor.x - (body.x + body.width);
    expect(gap).toBeCloseTo(14, 0);
    const x = side === 'right' ? anchor.x + anchor.width + gap / 2 : body.x + body.width + gap / 2;
    const y = anchor.y + anchor.height / 2;
    expect((await samplePixels(page, [{ x, y }]))[0]).toEqual([232, 232, 232]);
  });
}

for (const sample of [
  { requested: 'right', actual: 'left', left: 760 },
  { requested: 'left', actual: 'right', left: 32 },
]) {
  test(`collision flips ${sample.requested} to ${sample.actual} around the same trigger`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 960, height: 720 });
    const { trigger, panel } = await open(page, `side=${sample.requested}&left=${sample.left}&align=start`);
    await expect(panel).toHaveAttribute('data-side', sample.actual);
    const anchor = (await trigger.boundingBox())!;
    const body = (await panel.boundingBox())!;
    expect(body.width).toBeCloseTo(268, 0);
    const gap =
      sample.actual === 'right' ? body.x - (anchor.x + anchor.width) : anchor.x - (body.x + body.width);
    expect(Math.abs(gap)).toBeLessThan(1.5);
    expect(body.x).toBeGreaterThanOrEqual(0);
    expect(body.x + body.width).toBeLessThanOrEqual(960);
  });
}

test('a narrow and short viewport keeps the side panel and focused action usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 260, height: 220 });
  await page.goto(route + '?side=right&left=9&top=60&long');
  const trigger = page.getByRole('button', { name: 'Open side panel' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  const panel = page.getByRole('dialog', { name: 'Side panel' });
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('data-side', 'right');
  const anchor = (await trigger.boundingBox())!;
  const body = (await panel.boundingBox())!;
  expect(body.x).toBeGreaterThanOrEqual(0);
  expect(body.y).toBeGreaterThanOrEqual(0);
  expect(body.x + body.width).toBeLessThanOrEqual(260);
  expect(body.y + body.height).toBeLessThanOrEqual(220);
  expect(body.x - (anchor.x + anchor.width)).toBeCloseTo(0, 0);
  await panel.getByRole('button', { name: 'Panel action' }).focus();
  await expect(panel.getByRole('button', { name: 'Panel action' })).toBeFocused();
  await expect
    .poll(() => panel.locator('.mp-popover-inner').evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('a detached side panel uses available width and returns keyboard focus in a narrow viewport', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 260, height: 240 });
  await page.goto(route + '?side=right&align=start&left=9&top=60&gap=8');
  const trigger = page.getByRole('button', { name: 'Open side panel' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  const panel = page.getByRole('dialog', { name: 'Side panel' });
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('data-side', 'right');
  await expect(panel).toHaveAttribute('data-detached', 'true');
  const anchor = (await trigger.boundingBox())!;
  const body = (await panel.boundingBox())!;
  expect(body.width).toBeGreaterThan(100);
  expect(body.width).toBeLessThan(268);
  expect(body.x - anchor.x - anchor.width).toBeCloseTo(8, 0);
  expect(body.x + body.width).toBeLessThanOrEqual(260);
  await expect(panel.getByRole('button', { name: 'Close popover' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('the side panel follows its trigger through a viewport resize', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 960, height: 720 });
  const { trigger, panel } = await open(page, 'side=right&align=start');
  await trigger.evaluate((element) => {
    const anchor = element.parentElement!;
    anchor.style.left = '9px';
    anchor.style.top = '80px';
  });
  await page.setViewportSize({ width: 320, height: 360 });
  await expect
    .poll(async () => {
      const [anchor, body, surface] = await Promise.all([
        trigger.boundingBox(),
        panel.boundingBox(),
        panel.locator('.mp-popover-surface').boundingBox(),
      ]);
      if (!anchor || !body || !surface) return false;
      return (
        Math.abs(body.x - anchor.x - anchor.width) < 1.5 &&
        body.x + body.width <= 320 &&
        Math.abs(surface.x - body.x) < 1.5 &&
        Math.abs(surface.width - body.width) < 1.5
      );
    })
    .toBe(true);
});

for (const theme of ['light', 'dark'] as const) {
  test(`a moving trigger flips the same-width panel and outline in the ${theme} theme`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 960, height: 720 });
    const { trigger, panel } = await open(
      page,
      `side=right&align=center&left=32&top=280${theme === 'dark' ? '&dark' : ''}`,
    );
    const edge = panel.locator('.mp-popover-outline__line');
    const expectJoinedBounds = async (side: 'left' | 'right') => {
      await expect(panel).toHaveAttribute('data-side', side);
      await expect(panel).toHaveAttribute('data-mp-theme', theme);
      await expect
        .poll(async () => {
          const [anchor, body, outline] = await Promise.all([
            trigger.boundingBox(),
            panel.boundingBox(),
            edge.boundingBox(),
          ]);
          if (!anchor || !body || !outline) return false;
          const left = Math.min(anchor.x, body.x);
          const top = Math.min(anchor.y, body.y);
          const right = Math.max(anchor.x + anchor.width, body.x + body.width);
          const bottom = Math.max(anchor.y + anchor.height, body.y + body.height);
          const gap =
            side === 'right' ? body.x - (anchor.x + anchor.width) : anchor.x - (body.x + body.width);
          return (
            Math.abs(body.width - 268) < 1 &&
            Math.abs(gap) < 1.5 &&
            Math.abs(outline.x - left) < 1.5 &&
            Math.abs(outline.y - top) < 1.5 &&
            Math.abs(outline.x + outline.width - right) < 1.5 &&
            Math.abs(outline.y + outline.height - bottom) < 1.5
          );
        })
        .toBe(true);
      const anchor = (await trigger.boundingBox())!;
      const body = (await panel.boundingBox())!;
      const x = side === 'right' ? body.x : anchor.x;
      const y = anchor.y + anchor.height / 2;
      const samples = await samplePixels(page, [
        { x: x - 2, y },
        { x, y },
        { x: x + 2, y },
      ]);
      for (const sample of samples) {
        if (theme === 'light') expect(sample.every((channel) => channel >= 245)).toBe(true);
        else {
          expect(sample[0]).toBeLessThan(48);
          expect(sample[1]).toBeLessThan(48);
          expect(sample[2]).toBeLessThan(55);
        }
      }
    };
    await expectJoinedBounds('right');
    // Move the still-open anchor without resizing either the panel or window.
    await trigger.evaluate((element) => {
      element.parentElement!.style.left = '760px';
    });
    await expectJoinedBounds('left');
  });
}

test('a side popover without width uses its normal default width', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 960, height: 720 });
  const { panel } = await open(page, 'side=right&width=default');
  await expect(panel).toHaveAttribute('data-side', 'right');
  await expect.poll(async () => (await panel.boundingBox())?.width).toBeCloseTo(310, 0);
});

test('a centered trigger uses vertical space only while both sides are too narrow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 240, height: 320 });
  const { trigger, panel } = await open(page, 'side=right&left=103&top=40&align=center&gap=8');
  await expect(panel).toHaveAttribute('data-side', 'bottom');
  await expect.poll(async () => (await panel.boundingBox())?.width).toBeGreaterThan(200);
  const anchor = (await trigger.boundingBox())!;
  const body = (await panel.boundingBox())!;
  expect(body.y - anchor.y - anchor.height).toBeCloseTo(8, 0);
  expect(body.x).toBeGreaterThanOrEqual(0);
  expect(body.x + body.width).toBeLessThanOrEqual(240);
  await page.setViewportSize({ width: 820, height: 480 });
  await expect(panel).toHaveAttribute('data-side', 'right');
  await expect.poll(async () => (await panel.boundingBox())?.width).toBeCloseTo(268, 0);
  await expect.poll(async () => (await panel.boundingBox())!.x - anchor.x - anchor.width).toBeCloseTo(8, 0);
});

test('initially open RTL icon popovers keep physical sides and allow a readable minimum width', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 720, height: 520 });
  await page.goto(route + '?side=left&align=start&left=560&top=80&rtl&open&width=trigger&min=216');
  const trigger = page.getByRole('button', { name: 'Open side panel' });
  const panel = page.getByRole('dialog', { name: 'Side panel' });
  await expect(panel).toHaveAttribute('dir', 'rtl');
  await expect(panel).toHaveAttribute('data-side', 'left');
  const anchor = (await trigger.boundingBox())!;
  await expect.poll(async () => (await panel.boundingBox())?.width).toBeCloseTo(216, 0);
  await expect.poll(async () => (await panel.boundingBox())?.x).toBeCloseTo(anchor.x - 216, 0);
  await expect
    .poll(async () => (await panel.locator('.mp-popover-outline__fill').boundingBox())?.width)
    .toBeCloseTo(216 + anchor.width, 0);
});

for (const side of ['left', 'right'] as const) {
  test(`${side} grows horizontally from the unchanged trigger`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 960, height: 720 });
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    await page.goto(route + `?side=${side}&align=center`);
    await page.clock.pauseAt(new Date('2026-01-01T00:00:05Z'));
    const trigger = page.getByRole('button', { name: 'Open side panel' });
    const anchor = (await trigger.boundingBox())!;
    await page.mouse.click(anchor.x + anchor.width / 2, anchor.y + anchor.height / 2);
    const panel = page.getByRole('dialog', { name: 'Side panel' });
    await expect(panel).toHaveAttribute('data-side', side);
    const surface = panel.locator('.mp-popover-surface');
    const source = side === 'right' ? anchor.x + anchor.width : anchor.x;
    // Include the very first painted frame after the positioner leaves (0, 0).
    for (let elapsed = 0; elapsed < 100; elapsed += 16) {
      const edge = await surface.evaluate((node, side) => {
        if (getComputedStyle(node).visibility === 'hidden') return null;
        const rect = node.getBoundingClientRect();
        return side === 'right' ? rect.left : rect.right;
      }, side);
      if (edge !== null) expect(Math.abs(edge - source)).toBeLessThan(1.5);
      await page.clock.runFor(Math.min(16, 100 - elapsed));
    }
    await expect(surface).toBeVisible();
    const during = (await surface.boundingBox())!;
    const body = (await panel.boundingBox())!;
    expect(during.width).toBeLessThan(body.width - 2);
    expect(during.width).toBeGreaterThanOrEqual(anchor.width - 1);
    const attached = side === 'right' ? during.x : during.x + during.width;
    expect(Math.abs(attached - source)).toBeLessThan(1.5);
    await page.clock.runFor(1600);
    await expect.poll(async () => (await surface.boundingBox())?.width).toBeCloseTo(body.width, 0);
    const after = (await trigger.boundingBox())!;
    expect(after.x).toBeCloseTo(anchor.x, 1);
    expect(after.y).toBeCloseTo(anchor.y, 1);
  });
}

test.describe('175% display scaling', () => {
  test.use({ deviceScaleFactor: 1.75 });

  test('the attached outline stays continuous and keyboard focus returns', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 720, height: 480 });
    await page.goto(route + '?side=right&align=center&left=12&top=170&dark');
    const trigger = page.getByRole('button', { name: 'Open side panel' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    const panel = page.getByRole('dialog', { name: 'Side panel' });
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute('data-side', 'right');
    await expect(panel.locator('.mp-popover-outline__line')).toHaveCSS('stroke', 'rgb(163, 140, 255)');
    const anchor = (await trigger.boundingBox())!;
    const body = (await panel.boundingBox())!;
    expect(body.width).toBeCloseTo(268, 0);
    expect(body.x - (anchor.x + anchor.width)).toBeCloseTo(0, 0);
    const y = anchor.y + anchor.height / 2;
    const samples = await samplePixels(page, [
      { x: body.x - 2, y },
      { x: body.x, y },
      { x: body.x + 2, y },
    ]);
    for (const sample of samples) {
      expect(sample[0]).toBeLessThan(48);
      expect(sample[1]).toBeLessThan(48);
      expect(sample[2]).toBeLessThan(55);
    }
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  });
});

for (const side of ['top', 'bottom'] as const) {
  test(`existing ${side} popover still uses the requested width and gap`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 960, height: 720 });
    const { trigger, panel } = await open(page, `side=${side}&align=start&gap=14`);
    await expect(panel).toHaveAttribute('data-side', side);
    const anchor = (await trigger.boundingBox())!;
    const body = (await panel.boundingBox())!;
    expect(body.width).toBeCloseTo(268, 0);
    const gap = side === 'bottom' ? body.y - (anchor.y + anchor.height) : anchor.y - (body.y + body.height);
    expect(gap).toBeCloseTo(14, 0);
  });
}
