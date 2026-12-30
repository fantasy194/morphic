import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const fixture = fileURLToPath(new URL('./workspace-fixture.html', import.meta.url)).replaceAll('\\', '/');

async function load(page: Page, search = '') {
  await page.goto('/@fs/' + fixture + search);
}

const edge = (frame: ReturnType<Page['getByTestId']>, name: string) =>
  frame.locator(`.mp-scroll-area__edge--${name}`);

test('soft edge layers follow scrollable directions without intercepting actions', async ({ page }) => {
  await load(page);
  const frame = page.getByTestId('clickable-edge');
  const viewport = page.getByRole('region', { name: 'Edge actions' });
  const bottom = edge(frame, 'bottom');
  await expect(bottom).toHaveAttribute('data-visible', 'true');
  await expect(edge(frame, 'top')).toHaveAttribute('data-visible', 'false');
  await expect(bottom.locator('.mp-scroll-area__edge-layer')).toHaveCount(3);
  await expect(edge(frame, 'top').locator('.mp-scroll-area__edge-layer').first()).toHaveCSS('opacity', '0');
  const paint = await bottom.evaluate((element) => {
    const layer = element.querySelector<HTMLElement>('.mp-scroll-area__edge-layer')!;
    const style = getComputedStyle(layer);
    return {
      supported:
        (CSS.supports('backdrop-filter', 'blur(1px)') ||
          CSS.supports('-webkit-backdrop-filter', 'blur(1px)')) &&
        (CSS.supports('mask-image', 'linear-gradient(black, transparent)') ||
          CSS.supports('-webkit-mask-image', 'linear-gradient(black, transparent)')),
      display: style.display,
      filter: style.backdropFilter,
      mask: style.maskImage,
      pointerEvents: getComputedStyle(element).pointerEvents,
      fallback: getComputedStyle(element, '::before').backgroundImage,
    };
  });
  if (paint.supported) {
    expect(paint.display).toBe('block');
    expect(paint.filter).toContain('blur(');
    expect(paint.mask).toContain('linear-gradient');
  } else {
    expect(paint.fallback).toContain('linear-gradient');
  }
  expect(paint.pointerEvents).toBe('none');
  const action = page.getByTestId('edge-action');
  await action.scrollIntoViewIfNeeded();
  expect(
    await action.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    }),
  ).toBe(true);
  await expect(action).toHaveCSS('filter', 'none');
  await action.click();
  await expect(page.getByTestId('edge-clicks')).toHaveText('1');
  await viewport.evaluate((node) => (node.scrollTop = node.scrollHeight));
  await expect(bottom).toHaveAttribute('data-visible', 'false');
  await expect(edge(frame, 'top')).toHaveAttribute('data-visible', 'true');
  await expect(edge(frame, 'top').locator('.mp-scroll-area__edge-layer').first()).toHaveCSS('opacity', '1');
});

test('horizontal blur directions follow RTL and high contrast uses a sharp cue', async ({ page }) => {
  await load(page);
  const stationary = page.getByTestId('clickable-edge');
  const stationaryOverlay = stationary.locator('.mp-scroll-area__edges');
  await expect(stationaryOverlay).toHaveAttribute('dir', 'ltr');
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  await stationary.evaluate((element) => element.setAttribute('dir', 'rtl'));
  await expect(stationaryOverlay).toHaveAttribute('dir', 'rtl');
  const frame = page.getByTestId('rtl-scroll');
  const viewport = page.getByRole('region', { name: 'RTL canvas' });
  await viewport.evaluate((node) => (node.scrollLeft = -80));
  await expect(edge(frame, 'start')).toHaveAttribute('data-visible', 'true');
  const directions = await Promise.all(
    ['top', 'bottom', 'start', 'end'].map((name) =>
      edge(frame, name).evaluate((node) =>
        getComputedStyle(node).getPropertyValue('--mp-scroll-edge-direction').trim(),
      ),
    ),
  );
  expect(directions).toEqual(['to top', 'to bottom', 'to right', 'to left']);
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await expect(edge(frame, 'start')).toHaveCSS('width', '1px');
  await expect(edge(frame, 'start').locator('.mp-scroll-area__edge-layer').first()).toHaveCSS(
    'display',
    'none',
  );
  await expect(edge(frame, 'start')).toHaveCSS('transition-duration', '0s');
});

