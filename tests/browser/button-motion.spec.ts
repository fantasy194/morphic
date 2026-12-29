import { expect, test, type Locator, type Page } from '@playwright/test';

type Frame = { t: number; width: number; height: number; text: string; opacity: number; resizing: boolean };

async function recordChange(page: Page, selector: string, duration = 700): Promise<Frame[]> {
  return page.evaluate(
    async ({ selector, duration }) => {
      const element = document.querySelector<HTMLButtonElement>(selector)!;
      const frames: Frame[] = [];
      const started = performance.now();
      element.click();
      await new Promise<void>((resolve) => {
        const frame = (time: number) => {
          const rect = element.getBoundingClientRect();
          const content = element.querySelector<HTMLElement>('.mp-button__content')!;
          frames.push({
            t: time - started,
            width: rect.width,
            height: rect.height,
            text: content.textContent || '',
            opacity: Number(getComputedStyle(content).opacity),
            resizing: element.hasAttribute('data-mp-resizing'),
          });
          // A delayed frame advances the bounded spring by less than wall time.
          // Keep the full sample and inspect settlement, including on a busy worker.
          const elapsed = time - started;
          if (elapsed < duration || (frames.at(-1)!.resizing && elapsed < 2500)) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
      return frames;
    },
    { selector, duration },
  );
}

async function matrices(button: Locator) {
  return button.evaluate((element) => {
    const surface = element.querySelector<HTMLElement>('.mp-button__surface')!;
    const content = element.querySelector<HTMLElement>('.mp-button__content')!;
    const a = new DOMMatrix(getComputedStyle(surface).transform);
    const b = new DOMMatrix(getComputedStyle(content).transform);
    const surfaceBox = surface.getBoundingClientRect();
    const contentBox = content.getBoundingClientRect();
    return {
      surfaceX: a.m41,
      surfaceY: a.m42,
      contentX: b.m41,
      contentY: b.m42,
      centerDifferenceX: surfaceBox.x + surfaceBox.width / 2 - contentBox.x - contentBox.width / 2,
      centerDifferenceY: surfaceBox.y + surfaceBox.height / 2 - contentBox.y - contentBox.height / 2,
    };
  });
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const response = await page.goto('/checks/button-motion.html');
  expect(response?.ok()).toBe(true);
  await expect(page.getByTestId('bookmark')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('the painted button fills a custom target without moving the label off center', async ({ page }) => {
  const button = page.getByTestId('bookmark');
  await button.evaluate((element) => {
    element.style.height = '72px';
    element.style.width = '220px';
  });
  const surface = button.locator('[data-slot="button-surface"]');
  await expect(surface).toHaveCSS('height', '72px');
  await expect(surface).toHaveCSS('width', '220px');
  const { centerDifferenceX, centerDifferenceY } = await matrices(button);
  expect(Math.abs(centerDifferenceX)).toBeLessThan(1);
  expect(Math.abs(centerDifferenceY)).toBeLessThan(1);
});

test('changing the label grows and contracts continuously without distorting the text', async ({ page }) => {
  const button = page.getByTestId('bookmark');
  const initial = (await button.boundingBox())!;
  const growth = await recordChange(page, '[data-testid=bookmark]');
  const expanded = growth.at(-1)!;
  expect(Math.abs(growth[0].width - initial.width)).toBeLessThan(4);
  expect(expanded.width).toBeGreaterThan(initial.width + 25);
  expect(growth.some((frame) => frame.width > initial.width + 5 && frame.width < expanded.width - 5)).toBe(
    true,
  );
  expect(Math.max(...growth.map((frame) => frame.width))).toBeGreaterThan(expanded.width + 0.1);
  expect(growth.every((frame) => Math.abs(frame.height - initial.height) < 1)).toBe(true);
  expect(expanded.resizing).toBe(false);
  await expect(button).toHaveAccessibleName('Remove bookmark');
  await expect(button).toHaveAttribute('aria-pressed', 'true');

  const contraction = await recordChange(page, '[data-testid=bookmark]');
  expect(contraction[0].width).toBeCloseTo(expanded.width, 0);
  expect(
    contraction.some((frame) => frame.width < expanded.width - 5 && frame.width > initial.width + 5),
  ).toBe(true);
  expect(contraction.at(-1)!.width).toBeCloseTo(initial.width, 0);
  expect(contraction.at(-1)!.resizing).toBe(false);
  await expect(button).toHaveAccessibleName('Bookmark');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
});

test('a second choice retargets the running spring without a jump', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const button = document.querySelector<HTMLButtonElement>('[data-testid=bookmark]')!;
    const width = () => button.getBoundingClientRect().width;
    const initial = width();
    button.click();
    const started = performance.now();
    while (width() < initial + 4 && performance.now() - started < 600) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    const before = width();
    button.click();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const after = width();
    return { initial, before, after };
  });
  expect(result.before).toBeGreaterThan(result.initial + 2);
  expect(Math.abs(result.after - result.before)).toBeLessThan(15);
  const button = page.getByTestId('bookmark');
  await expect(button).not.toHaveAttribute('data-mp-resizing', '', { timeout: 3000 });
  expect((await button.boundingBox())!.width).toBeCloseTo(result.initial, 0);
  await expect(button).toHaveAttribute('aria-pressed', 'false');
});

test('the same size transition follows a Chinese label', async ({ page }) => {
  const button = page.getByTestId('bookmark-zh');
  const before = (await button.boundingBox())!;
  const frames = await recordChange(page, '[data-testid=bookmark-zh]');
  const after = frames.at(-1)!;
  expect(after.width).toBeGreaterThan(before.width + 8);
  expect(frames.some((frame) => frame.width > before.width + 2 && frame.width < after.width - 2)).toBe(true);
  await expect(button).toHaveAccessibleName('移除收藏');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
});

test('an inline intrinsic size animates and returns to the supplied CSS values', async ({ page }) => {
  const button = page.getByTestId('intrinsic-style');
  const initial = (await button.boundingBox())!.width;
  const frames = await recordChange(page, '[data-testid=intrinsic-style]');
  expect(frames.at(-1)!.width).toBeGreaterThan(initial + 25);
  expect(frames.some((frame) => frame.width > initial + 4 && frame.width < frames.at(-1)!.width - 4)).toBe(
    true,
  );
  await expect(button).not.toHaveAttribute('data-mp-resizing', '');
  expect(await button.evaluate((element) => element.style.width)).toBe('fit-content');
  expect(await button.evaluate((element) => element.style.height)).toBe('auto');
  const back = await recordChange(page, '[data-testid=intrinsic-style]');
  expect(back.at(-1)!.width).toBeCloseTo(initial, 0);
  expect(await button.evaluate((element) => element.style.width)).toBe('fit-content');
});

test('a caller can fix the width during a running content transition', async ({ page }) => {
  const button = page.getByTestId('changing-style');
  await button.click();
  await expect(button).toHaveAttribute('data-mp-resizing', '');
  await page.getByRole('button', { name: 'Lock width' }).click();
  await expect(button).not.toHaveAttribute('data-mp-resizing', '', { timeout: 3000 });
  expect(await button.evaluate((element) => element.style.width)).toBe('180px');
  expect((await button.boundingBox())!.width).toBeCloseTo(180, 0);
});

test('magnetic content follows its surface while the native target remains fixed', async ({ page }) => {
  for (const id of ['magnetic', 'legacy-magnetic', 'magnetic-icon', 'direct-magnetic-icon']) {
    const button = page.getByTestId(id);
    await button.scrollIntoViewIfNeeded();
    const hit = (await button.boundingBox())!;
    await page.mouse.move(hit.x - 18, hit.y + hit.height / 2);
    await expect.poll(async () => (await matrices(button)).contentX).toBeLessThan(-0.5);
    const current = await matrices(button);
    expect(current.contentX).toBeCloseTo(current.surfaceX, 3);
    expect(current.contentY).toBeCloseTo(current.surfaceY, 3);
    expect(current.centerDifferenceX).toBeCloseTo(0, 1);
    expect(current.centerDifferenceY).toBeCloseTo(0, 1);
    const moved = (await button.boundingBox())!;
    expect(moved.x).toBeCloseTo(hit.x, 3);
    expect(moved.y).toBeCloseTo(hit.y, 3);
  }
  const button = page.getByTestId('magnetic');
  const directIcon = page.getByTestId('direct-icon');
  await expect(directIcon).toHaveAccessibleName('Direct icon');
  await expect(directIcon).toHaveAttribute('data-mp-round', '');
  // Firefox computes DOMRect edges at subpixel precision even for a 44px square.
  await expect(directIcon).toHaveCSS('width', '44px');
  expect((await directIcon.boundingBox())!.width).toBeCloseTo(44, 3);
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('count')).toHaveText('1');
});

test('fixed widths, narrow multiline labels, nested changes and disabled controls retain their behavior', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 850 });
  const inline = page.getByTestId('fixed-inline');
  const fixed = page.getByTestId('fixed-class');
  const bounded = page.getByTestId('bounded');
  await inline.click();
  await expect(bounded).toContainText('A longer button label');
  expect((await inline.boundingBox())!.width).toBeCloseTo(200, 1);
  expect((await fixed.boundingBox())!.width).toBeCloseTo(160, 1);
  await expect(inline).not.toHaveAttribute('data-mp-resizing', '');
  await expect(fixed).not.toHaveAttribute('data-mp-resizing', '');
  await expect(bounded).not.toHaveAttribute('data-mp-resizing', '', { timeout: 3000 });
  expect((await bounded.boundingBox())!.width).toBeLessThanOrEqual(180);
  expect((await bounded.boundingBox())!.height).toBeGreaterThan(44);
  await expect(bounded.locator('[data-slot="button-surface"]')).toHaveCSS(
    'height',
    await bounded.evaluate((element) => getComputedStyle(element).height),
  );
  expect(
    await bounded.locator('.mp-button__content').evaluate((el) => el.scrollHeight - el.clientHeight),
  ).toBeLessThan(2);

  const nested = page.getByTestId('nested-label');
  const oldWidth = (await nested.boundingBox())!.width;
  await page.evaluate(() => window.dispatchEvent(new Event('change-inner-label')));
  await expect(nested).toContainText('Independently updated label');
  await expect(nested).toHaveAttribute('data-mp-resizing', '');
  await expect(nested).not.toHaveAttribute('data-mp-resizing', '', { timeout: 3000 });
  expect((await nested.boundingBox())!.width).toBeGreaterThan(oldWidth + 15);

  await page.getByRole('button', { name: 'Toggle disabled' }).click();
  const disabled = page.getByTestId('disabled');
  await expect(disabled).toBeDisabled();
  await inline.click();
  await expect(disabled).toHaveText('Disabled short');
  await expect(disabled).not.toHaveAttribute('data-mp-resizing', '');
});

