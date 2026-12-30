import { expect, test, type Locator, type Page } from '@playwright/test';

const route = '/#/components/RollingNumber';

async function pauseClock(page: Page) {
  const future = await page.evaluate(() => Date.now() + 5000);
  await page.clock.pauseAt(future);
}

async function openPaused(page: Page): Promise<Locator> {
  await page.clock.install({ time: 0 });
  await page.goto(route);
  const demo = page.locator('[data-example="RollingNumber"]');
  await expect(demo).toBeVisible();
  await pauseClock(page);
  return demo;
}

async function readWheels(demo: Locator) {
  return demo.locator('.mp-rolling-track').evaluateAll((tracks) =>
    tracks.map((element) => {
      const track = element as HTMLElement;
      const filter = getComputedStyle(track).filter;
      return {
        transform: track.style.transform,
        inlineFilter: track.style.filter,
        blur: Number(filter.match(/^blur\(([\d.]+)px\)$/)?.[1] ?? 0),
      };
    }),
  );
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('only moving digit reels soften with speed, and all filters disappear on settling', async ({
  page,
}, testInfo) => {
  const demo = await openPaused(page);
  expect((await readWheels(demo)).every((wheel) => !wheel.inlineFilter)).toBe(true);
  await demo.getByRole('button', { name: 'Add 125' }).click();
  await expect(demo.locator('.mp-rolling-sr')).toHaveText('10,365');
  await expect(demo.locator('.mp-rolling-selectable')).toHaveText('10,365');

  const samples = [];
  for (let index = 0; index < 24; index++) {
    await page.clock.runFor(16);
    samples.push(await readWheels(demo));
    if (index === 5 && testInfo.project.name === 'chromium') {
      await page.locator('.preview').screenshot({ path: testInfo.outputPath('rolling-moving-light.png') });
    }
  }
  expect(samples.every((frame) => frame[0].inlineFilter === '' && frame[1].inlineFilter === '')).toBe(true);
  const movingBlur = samples.flatMap((frame) => frame.slice(2).map((wheel) => wheel.blur));
  expect(Math.max(...movingBlur)).toBeGreaterThan(0.7);
  expect(Math.max(...movingBlur)).toBeLessThanOrEqual(1.3);
  expect(
    new Set(movingBlur.filter((value) => value > 0).map((value) => value.toFixed(1))).size,
  ).toBeGreaterThan(3);

  const unfiltered = await demo.evaluate((root) => ({
    visual: getComputedStyle(root.querySelector('.mp-rolling-visual')!).filter,
    accessible: getComputedStyle(root.querySelector('.mp-rolling-sr')!).filter,
    selectable: getComputedStyle(root.querySelector('.mp-rolling-selectable')!).filter,
    icons: Array.from(
      root.querySelectorAll('button [data-slot="icon"]'),
      (icon) => getComputedStyle(icon).filter,
    ),
    outlines: Array.from(
      root.querySelectorAll('button [data-slot="material-outline"]'),
      (line) => getComputedStyle(line).filter,
    ),
    nonReels: Array.from(root.querySelectorAll('.mp-rolling-visual *'))
      .filter((element) => !element.classList.contains('mp-rolling-track'))
      .every((element) => getComputedStyle(element).filter === 'none'),
  }));
  expect(unfiltered).toEqual({
    visual: 'none',
    accessible: 'none',
    selectable: 'none',
    icons: ['none', 'none'],
    outlines: ['none', 'none'],
    nonReels: true,
  });

  await page.clock.runFor(2000);
  expect(
    (await readWheels(demo)).every(
      (wheel) => wheel.inlineFilter === '' && wheel.transform === 'translateY(-1em)',
    ),
  ).toBe(true);
  const selected = await demo.locator('.mp-rolling-number').evaluate((root) => {
    const range = document.createRange();
    range.selectNodeContents(root);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    return selection.toString();
  });
  expect(selected).toBe('10,365');
});

test('reverse updates clear a delayed reel and end with no stale blur', async ({ page }) => {
  const demo = await openPaused(page);
  await demo.getByRole('button', { name: 'Add 125' }).click();
  await page.clock.runFor(112);
  expect((await readWheels(demo)).some((wheel) => wheel.blur > 0)).toBe(true);
  await demo.getByRole('button', { name: 'Subtract 125' }).click();
  await expect(demo.locator('.mp-rolling-sr')).toHaveText('10,240');
  // The hundreds reel has a stagger delay. It must stay sharp while held.
  await page.clock.runFor(16);
  expect((await readWheels(demo))[2].inlineFilter).toBe('');
  await page.clock.runFor(96);
  expect((await readWheels(demo)).some((wheel) => wheel.blur > 0)).toBe(true);
  await page.clock.runFor(2000);
  expect(
    (await readWheels(demo)).every(
      (wheel) => wheel.inlineFilter === '' && wheel.transform === 'translateY(-1em)',
    ),
  ).toBe(true);
  await expect(demo.locator('.mp-rolling-selectable')).toHaveText('10,240');
});

test('blur setting zero keeps moving digits sharp and small type scales the effect', async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.goto('/');
  await pauseClock(page);
  const blurSetting = page.getByRole('slider', { name: 'Fusion blur' });
  await blurSetting.press('Home');
  await expect(blurSetting).toHaveValue('0');
  const demo = page.locator('[data-example="RollingNumber"]');
  await demo.scrollIntoViewIfNeeded();
  await demo.getByRole('button', { name: 'Add 125' }).click();
  await page.clock.runFor(128);
  const zero = await readWheels(demo);
  expect(zero.some((wheel) => wheel.transform !== 'translateY(-1em)')).toBe(true);
  expect(zero.every((wheel) => wheel.inlineFilter === '')).toBe(true);

  await blurSetting.press('ArrowRight');
  await blurSetting.press('ArrowRight');
  await blurSetting.press('ArrowRight');
  await blurSetting.press('ArrowRight');
  await expect(blurSetting).toHaveValue('4');
  await page.clock.runFor(2000);
  await demo.locator('.mp-rolling-number').evaluate((element: HTMLElement) => {
    element.style.fontSize = '13px';
  });
  await demo.getByRole('button', { name: 'Subtract 125' }).click();
  await page.clock.runFor(96);
  const small = await readWheels(demo);
  expect(Math.max(...small.map((wheel) => wheel.blur))).toBeGreaterThan(0.1);
  expect(Math.max(...small.map((wheel) => wheel.blur))).toBeLessThanOrEqual(0.45);
  await page.clock.runFor(2000);
  expect((await readWheels(demo)).every((wheel) => wheel.inlineFilter === '')).toBe(true);
});