test.describe('outlined workspace examples', () => {
  test.use({ deviceScaleFactor: 1.75 });
  test('retain shared corners and usable controls in both themes at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const theme of ['light', 'dark']) {
      await load(page, '?examples=en');
      await page.evaluate((value) => (document.documentElement.dataset.mpTheme = value), theme);
      const scroll = page.locator('.mp-scroll-area[data-mp-bordered]');
      const split = page.locator('.mp-split-pane[data-mp-bordered]');
      await expect(scroll).toHaveCount(1);
      await expect(split).toHaveCount(1);
      const outlines = await Promise.all(
        [scroll, split].map((root) =>
          root.evaluate((element) => ({
            radius: getComputedStyle(element).borderTopLeftRadius,
            corner: element.getAttribute('style'),
            fallback: getComputedStyle(element, '::after').content,
            pointer: getComputedStyle(element.querySelector(':scope > .mp-frame-outline')!).pointerEvents,
            stroke: getComputedStyle(element.querySelector(':scope > .mp-frame-outline > path')!).strokeWidth,
          })),
        ),
      );
      for (const outline of outlines) {
        expect(parseFloat(outline.radius)).toBeGreaterThan(0);
        expect(outline.corner).toContain('--mp-corner-k:');
        expect(outline.fallback).toBe('none');
        expect(outline.stroke).toBe('2px');
        expect(outline.pointer).toBe('none');
      }
      const handle = page.getByRole('separator', { name: 'Task list' });
      await handle.focus();
      await page.keyboard.press('ArrowRight');
      await expect(handle).toHaveAttribute('aria-valuenow', '51');
      await expect(page.locator('.mp-rolling-sr')).toHaveText('51%');
      const input = await page.getByRole('textbox', { name: 'Draft note' }).boundingBox();
      const bounds = await split.boundingBox();
      expect(input!.x).toBeGreaterThanOrEqual(bounds!.x);
      expect(input!.x + input!.width).toBeLessThanOrEqual(bounds!.x + bounds!.width + 0.5);
      expect(input!.y + input!.height).toBeLessThanOrEqual(bounds!.y + bounds!.height + 0.5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    for (const selector of ['.mp-scroll-area[data-mp-bordered]', '.mp-split-pane[data-mp-bordered]']) {
      const outline = await page.locator(selector).evaluate((element) => {
        const style = getComputedStyle(element, '::after');
        return {
          width: style.borderTopWidth,
          line: style.borderTopStyle,
          shadow: style.boxShadow,
          devicePixelRatio: window.devicePixelRatio,
        };
      });
      expect(outline.shadow).toBe('none');
      expect(outline.line).toBe('solid');
      expect(parseFloat(outline.width) * outline.devicePixelRatio).toBeGreaterThanOrEqual(0.99);
    }
  });
});

