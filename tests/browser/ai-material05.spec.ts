import { expect, test, type Locator, type Page } from '@playwright/test';

const start = new Date('2026-01-01T00:00:00Z');

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: start });
  const response = await page.goto('/checks/prompt05.html');
  expect(response?.ok()).toBe(true);
  await page.clock.pauseAt(new Date(+start + 60_000));
});

async function sampleSeam(page: Page, root: Locator, path?: string) {
  const position = await root.evaluate((node) => {
    const outer = node.getBoundingClientRect();
    const material = node.querySelector<SVGGraphicsElement>(
      '.mp-ai-composer__flight[data-mp-prompt-flight] .mp-ai-composer__material',
    )!;
    const field = node.querySelector<SVGSVGElement>('.mp-composer__surface')!;
    const box = material.getBoundingClientRect();
    return {
      x: Math.round(box.left + box.width / 2 - outer.left),
      y: Math.round(field.getBoundingClientRect().top - outer.top),
    };
  });
  const encoded = (await root.screenshot({ path })).toString('base64');
  return page.evaluate(
    async ({ image, x, y }) => {
      const bitmap = new Image();
      bitmap.src = 'data:image/png;base64,' + image;
      await bitmap.decode();
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(bitmap, 0, 0);
      return [
        Array.from(context.getImageData(x, y - 3, 1, 1).data),
        Array.from(context.getImageData(x, y + 3, 1, 1).data),
      ];
    },
    { image: encoded, ...position },
  );
}

async function contentChangesUnderFlight(page: Page, field: Locator, root: Locator) {
  const moving = root.locator('.mp-ai-composer__moving:not(.mp-ai-composer__moving--exit)');
  const visible = await field.screenshot();
  await moving.evaluate((node: HTMLElement) => (node.style.visibility = 'hidden'));
  const hidden = await field.screenshot();
  await moving.evaluate((node: HTMLElement) => (node.style.visibility = ''));
  return page.evaluate(
    async ({ visible, hidden }) => {
      const pixels = async (encoded: string) => {
        const bitmap = new Image();
        bitmap.src = 'data:image/png;base64,' + encoded;
        await bitmap.decode();
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const context = canvas.getContext('2d')!;
        context.drawImage(bitmap, 0, 0);
        return context.getImageData(0, 0, canvas.width, canvas.height).data;
      };
      const first = await pixels(visible);
      const second = await pixels(hidden);
      let changed = 0;
      for (let index = 0; index < first.length; index += 4) {
        if ([0, 1, 2].some((channel) => Math.abs(first[index + channel] - second[index + channel]) > 3))
          changed++;
      }
      return changed;
    },
    { visible: visible.toString('base64'), hidden: hidden.toString('base64') },
  );
}