test('reduced motion removes blur immediately, including when changed mid-flight', async ({ page }) => {
  const demo = await openPaused(page);
  await demo.getByRole('button', { name: 'Add 125' }).click();
  await page.clock.runFor(96);
  expect((await readWheels(demo)).some((wheel) => wheel.blur > 0)).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // MediaQueryList change events run on the browser clock. Keep the
  // animation clock frozen so a reel cannot settle just by waiting.
  await expect(page.getByRole('switch', { name: 'Slow motion' })).toHaveCount(0);
  expect(
    (await readWheels(demo)).every(
      (wheel) => wheel.inlineFilter === '' && wheel.transform === 'translateY(-1em)',
    ),
  ).toBe(true);
  await demo.getByRole('button', { name: 'Subtract 125' }).click();
  await page.clock.runFor(32);
  expect(
    (await readWheels(demo)).every(
      (wheel) => wheel.inlineFilter === '' && wheel.transform === 'translateY(-1em)',
    ),
  ).toBe(true);
  await expect(demo.locator('.mp-rolling-sr')).toHaveText('10,240');
});

test('a negative sign and separators stay sharp while the numeric reels move', async ({ page }) => {
  const demo = await openPaused(page);
  await demo.getByRole('button', { name: 'Subtract 125' }).evaluate((element: HTMLButtonElement) => {
    for (let index = 0; index < 100; index++) element.click();
  });
  await expect(demo.locator('.mp-rolling-sr')).toHaveText('-2,260');
  await page.clock.runFor(96);
  expect((await readWheels(demo)).some((wheel) => wheel.blur > 0)).toBe(true);
  const result = await demo.locator('.mp-rolling-visual').evaluate((visual) => {
    const sign = visual.firstElementChild!;
    const separator = Array.from(visual.querySelectorAll('.mp-rolling-digits > span')).find(
      (element) => element.textContent === ',',
    )!;
    return {
      sign: sign.textContent,
      signFilter: getComputedStyle(sign).filter,
      separatorFilter: getComputedStyle(separator).filter,
      visualFilter: getComputedStyle(visual).filter,
    };
  });
  expect(result).toEqual({ sign: '-', signFilter: 'none', separatorFilter: 'none', visualFilter: 'none' });
});