test.describe('fractional-scale scroll clipping', () => {
  test.use({
    viewport: { width: 1512, height: 970 },
    deviceScaleFactor: 1.75,
    locale: 'zh-CN',
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });

  test('a bordered viewport fades into its live backing color without blurring the focus ring', async ({
    page,
  }) => {
    await load(page, '?examples=en');
    const frame = page.locator('.mp-scroll-area[data-mp-bordered]');
    const viewport = frame.locator('.mp-scroll-area__viewport');
    const top = edge(frame, 'top');
    const header = frame.locator('.mp-scroll-area__header');
    await frame.evaluate((node) => (node.parentElement!.style.backgroundColor = 'rgb(16, 46, 0)'));
    await expect(header).toHaveCSS('background-color', 'rgb(16, 46, 0)');
    await viewport.evaluate((node) => (node.style.backgroundColor = 'rgba(236, 210, 166, 0.5)'));
    await expect
      .poll(() =>
        header.evaluate((node) => {
          const ctx = document.createElement('canvas').getContext('2d')!;
          ctx.fillStyle = getComputedStyle(node).backgroundColor;
          ctx.fillRect(0, 0, 1, 1);
          return Array.from(ctx.getImageData(0, 0, 1, 1).data);
        }),
      )
      .toEqual([126, 128, 83, 255]);
    await viewport.evaluate((node) => (node.style.backgroundColor = 'rgb(235, 210, 166)'));
    await expect(header).toHaveCSS('background-color', 'rgb(235, 210, 166)');
    await viewport.focus();
    // Measure the nudge first. Chromium can continue a native arrow-key
    // scroll across several frames even after a scrollTop assignment.
    await viewport.evaluate((node) => (node.scrollTop = 3));
    await expect(top).toHaveAttribute('data-visible', 'true');
    await expect.poll(async () => (await top.boundingBox())!.height).toBeGreaterThan(1);
    await expect.poll(async () => (await top.boundingBox())!.height).toBeLessThan(4);
    await page.keyboard.press('ArrowDown');
    await expect(viewport).toBeFocused();
    await expect(top).toHaveAttribute('data-visible', 'true');
    await expect(frame).toHaveCSS('outline-style', 'solid');
    await expect(viewport).toHaveCSS('outline-style', 'none');
    await expect.poll(async () => (await top.boundingBox())!.height).toBeGreaterThan(24);

    // A computed mask alone is insufficient. In Chromium an ancestor using
    // overflow clipping with corner-shape could flatten the entire blur band.
    await page.addStyleTag({
      content: `
      .mp-scroll-area__body { background: repeating-linear-gradient(to right, black 0 3px, white 3px 7px) }
      .mp-scroll-area__body ol { visibility: hidden }
    `,
    });
    const pixels = await top.screenshot();
    const { contrast, seam } = await page.evaluate(async (encoded) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + encoded;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const scan = (ratio: number) => {
        const y = Math.floor(image.height * ratio);
        return context.getImageData(24, y, image.width - 48, 1).data;
      };
      const contrast = [0.03, 0.33, 0.68, 0.96].map((ratio) => {
        const values = scan(ratio).filter((_, index) => index % 4 === 0);
        return Math.max(...values) - Math.min(...values);
      });
      return { contrast, seam: Array.from(scan(0.03).slice(0, 3)) };
    }, pixels.toString('base64'));
    expect(contrast[0]).toBeLessThan(38);
    expect(contrast[2]).toBeGreaterThan(contrast[1] + 25);
    expect(contrast[3]).toBeGreaterThan(210);
    for (const [index, channel] of [235, 210, 166].entries()) {
      expect(Math.abs(seam[index] - channel)).toBeLessThan(30);
    }
    await frame.evaluate((node) => node.style.setProperty('--mp-scroll-edge-color', 'rgb(48, 58, 68)'));
    await expect(header).toHaveCSS('background-color', 'rgb(48, 58, 68)');
    await expect(frame.locator('.mp-scroll-area__footer')).toHaveCSS('background-color', 'rgb(48, 58, 68)');
    await viewport.evaluate((node) => (node.scrollTop = 0));
    await expect(top).toHaveAttribute('data-visible', 'false');
  });

  test('keeps scrolled text inside the frame with blur and its fallback', async ({ page }) => {
    await page.goto('/#/components/ScrollArea');
    await page.evaluate(() => document.fonts.ready);
    const frame = page.locator('.preview').first().locator('.mp-scroll-area[data-mp-bordered]');
    await expect(edge(frame, 'bottom')).toHaveAttribute('data-visible', 'true');

    async function checkBoundary() {
      const bounds = (await frame.boundingBox())!;
      const screenshot = await page.screenshot({ animations: 'disabled' });
      const variation = await page.evaluate(
        async ({ encoded, bounds }) => {
          const image = new Image();
          image.src = `data:image/png;base64,${encoded}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = image.height;
          const context = canvas.getContext('2d')!;
          context.drawImage(image, 0, 0);
          const scale = window.devicePixelRatio;
          const start = Math.ceil((bounds.x + 24) * scale);
          const width = Math.floor((bounds.width - 48) * scale);
          const bottom = (bounds.y + bounds.height) * scale;
          return [Math.floor(bottom), Math.ceil(bottom)].map((y) => {
            const pixels = context.getImageData(start, y, width, 1).data;
            const samples = Array.from({ length: width }, (_, x) => pixels[x * 4]);
            const ordered = [...samples].sort((a, b) => a - b);
            const median = ordered[Math.floor(width / 2)];
            return samples.filter((sample) => Math.abs(sample - median) > 3).length;
          });
        },
        { encoded: screenshot.toString('base64'), bounds },
      );
      expect(variation).toEqual([0, 0]);
    }

    await checkBoundary();
    // Exercise the same gradient used when the browser lacks backdrop filters or masks.
    await page.addStyleTag({
      content:
        '.mp-scroll-area__edge-layer{display:none!important}.mp-scroll-area__edge::before{display:block!important}',
    });
    await expect(edge(frame, 'bottom').locator('.mp-scroll-area__edge-layer').first()).toHaveCSS(
      'display',
      'none',
    );
    const fallback = await edge(frame, 'bottom').evaluate((node) => {
      const style = getComputedStyle(node, '::before');
      return { background: style.backgroundImage, opacity: Number(style.opacity) };
    });
    expect(fallback.background).toContain('linear-gradient');
    expect(fallback.opacity).toBeGreaterThan(0);
    await checkBoundary();

    const footer = frame.locator('[data-slot="scroll-area-footer"]');
    const initialFooter = (await footer.boundingBox())!;
    const viewport = frame.getByRole('region');
    await viewport.focus();
    await page.keyboard.press('End');
    await expect(edge(frame, 'bottom')).toHaveAttribute('data-visible', 'false');
    expect(Math.abs((await footer.boundingBox())!.y - initialFooter.y)).toBeLessThan(1);
    await checkBoundary();
  });
});

test('scroll cues follow content, resizing and keyboard scrolling around pinned chrome', async ({ page }) => {
  await load(page);
  const frame = page.getByTestId('vertical-scroll');
  const viewport = page.getByRole('region', { name: 'Work list' });
  await expect(viewport).toHaveAttribute('tabindex', '0');
  await expect(edge(frame, 'top')).toHaveAttribute('data-visible', 'false');
  await expect(edge(frame, 'bottom')).toHaveAttribute('data-visible', 'true');
  const headerBefore = await page.getByTestId('header').boundingBox();
  const footerBefore = await page.getByTestId('footer').boundingBox();
  await viewport.focus();
  await page.keyboard.press('PageDown');
  await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBeGreaterThan(1);
  await expect(edge(frame, 'top')).toHaveAttribute('data-visible', 'true');
  expect((await page.getByTestId('header').boundingBox())?.y).toBeCloseTo(headerBefore!.y, 0);
  expect((await page.getByTestId('footer').boundingBox())?.y).toBeCloseTo(footerBefore!.y, 0);
  await viewport.evaluate((node) => (node.scrollTop = node.scrollHeight));
  await expect(edge(frame, 'bottom')).toHaveAttribute('data-visible', 'false');
  await page.getByRole('button', { name: 'Resize header' }).click();
  await expect
    .poll(() =>
      frame
        .locator('.mp-scroll-area__edges')
        .evaluate((node: HTMLElement) => node.style.getPropertyValue('--mp-scroll-header-size')),
    )
    .toBe('50px');
  await page.getByRole('button', { name: 'Short content' }).click();
  await expect(edge(frame, 'top')).toHaveAttribute('data-visible', 'false');
  await expect(edge(frame, 'bottom')).toHaveAttribute('data-visible', 'false');
  await page.getByRole('button', { name: 'Long content' }).click();
  await expect(edge(frame, 'bottom')).toHaveAttribute('data-visible', 'true');
});

test('existing viewport cues align with native scrollbars and follow only currently sticky table chrome', async ({
  page,
}) => {
  await load(page);
  const frame = page.getByTestId('native-frame');
  const viewport = page.getByTestId('native-viewport');
  const overlay = frame.locator('.mp-scroll-area__edges');
  await expect(edge(frame, 'bottom')).toHaveAttribute('data-visible', 'true');
  await expect(edge(frame, 'end')).toHaveAttribute('data-visible', 'true');
  await expect
    .poll(() =>
      overlay.evaluate((node: HTMLElement) =>
        parseFloat(node.style.getPropertyValue('--mp-scroll-header-size')),
      ),
    )
    .toBe(0);
  const actual = await overlay.boundingBox();
  const expected = await viewport.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    return {
      x: rect.x + node.clientLeft,
      y: rect.y + node.clientTop,
      width: node.clientWidth,
      height: node.clientHeight,
    };
  });
  expect(actual!.x).toBeCloseTo(expected.x, 0);
  expect(actual!.y).toBeCloseTo(expected.y, 0);
  expect(actual!.width).toBeCloseTo(expected.width, 0);
  expect(actual!.height).toBeCloseTo(expected.height, 0);
  await viewport.evaluate((node) => {
    node.scrollTop = 100;
    node.scrollLeft = 50;
  });
  await expect(edge(frame, 'top')).toHaveAttribute('data-visible', 'true');
  await expect(edge(frame, 'start')).toHaveAttribute('data-visible', 'true');
  await expect
    .poll(() =>
      overlay.evaluate((node: HTMLElement) =>
        parseFloat(node.style.getPropertyValue('--mp-scroll-header-size')),
      ),
    )
    .toBeGreaterThan(25);
  const header = (await page.getByTestId('native-header').boundingBox())!;
  const top = (await edge(frame, 'top').boundingBox())!;
  const footer = (await page.getByTestId('native-footer').boundingBox())!;
  const bottom = (await edge(frame, 'bottom').boundingBox())!;
  expect(top.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
  expect(bottom.y + bottom.height).toBeLessThanOrEqual(footer.y + 1);
  await page.getByRole('button', { name: 'Resize native header' }).click();
  await expect
    .poll(() =>
      overlay.evaluate((node: HTMLElement) =>
        parseFloat(node.style.getPropertyValue('--mp-scroll-header-size')),
      ),
    )
    .toBeGreaterThan(55);
  await page.getByRole('button', { name: 'Toggle native direction' }).click();
  await viewport.evaluate((node) => (node.scrollLeft = -80));
  await expect(edge(frame, 'start')).toHaveAttribute('data-visible', 'true');
  await page.getByRole('button', { name: 'Toggle native viewport' }).click();
  await expect(edge(frame, 'top')).toHaveAttribute('data-visible', 'false');
  await page.getByRole('button', { name: 'Toggle native viewport' }).click();
  await expect(edge(frame, 'bottom')).toHaveAttribute('data-visible', 'true');
});

test('ScrollArea can measure a supplied sticky element within its own viewport', async ({ page }) => {
  await load(page);
  const frame = page.getByTestId('nested-scroll');
  const viewport = page.getByRole('region', { name: 'Nested sticky' });
  await viewport.evaluate((node) => (node.scrollTop = 80));
  await expect(edge(frame, 'top')).toHaveAttribute('data-visible', 'true');
  const header = (await page.getByTestId('nested-header').boundingBox())!;
  const cue = (await edge(frame, 'top').boundingBox())!;
  await expect
    .poll(async () => (await edge(frame, 'top').boundingBox())!.y)
    .toBeGreaterThanOrEqual(header.y + header.height - 1);
  expect(cue.x).toBeCloseTo(header.x, 0);
});

test('controlled detail hiding preserves its state, size and a safe focus destination', async ({ page }) => {
  await load(page);
  const handle = page.getByRole('separator', { name: 'Retained primary' });
  const detail = page.locator('#retained-detail');
  const draft = page.getByRole('textbox', { name: 'Retained draft' });
  const toggle = page.getByRole('button', { name: 'Toggle retained detail' });
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  await draft.fill('A preserved draft');
  await draft.focus();
  await toggle.evaluate((node: HTMLButtonElement) => node.click());
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(detail).toBeHidden();
  await expect(detail.locator('input')).toHaveValue('A preserved draft');
  await expect(page.getByRole('region', { name: 'Retained primary' })).toBeFocused();
  await toggle.click();
  await expect(handle).toHaveAttribute('aria-valuenow', '51');
  await expect(draft).toHaveValue('A preserved draft');
  await handle.focus();
  await toggle.evaluate((node: HTMLButtonElement) => node.click());
  await expect(page.getByRole('region', { name: 'Retained primary' })).toBeFocused();
  await toggle.click();
  await handle.focus();
  await toggle.focus();
  await expect(toggle).toBeFocused();
  await toggle.evaluate((node: HTMLButtonElement) => node.click());
  await expect(toggle).toBeFocused();
  await toggle.click();
  await handle.focus();
  await handle.evaluate((node) => node.scrollIntoView({ block: 'center', inline: 'center' }));
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 50, box.y + box.height / 2);
  await expect.poll(async () => Number(await handle.getAttribute('aria-valuenow'))).toBeGreaterThan(51);
  await toggle.evaluate((node: HTMLButtonElement) => node.click());
  await page.mouse.up();
  await toggle.click();
  await expect(handle).toHaveAttribute('aria-valuenow', '51');
  await expect(draft).toHaveValue('A preserved draft');
});

test('retained detail springs continuously, reverses without scaling, and pauses activity immediately', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await load(page);
  const split = page.getByTestId('animated-split');
  const detail = page.locator('#animated-detail');
  const stage = split.locator('.mp-split-pane__detail');
  const draft = detail.locator('input[aria-label="Animated draft"]');
  const activity = page.getByTestId('detail-activity');
  const refresh = page.getByTestId('detail-refresh').locator('button');
  const toggle = page.getByRole('button', { name: 'Toggle animated detail' });
  const vertical = page.getByTestId('animated-vertical');
  const rtl = page.getByTestId('animated-rtl');
  const verticalStage = vertical.locator('.mp-split-pane__detail');
  const rtlStage = rtl.locator('.mp-split-pane__detail');
  await draft.fill('Keep this draft');
  await draft.focus();
  await split.evaluate((node) => node.scrollIntoView({ block: 'center', inline: 'center' }));
  const original = (await detail.boundingBox())!;
  const originalInput = (await draft.boundingBox())!;
  const originalVertical = (await page.locator('#animated-vertical-detail').boundingBox())!;
  const originalRtl = (await page.locator('#animated-rtl-detail').boundingBox())!;
  const full = (await stage.boundingBox())!.width;
  const refreshBox = (await refresh.boundingBox())!;
  await toggle.evaluate((node: HTMLButtonElement) => node.click());
  await expect(detail).toHaveAttribute('inert', '');
  await expect(detail).toHaveAttribute('aria-hidden', 'true');
  await expect(page.getByRole('region', { name: 'Animated primary' })).toBeFocused();
  const hiddenHandle = split.locator('[role="separator"]');
  await expect(hiddenHandle).toHaveAttribute('inert', '');
  await hiddenHandle.evaluate((node: HTMLElement) => node.focus());
  await expect(page.getByRole('region', { name: 'Animated primary' })).toBeFocused();
  await expect(activity).toHaveText('inactive');
  await expect(refresh).toBeDisabled();
  await expect.poll(async () => (await stage.boundingBox())!.width).toBeLessThan(full * 0.8);
  const part = (await stage.boundingBox())!.width;
  expect(part).toBeGreaterThan(0);
  expect((await detail.boundingBox())!.width).toBeCloseTo(original.width, 0);
  expect((await draft.boundingBox())!.width).toBeCloseTo(originalInput.width, 0);
  expect((await page.locator('#animated-vertical-detail').boundingBox())!.height).toBeCloseTo(
    originalVertical.height,
    0,
  );
  expect((await page.locator('#animated-rtl-detail').boundingBox())!.width).toBeCloseTo(originalRtl.width, 0);
  expect((await verticalStage.boundingBox())!.height).toBeLessThan(originalVertical.height);
  expect((await rtlStage.boundingBox())!.width).toBeLessThan(originalRtl.width);
  await expect(detail).toHaveCSS('transform', 'none');
  await draft.evaluate((node: HTMLInputElement) => node.focus());
  await expect(draft).not.toBeFocused();
  await page.mouse.click(refreshBox.x + refreshBox.width / 2, refreshBox.y + refreshBox.height / 2);
  await expect(page.getByTestId('detail-refreshes')).toHaveText('0');
  const beforeReverse = (await stage.boundingBox())!.width;
  await toggle.evaluate((node: HTMLButtonElement) => node.click());
  const afterReverse = (await stage.boundingBox())!.width;
  expect(Math.abs(afterReverse - beforeReverse)).toBeLessThan(25);
  await expect.poll(async () => (await stage.boundingBox())!.width).toBeGreaterThan(beforeReverse + 10);
  await expect(page.getByRole('separator', { name: 'Animated primary' })).toHaveAttribute(
    'aria-valuenow',
    '50',
  );
  await expect(detail).not.toHaveAttribute('inert', '');
  await expect(activity).toHaveText('active');
  await expect(refresh).toBeEnabled();
  await expect(draft).toHaveValue('Keep this draft');
  await toggle.evaluate((node: HTMLButtonElement) => node.click());
  await expect(detail).toHaveAttribute('inert', '');
  await expect(detail).toBeHidden();
  await toggle.evaluate((node: HTMLButtonElement) => node.click());
  await expect(detail).not.toHaveAttribute('inert', '');
  await expect(split).toHaveAttribute('data-transitioning', 'true');
  await draft.focus();
  await expect(split).not.toHaveAttribute('data-transitioning');
  await expect(draft).toBeFocused();
  await toggle.evaluate((node: HTMLButtonElement) => node.click());
  await expect(split).toHaveAttribute('data-transitioning', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(split).not.toHaveAttribute('data-transitioning');
  await expect(detail).toBeHidden();
  await expect(detail).toHaveAttribute('inert', '');
});

test('initially closed detail unfolds at full content size and can be unmounted during a transition', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await load(page);
  const split = page.getByTestId('initially-closed');
  const detail = page.locator('#initially-closed-detail');
  const stage = split.locator('.mp-split-pane__detail');
  await expect(detail).toBeHidden();
  await page
    .getByRole('button', { name: 'Toggle initially closed detail' })
    .evaluate((node: HTMLButtonElement) => node.click());
  await expect(split).toHaveAttribute('data-transitioning', 'true');
  await expect(detail).not.toHaveAttribute('inert', '');
  await expect.poll(async () => (await stage.boundingBox())!.width).toBeGreaterThan(5);
  const extent = (await detail.boundingBox())!.width;
  expect(extent).toBeGreaterThan(190);
  expect(extent).toBeLessThan(210);
  await expect.poll(async () => (await stage.boundingBox())!.width).toBeGreaterThan(40);
  expect((await detail.boundingBox())!.width).toBeCloseTo(extent, 0);
  const animated = page.getByTestId('animated-split');
  await page
    .getByRole('button', { name: 'Toggle animated detail' })
    .evaluate((node: HTMLButtonElement) => node.click());
  await expect(animated).toHaveAttribute('data-transitioning', 'true');
  await page
    .getByRole('button', { name: 'Toggle mounted detail' })
    .evaluate((node: HTMLButtonElement) => node.click());
  await expect(page.locator('#animated-detail')).toHaveCount(0);
  await expect(animated).not.toHaveAttribute('data-transitioning');
});

test('reduced motion settles a retained detail immediately and null detail unmounts immediately', async ({
  page,
}) => {
  await load(page);
  const quiet = page.getByTestId('quiet-split');
  await page
    .getByRole('button', { name: 'Toggle quiet detail' })
    .evaluate((node: HTMLButtonElement) => node.click());
  await expect(quiet).not.toHaveAttribute('data-transitioning');
  await expect(page.locator('#quiet-detail')).toBeHidden();
  await expect(page.locator('#quiet-detail')).toHaveAttribute('inert', '');
  await page
    .getByRole('button', { name: 'Toggle quiet detail' })
    .evaluate((node: HTMLButtonElement) => node.click());
  await expect(quiet).not.toHaveAttribute('data-transitioning');
  await expect(page.locator('#quiet-detail')).toBeVisible();
  const split = page.getByTestId('split');
  await expect(split.getByText('Task detail')).toBeVisible();
  await page
    .getByRole('button', { name: 'Toggle detail' })
    .evaluate((node: HTMLButtonElement) => node.click());
  await expect(split.getByText('Task detail')).toHaveCount(0);
  await expect(split).not.toHaveAttribute('data-transitioning');
});

test('two-axis RTL scrolling exposes logical start and end cues', async ({ page }) => {
  await load(page);
  const frame = page.getByTestId('rtl-scroll');
  const viewport = page.getByRole('region', { name: 'RTL canvas' });
  await expect(edge(frame, 'start')).toHaveAttribute('data-visible', 'false');
  await expect(edge(frame, 'end')).toHaveAttribute('data-visible', 'true');
  await viewport.evaluate((node) => {
    node.scrollLeft = -130;
    node.scrollTop = 50;
  });
  await expect(edge(frame, 'start')).toHaveAttribute('data-visible', 'true');
  await expect(edge(frame, 'end')).toHaveAttribute('data-visible', 'true');
  await expect(edge(frame, 'top')).toHaveAttribute('data-visible', 'true');
  await viewport.evaluate((node) => {
    node.scrollLeft = -9999;
  });
  await expect(edge(frame, 'end')).toHaveAttribute('data-visible', 'false');
});

test('separator keyboard operations respect bounds, orientation, direction and accepted controlled values', async ({
  page,
}) => {
  await load(page);
  const split = page.getByRole('separator', { name: 'Tasks' });
  await expect(split).toHaveAttribute('aria-orientation', 'vertical');
  await expect(split).toHaveAttribute('aria-valuenow', '50');
  await split.focus();
  await page.keyboard.press('ArrowRight');
  await expect(split).toHaveAttribute('aria-valuenow', '51');
  await page.keyboard.press('Shift+ArrowRight');
  await expect(split).toHaveAttribute('aria-valuenow', '61');
  await page.keyboard.press('Home');
  await expect(split).toHaveAttribute('aria-valuenow', '20');
  await page.keyboard.press('End');
  await expect(split).toHaveAttribute('aria-valuenow', '80');
  const stack = page.getByRole('separator', { name: 'Top pane' });
  await expect(stack).toHaveAttribute('aria-orientation', 'horizontal');
  await stack.focus();
  await page.keyboard.press('ArrowDown');
  await expect(stack).toHaveAttribute('aria-valuenow', '51');
  const rtl = page.getByRole('separator', { name: 'RTL pane' });
  await rtl.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(rtl).toHaveAttribute('aria-valuenow', '51');
  const rejected = page.getByRole('separator', { name: 'Rejected' });
  await rejected.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('proposal')).toHaveText('41');
  await expect(rejected).toHaveAttribute('aria-valuenow', '40');
  await page.getByRole('button', { name: 'Toggle detail' }).click();
  await expect(split).toHaveCount(0);
  await page.getByRole('button', { name: 'Toggle detail' }).click();
  await expect(page.getByRole('separator', { name: 'Tasks' })).toHaveAttribute('aria-valuenow', '80');
  const collapsible = page.getByRole('separator', { name: 'Collapsible pane' });
  await collapsible.focus();
  await page.keyboard.press('Enter');
  await expect(collapsible).toHaveAttribute('aria-valuenow', '0');
  await expect(page.getByRole('button', { name: 'Primary action' })).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(collapsible).toHaveAttribute('aria-valuenow', '45');
  await expect(page.getByRole('button', { name: 'Primary action' })).toBeVisible();
  await page.keyboard.press('End');
  await expect(page.getByRole('button', { name: 'Secondary action' })).toBeHidden();
});

test('pointer cancellation restores both uncontrolled and accepted controlled sizes', async ({ page }) => {
  await load(page);
  for (const label of ['Tasks', 'Accepted']) {
    const handle = page.getByRole('separator', { name: label });
    await handle.evaluate((node) => node.scrollIntoView({ block: 'center', inline: 'center' }));
    await handle.evaluate((node) =>
      node.addEventListener(
        'pointerdown',
        (event) => {
          node.dataset.testPointerId = String(event.pointerId);
        },
        { once: true },
      ),
    );
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 75, box.y + box.height / 2, { steps: 4 });
    await expect.poll(async () => Number(await handle.getAttribute('aria-valuenow'))).toBeGreaterThan(55);
    await handle.evaluate((node) =>
      node.dispatchEvent(
        new PointerEvent('pointercancel', {
          bubbles: true,
          pointerId: Number(node.dataset.testPointerId),
          pointerType: 'mouse',
          isPrimary: true,
        }),
      ),
    );
    await expect(handle).toHaveAttribute('aria-valuenow', '50');
    await page.mouse.up();
  }
});

test('vertical and RTL pointer movement follows the divider, and Escape cancels a gesture', async ({
  page,
}) => {
  await load(page);
  for (const [label, dx, dy] of [
    ['Top pane', 0, 35],
    ['RTL pane', -35, 0],
  ] as const) {
    const handle = page.getByRole('separator', { name: label });
    await handle.evaluate((node) => node.scrollIntoView({ block: 'center', inline: 'center' }));
    const box = (await handle.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 4 });
    await page.mouse.up();
    await expect.poll(async () => Number(await handle.getAttribute('aria-valuenow'))).toBeGreaterThan(50);
  }
  const handle = page.getByRole('separator', { name: 'Accepted' });
  await handle.scrollIntoViewIfNeeded();
  await handle.focus();
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 50, box.y + box.height / 2);
  await expect.poll(async () => Number(await handle.getAttribute('aria-valuenow'))).toBeGreaterThan(50);
  await page.keyboard.press('Escape');
  await expect(handle).toHaveAttribute('aria-valuenow', '50');
  await page.mouse.up();
});

test('the shared reduced-motion setting removes decorative transitions without changing keyboard behavior', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await load(page);
  const area = page.getByTestId('quiet-scroll');
  const split = page.getByTestId('quiet-split');
  await expect(area).toHaveAttribute('data-mp-reduced', 'true');
  await expect(split).toHaveAttribute('data-mp-reduced', 'true');
  await expect(edge(area, 'bottom')).toHaveCSS('transition-duration', '0s');
  await expect(split.locator('.mp-split-pane__line')).toHaveCSS('transition-duration', '0s');
  const handle = page.getByRole('separator', { name: 'Quiet pane' });
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  await expect(handle).toHaveAttribute('aria-valuenow', '51');
});

test('closing a detail during a drag releases the gesture before it is reopened', async ({ page }) => {
  await load(page);
  const handle = page.getByRole('separator', { name: 'Tasks' });
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + 5, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 55, box.y + 30);
  await page
    .getByRole('button', { name: 'Toggle detail' })
    .evaluate((button: HTMLButtonElement) => button.click());
  await page.mouse.up();
  await page.getByRole('button', { name: 'Toggle detail' }).click();
  await expect(handle).toHaveAttribute('aria-valuenow', '50');
  const reopened = (await handle.boundingBox())!;
  await page.mouse.move(reopened.x + 5, reopened.y + 30);
  await page.mouse.down();
  await page.mouse.move(reopened.x + 55, reopened.y + 30);
  await page.mouse.up();
  await expect.poll(async () => Number(await handle.getAttribute('aria-valuenow'))).toBeGreaterThan(50);
});

test('examples work in both languages and themes at a narrow width with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const locale of ['en', 'zh']) {
    for (const theme of ['light', 'dark']) {
      await load(page, '?examples=' + locale);
      await page.evaluate((value) => (document.documentElement.dataset.mpTheme = value), theme);
      const zh = locale === 'zh';
      const handle = page.getByRole('separator', { name: zh ? '任务列表' : 'Task list' });
      await expect(handle).toBeVisible();
      await handle.focus();
      await page.keyboard.press('ArrowRight');
      await expect(handle).toHaveAttribute('aria-valuenow', '51');
      const draft = page.getByRole('textbox', { name: zh ? '草稿备注' : 'Draft note' });
      await draft.fill('Draft');
      await page.getByRole('button', { name: zh ? '关闭详情' : 'Close detail' }).click();
      await page.getByRole('button', { name: zh ? '打开详情' : 'Open detail' }).click();
      await expect(handle).toHaveAttribute('aria-valuenow', '51');
      await expect(draft).toHaveValue('Draft');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      const scan = await new AxeBuilder({ page }).include('#workspace-test').analyze();
      expect(scan.violations).toEqual([]);
    }
  }
});

test('the public detail animates without overflowing a narrow layout in either theme', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const theme of ['light', 'dark']) {
    await load(page, '?examples=zh');
    await page.evaluate((value) => (document.documentElement.dataset.mpTheme = value), theme);
    const split = page.locator('.mp-split-pane');
    const stage = split.locator('.mp-split-pane__detail');
    const detail = stage.locator('.mp-split-pane__pane');
    const draft = detail.locator('input');
    const full = (await stage.boundingBox())!.width;
    await draft.fill('保留草稿');
    await page.getByRole('button', { name: '关闭详情' }).evaluate((node: HTMLButtonElement) => node.click());
    await expect(detail).toHaveAttribute('inert', '');
    await expect.poll(async () => (await stage.boundingBox())!.width).toBeLessThan(full * 0.85);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.getByRole('button', { name: '打开详情' }).evaluate((node: HTMLButtonElement) => node.click());
    await expect(draft).toHaveValue('保留草稿');
    await expect(detail).not.toHaveAttribute('inert', '');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
});