test('a focused multiline field and the incoming surface form one soft exterior before it sinks', async ({
  page,
}, info) => {
  const stage = page.getByTestId('accepted');
  const root = stage.locator('.mp-ai-composer');
  const field = stage.getByRole('textbox', { name: 'Draft' });
  await field.fill('First project update.\nAnother line of task details.\nA third line for a taller field.');
  await page.clock.runFor(2_000);
  await root.scrollIntoViewIfNeeded();
  const target = await field.boundingBox();
  await stage.getByRole('button', { name: 'Draft a summary' }).click();
  const layer = root.locator('[data-mp-prompt-flight]');
  await expect(layer).toHaveCount(1);

  let sawJoin = false;
  let sawSinking = false;
  let sampledPixels = false;
  let sampledContent = false;
  let firstBridgeWidth = 0;
  let largestBridgeWidth = 0;
  let previousCap = Infinity;
  let lastCap = Infinity;
  for (let index = 0; index < 160; index++) {
    await page.clock.runFor(16);
    const geometry = await root.evaluate((node) => {
      const svg = node.querySelector<SVGSVGElement>('[data-mp-prompt-flight]');
      if (!svg) return null;
      const outer = svg.querySelector<SVGPathElement>('.mp-ai-composer__outline');
      const joint = svg.querySelector<SVGPathElement>('[data-mp-bridge]');
      const disk = svg.querySelector<SVGPathElement>('.mp-ai-composer__material');
      const top = Number(svg.dataset.mpTargetY);
      let maximum = -Infinity;
      if (outer) {
        const length = outer.getTotalLength();
        for (let part = 0; part <= 120; part++) {
          maximum = Math.max(maximum, outer.getPointAtLength((length * part) / 120).y);
        }
      }
      return {
        phase: svg.dataset.mpPromptFlight,
        submerge: Number(svg.dataset.mpSubmerge),
        cap: Number(svg.dataset.mpVisibleCap),
        joint: Boolean(joint),
        maximum,
        top,
        diskStroke: disk && getComputedStyle(disk).stroke,
        hasOutline: Boolean(outer),
        bridgeWidth: joint?.getBBox().width ?? 0,
        rectangleCount: svg.querySelectorAll('rect.mp-ai-composer__joint').length,
      };
    });
    if (!geometry) break;
    if (geometry.joint) {
      if (!firstBridgeWidth) firstBridgeWidth = geometry.bridgeWidth;
      largestBridgeWidth = Math.max(largestBridgeWidth, geometry.bridgeWidth);
      sawJoin = true;
      expect(geometry.diskStroke).toBe('none');
      expect(geometry.hasOutline).toBe(true);
      expect(geometry.maximum).toBeLessThanOrEqual(geometry.top + 0.05);
      expect(geometry.rectangleCount).toBe(0);
    }
    if (geometry.phase === 'merge') {
      sawSinking = true;
      expect(geometry.cap).toBeLessThanOrEqual(previousCap + 0.1);
      previousCap = geometry.cap;
      lastCap = geometry.cap;
      if (!sampledPixels && geometry.joint && geometry.submerge > 0.15 && geometry.submerge < 0.65) {
        const [outside, inside] = await sampleSeam(page, root, info.outputPath('focused-multiline-seam.png'));
        expect(
          Math.max(...outside.slice(0, 3).map((value, channel) => Math.abs(value - inside[channel]))),
        ).toBeLessThanOrEqual(5);
        sampledPixels = true;
      }
      if (!sampledContent && geometry.submerge > 0.72 && geometry.submerge < 0.96) {
        // The disk is already deep inside the material here. The editable
        // content must paint identically with the transient layer hidden.
        expect(await contentChangesUnderFlight(page, field, root)).toBe(0);
        sampledContent = true;
      }
    }
  }
  expect(sawJoin).toBe(true);
  expect(sawSinking).toBe(true);
  expect(sampledPixels).toBe(true);
  expect(sampledContent).toBe(true);
  expect(firstBridgeWidth).toBeLessThan(largestBridgeWidth * 0.6);
  expect(lastCap).toBeLessThan(0.5);
  await expect(layer).toHaveCount(0);
  const final = await field.boundingBox();
  expect(final?.x).toBeCloseTo(target!.x, 1);
  expect(final?.y).toBeCloseTo(target!.y, 1);
  expect(final?.width).toBeCloseTo(target!.width, 1);
});

test('the joint follows a custom invalid-focus tint in both themes', async ({ page }, info) => {
  const stage = page.getByTestId('invalid');
  const root = stage.locator('.mp-ai-composer');
  const field = stage.getByRole('textbox', { name: 'Invalid draft' });
  const suggestion = stage.getByRole('button', { name: 'Draft a summary' });
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => (document.documentElement.dataset.mpTheme = value), theme);
    await field.fill('Existing project note');
    await page.clock.runFor(2_000);
    await root.scrollIntoViewIfNeeded();
    await suggestion.click();
    const layer = root.locator('[data-mp-prompt-flight]');
    let joined = false;
    for (let step = 0; step < 90; step++) {
      await page.clock.runFor(16);
      if ((await layer.locator('[data-mp-bridge]').count()) > 0) {
        joined = true;
        break;
      }
    }
    expect(joined).toBe(true);
    const colors = await root.evaluate((node) => {
      const layer = node.querySelector<SVGSVGElement>('[data-mp-prompt-flight]')!;
      const wash = node.querySelector<SVGElement>('.mp-focus-contour__wash')!;
      return {
        expectedInk: getComputedStyle(wash).fill,
        actualInk: layer.style.getPropertyValue('--mp-ai-focus-ink'),
        expectedWash: Number.parseFloat(getComputedStyle(wash).opacity),
        actualWash: Number.parseFloat(layer.style.getPropertyValue('--mp-ai-focus-wash')) / 100,
      };
    });
    expect(colors.actualInk).toBe(colors.expectedInk);
    expect(colors.actualWash).toBeCloseTo(colors.expectedWash, 3);
    const [outside, inside] = await sampleSeam(page, root);
    expect(
      Math.max(...outside.slice(0, 3).map((value, channel) => Math.abs(value - inside[channel]))),
    ).toBeLessThanOrEqual(5);
    await root.screenshot({ path: info.outputPath(`invalid-${theme}.png`) });
    await page.clock.runFor(3_000);
  }
});