test('a percentage suffix remains sharp while its digits move', async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.goto('/#/components/LiquidSlider');
  const demo = page.locator('[data-example="LiquidSlider"]');
  await expect(demo).toBeVisible();
  await pauseClock(page);
  await demo.getByRole('slider', { name: 'Intensity' }).press('ArrowLeft');
  await page.clock.runFor(96);
  await expect(demo.locator('.mp-rolling-sr')).toHaveText('99%');
  expect((await readWheels(demo)).some((wheel) => wheel.blur > 0)).toBe(true);
  const suffix = await demo.locator('.mp-rolling-visual').evaluate((element) => ({
    text: element.lastChild?.textContent,
    filter: getComputedStyle(element).filter,
  }));
  expect(suffix).toEqual({ text: '%', filter: 'none' });
});

test('changing the shared blur to zero clears a wheel that is still moving', async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.goto('/');
  await pauseClock(page);
  const demo = page.locator('[data-example="RollingNumber"]');
  await demo.getByRole('button', { name: 'Add 125' }).click();
  await page.clock.runFor(96);
  expect((await readWheels(demo)).some((wheel) => wheel.blur > 0)).toBe(true);
  const setting = page.getByRole('slider', { name: 'Fusion blur' });
  await setting.press('Home');
  await expect(setting).toHaveValue('0');
  const moving = await readWheels(demo);
  expect(moving.some((wheel) => wheel.transform !== 'translateY(-1em)')).toBe(true);
  expect(moving.every((wheel) => wheel.inlineFilter === '')).toBe(true);
});

test('dark preview keeps the resting digits and button icons sharp during motion', async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  const demo = await openPaused(page);
  await expect(page.locator('html')).toHaveAttribute('data-mp-theme', 'dark');
  await demo.getByRole('button', { name: 'Add 125' }).click();
  await page.clock.runFor(96);
  const wheels = await readWheels(demo);
  expect(wheels[0].blur).toBe(0);
  expect(wheels[1].blur).toBe(0);
  expect(wheels.some((wheel) => wheel.blur > 0)).toBe(true);
  if (testInfo.project.name === 'chromium') {
    await page.locator('.preview').screenshot({ path: testInfo.outputPath('rolling-moving-dark.png') });
  }
  expect(
    await demo
      .getByRole('button', { name: 'Add 125' })
      .locator('[data-slot="icon"]')
      .evaluate((icon) => getComputedStyle(icon).filter),
  ).toBe('none');
});

test('the shared animation loop goes idle after the digits settle', async ({ page }) => {
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    const pending = new Set<number>();
    let requested = 0;
    window.requestAnimationFrame = (callback) => {
      requested++;
      const id = request((time) => {
        pending.delete(id);
        callback(time);
      });
      pending.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      pending.delete(id);
      cancel(id);
    };
    (window as unknown as { wheelFrames: () => { pending: number; requested: number } }).wheelFrames =
      () => ({ pending: pending.size, requested });
  });
  await page.goto(route);
  const demo = page.locator('[data-example="RollingNumber"]');
  await demo.getByRole('button', { name: 'Add 125' }).click();
  const frames = () =>
    page.evaluate(() =>
      (window as unknown as { wheelFrames: () => { pending: number; requested: number } }).wheelFrames(),
    );
  await expect.poll(async () => (await frames()).pending, { timeout: 10_000 }).toBe(0);
  expect((await readWheels(demo)).every((wheel) => wheel.inlineFilter === '')).toBe(true);
  const settled = await frames();
  await page.waitForTimeout(250);
  expect(await frames()).toEqual(settled);
});