test('reduced motion, keyboard, and hydration preserve the final semantic state', async ({ page }) => {
  const explicit = page.getByTestId('reduced');
  const before = (await explicit.boundingBox())!.width;
  await explicit.focus();
  await page.keyboard.press('Space');
  await expect(explicit).toHaveAccessibleName('Reduced longer label');
  expect((await explicit.boundingBox())!.width).toBeGreaterThan(before + 15);
  await expect(explicit).not.toHaveAttribute('data-mp-resizing', '');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  const button = page.getByTestId('bookmark');
  await button.focus();
  await page.keyboard.press('Space');
  await expect(button).toHaveAccessibleName('Remove bookmark');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(button).not.toHaveAttribute('data-mp-resizing', '');
  await expect(button).toBeFocused();

  await page.goto('/checks/button-motion.html?hydrate=1');
  await expect(page.locator('#root')).toHaveAttribute('data-hydration-errors', '0');
  await page.getByTestId('bookmark').press('Enter');
  await expect(page.getByTestId('bookmark')).toHaveAttribute('aria-pressed', 'true');
});

test('enabling reduced motion completes a transition already in progress', async ({ page }) => {
  const button = page.getByTestId('bookmark');
  const began = await button.evaluate(async (element) => {
    element.click();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    return element.hasAttribute('data-mp-resizing');
  });
  expect(began).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(button).not.toHaveAttribute('data-mp-resizing', '', { timeout: 1000 });
  await expect(button).toHaveAccessibleName('Remove bookmark');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(button.locator('.mp-button__content')).toHaveCSS('opacity', '1');
  expect(await button.evaluate((element) => element.style.width)).toBe('');
});