test('interrupted and rapidly redirected flights fade without changing uncommitted text', async ({
  page,
}) => {
  const stage = page.getByTestId('accepted');
  const root = stage.locator('.mp-ai-composer');
  const field = stage.getByRole('textbox', { name: 'Draft' });
  const first = stage.getByRole('button', { name: 'Summarize blockers' });
  const second = stage.getByRole('button', { name: 'Draft a summary' });
  await field.focus();
  await field.evaluate((node: HTMLTextAreaElement) => node.setSelectionRange(0, node.value.length));
  await first.click();
  await page.clock.runFor(120);
  await second.click();
  await expect(root.locator('[data-mp-prompt-exit]')).toHaveCount(1);
  await expect(root.locator('[data-mp-prompt-flight]')).toHaveCount(1);
  await page.clock.runFor(3_000);
  await expect(field).toHaveValue('iteration summary');
  await expect(stage.getByTestId('accepted-list')).toHaveText('["summary"]');
  await expect(root.locator('[data-mp-prompt-exit]')).toHaveCount(0);
  await second.click();
  await page.clock.runFor(120);
  await field.fill('My new draft');
  await expect(root.locator('[data-mp-prompt-exit]')).toHaveCount(1);
  await page.clock.runFor(3_000);
  await expect(field).toHaveValue('My new draft');
  await expect(stage.getByTestId('accepted-list')).toHaveText('["summary"]');
  await expect(root.locator('[data-mp-prompt-exit]')).toHaveCount(0);
});

test('scaled containers and narrow screens retain the same local target and reset safely', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 850 });
  const stage = page.getByTestId('scaled');
  const root = stage.locator('.mp-ai-composer');
  const field = stage.getByRole('textbox', { name: 'Scaled draft' });
  await stage.getByRole('button', { name: 'Summarize blockers' }).click();
  const layer = root.locator('[data-mp-prompt-flight]');
  for (let step = 0; step < 90; step++) {
    await page.clock.runFor(16);
    if ((await layer.locator('[data-mp-bridge]').count()) > 0) break;
  }
  await expect(layer.locator('[data-mp-bridge]')).toHaveCount(1);
  const alignment = await layer.evaluate((node) => {
    const svg = node as SVGSVGElement;
    const source = svg.querySelector<SVGPathElement>('.mp-ai-composer__outline')!;
    const surface = svg.closest('.mp-ai-composer')!.querySelector<SVGSVGElement>('.mp-composer__surface')!;
    const screen = source.getScreenCTM()!;
    const endpoint = source.getPointAtLength(0);
    return Math.abs(
      new DOMPoint(endpoint.x, endpoint.y).matrixTransform(screen).y - surface.getBoundingClientRect().top,
    );
  });
  expect(alignment).toBeLessThan(0.5);
  await page.clock.runFor(3_000);
  await expect(field).toHaveValue(/blocked tasks/);
  await expect(layer).toHaveCount(0);
});

test('a zero-blur material keeps the same connected geometry without a filter', async ({ page }) => {
  const stage = page.getByTestId('sharp');
  const root = stage.locator('.mp-ai-composer');
  await stage.getByRole('button', { name: 'Summarize blockers' }).click();
  const layer = root.locator('[data-mp-prompt-flight]');
  for (let step = 0; step < 90; step++) {
    await page.clock.runFor(16);
    if ((await layer.locator('[data-mp-bridge]').count()) > 0) break;
  }
  const bridge = layer.locator('[data-mp-bridge]');
  await expect(bridge).toHaveCount(1);
  await expect(bridge).not.toHaveAttribute('filter');
  await expect(layer.locator('.mp-ai-composer__outline')).toHaveCount(1);
  const [outside, inside] = await sampleSeam(page, root);
  expect(
    Math.max(...outside.slice(0, 3).map((value, channel) => Math.abs(value - inside[channel]))),
  ).toBeLessThanOrEqual(5);
  await page.clock.runFor(3_000);
  await expect(stage.getByRole('textbox', { name: 'Unblurred draft' })).toHaveValue(/blocked tasks/);
  await expect(layer).toHaveCount(0);
});

test('keyboard suggestion focus has high-contrast material and forced colors show a system outline', async ({
  page,
}) => {
  await page.clock.resume();
  const stage = page.getByTestId('accepted');
  const button = stage.getByRole('button', { name: 'Summarize blockers' });
  await page.keyboard.press('Tab');
  await button.focus();
  await expect(button).toBeFocused();
  expect(await button.evaluate((node) => node.matches(':focus-visible'))).toBe(true);
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => (document.documentElement.dataset.mpTheme = value), theme);
    const values = await button.evaluate((node) => {
      const background = getComputedStyle(node, '::before').backgroundColor;
      const color = getComputedStyle(node).color;
      const icon = getComputedStyle(node.querySelector('svg')!).color;
      const context = document.createElement('canvas').getContext('2d')!;
      const luminance = (css: string) => {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = css;
        context.fillRect(0, 0, 1, 1);
        const values = context.getImageData(0, 0, 1, 1).data;
        const [r, g, b] = Array.from(values.slice(0, 3), (value) => {
          const channel = value / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const first = luminance(background);
      const second = luminance(color);
      return { color, icon, contrast: (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05) };
    });
    expect(values.contrast).toBeGreaterThanOrEqual(4.5);
    expect(values.icon).toBe(values.color);
  }
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(button).toHaveCSS('outline-style', 'solid');
});