test('the spring stops writing after settling, including in dark mode', async ({ page }) => {
  await page.evaluate(() => document.documentElement.setAttribute('data-mp-theme', 'dark'));
  const button = page.getByTestId('bookmark');
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(button).toHaveAccessibleName('Remove bookmark');
  await expect(button).not.toHaveAttribute('data-mp-resizing', '', { timeout: 3000 });
  const writes = await button.evaluate(async (element) => {
    let count = 0;
    const observer = new MutationObserver((records) => {
      count += records.length;
    });
    observer.observe(element, { attributes: true, subtree: true, attributeFilter: ['style'] });
    await new Promise((resolve) => setTimeout(resolve, 350));
    observer.disconnect();
    return count;
  });
  expect(writes).toBe(0);
  await expect(button).toBeFocused();
});

test('disabling attraction mid-flight keeps the label on the returning surface', async ({ page }) => {
  const button = page.getByTestId('magnetic');
  const hit = (await button.boundingBox())!;
  await page.mouse.move(hit.x + 8, hit.y + hit.height / 3);
  await expect.poll(async () => (await matrices(button)).contentX).toBeLessThan(-1);
  const frames = await button.evaluate(async (el) => {
    const surface = el.querySelector('.mp-button__surface')!;
    const content = el.querySelector('.mp-button__content')!;
    const sample = () => {
      const s = surface.getBoundingClientRect();
      const c = content.getBoundingClientRect();
      return [s.x + s.width / 2 - c.x - c.width / 2, s.y + s.height / 2 - c.y - c.height / 2];
    };
    document.querySelector<HTMLButtonElement>('[data-testid=toggle-magnet]')!.click();
    const frames = [];
    for (let i = 0; i < 10; i++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      frames.push(sample());
    }
    return frames;
  });
  for (const offset of frames.flat()) expect(Math.abs(offset)).toBeLessThan(0.1);
  await expect.poll(async () => (await matrices(button)).surfaceX).toBeCloseTo(0, 2);
  expect(await button.boundingBox()).toEqual(hit);
});
