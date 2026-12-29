import { expect, test, type Locator } from '@playwright/test';

test.use({
  deviceScaleFactor: 1.75,
  viewport: { width: 1400, height: 900 },
});

async function sampleAlignment(field: Locator, duration = 260) {
  return field.evaluate(async (root, duration) => {
    const control = root.querySelector<HTMLElement>('.mp-liquid-field__control')!;
    const material = control.querySelector<SVGSVGElement>('.mp-liquid-field__material')!;
    const actions = control.querySelector<HTMLElement>('.mp-liquid-field__actions')!;
    const action = control.querySelector<HTMLButtonElement>('.mp-liquid-field__action')!;
    const icon = action.querySelector<SVGElement>('svg')!;
    const samples: Array<{
      dx: number;
      dy: number;
      iconX: number;
      iconY: number;
      widthDelta: number;
      heightDelta: number;
      overflow: number;
      hit: boolean;
    }> = [];
    const start = performance.now();
    do {
      await new Promise<number>((resolve) => requestAnimationFrame(resolve));
      // A changing density can briefly turn the tail circle into a pill.
      // Measure the current end cap instead of retaining a detached node.
      const tail = control.querySelector<SVGGraphicsElement>('[data-mp-tail]')!;
      const disk = tail.getBoundingClientRect();
      const button = action.getBoundingClientRect();
      const glyph = icon.getBoundingClientRect();
      const x = button.x + button.width / 2;
      const y = button.y + button.height / 2;
      const paint = material.getBoundingClientRect();
      const targets = actions.getBoundingClientRect();
      // Pressure scales the two axes by different amounts. Compute the
      // horizontal radius of a pill separately from its vertical radius.
      const { width, height } = material.viewBox.baseVal;
      const radiusX = (disk.height * paint.width * height) / (2 * paint.height * width);
      const tailX =
        tail instanceof SVGCircleElement
          ? disk.x + disk.width / 2
          : getComputedStyle(control).direction === 'rtl'
            ? disk.x + radiusX
            : disk.right - radiusX;
      samples.push({
        dx: tailX - x,
        dy: disk.y + disk.height / 2 - y,
        iconX: glyph.x + glyph.width / 2 - x,
        iconY: glyph.y + glyph.height / 2 - y,
        widthDelta: paint.width - targets.width,
        heightDelta: paint.height - targets.height,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        hit: action.contains(document.elementFromPoint(x, y)),
      });
    } while (performance.now() - start < duration);
    return samples;
  }, duration);
}

async function expectAligned(field: Locator) {
  const samples = await sampleAlignment(field);
  expect(samples.length).toBeGreaterThan(1);
  for (const sample of samples) {
    expect(Math.abs(sample.dx)).toBeLessThan(0.3);
    expect(Math.abs(sample.dy)).toBeLessThan(0.3);
    expect(Math.abs(sample.iconX)).toBeLessThan(0.3);
    expect(Math.abs(sample.iconY)).toBeLessThan(0.3);
    expect(Math.abs(sample.widthDelta)).toBeLessThan(0.1);
    expect(Math.abs(sample.heightDelta)).toBeLessThan(0.1);
    expect(sample.overflow).toBeLessThanOrEqual(0);
    expect(sample.hit).toBe(true);
  }
}

for (const [width, feedback, fromCenter] of [
  [1163.97, 0.68, 12],
  [1770, 1.5, 0],
]) {
  test(`a stationary press clears a ${width}px field while dragging away cancels`, async ({ page }) => {
    // Leave only 16px after the field so a jump in the hit area creates detectable overflow.
    await page.setViewportSize({ width: Math.ceil(width) + 40, height: 900 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/checks/compact-input.html');
    await page.locator('main').evaluate(
      (main, { width, feedback }) => {
        main.style.width = main.style.maxWidth = width + 'px';
        main.style.setProperty('--mp-feedback', String(feedback));
      },
      { width, feedback },
    );
    const input = page.getByRole('searchbox', { name: 'Search', exact: true });
    const clear = page.getByRole('button', { name: 'Clear search' });
    const field = input.locator('../..');
    const press = async () => {
      await input.hover();
      await expectAligned(field);
      const button = (await clear.boundingBox())!;
      const x = button.x + button.width / 2 + fromCenter;
      const y = button.y + button.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await expectAligned(field);
      await expect
        .poll(() =>
          clear.evaluate(
            (button, { x, y }) => {
              const rect = button.getBoundingClientRect();
              return (
                rect.right < x && button.matches(':active') && document.elementFromPoint(x, y) === button
              );
            },
            { x, y },
          ),
        )
        .toBe(true);
    };

    await press();
    await page.mouse.move(20, 20);
    await page.mouse.up();
    await expect(input).toHaveValue('Sample');
    await press();
    await page.mouse.up();
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
    await expect(page.getByTestId('edits')).toHaveText('1');
    expect(await page.pageErrors()).toEqual([]);
  });
}

for (const density of ['compact', 'default'] as const) {
  for (const direction of ['ltr', 'rtl'] as const) {
    test(`${density} search keeps its clear disk centered through hover, press and keyboard in ${direction}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto('/checks/compact-input.html');
      await page.locator('main').evaluate((main) => {
        main.style.maxWidth = '1163.97px';
        main.style.width = '1163.97px';
      });
      if (density === 'default') await page.getByRole('button', { name: 'Density' }).click();
      await page.locator('form').evaluate((form, dir) => form.setAttribute('dir', dir), direction);
      const input = page.getByRole('searchbox', { name: 'Search', exact: true });
      const clear = page.getByRole('button', { name: 'Clear search' });
      const field = input.locator('../..');
      const material = input.locator('..').locator('.mp-liquid-field__material');
      await expect(clear).toBeVisible();
      await expect(material).toHaveAttribute('data-mp-progress', '1.000');
      await expect(material).toHaveAttribute(
        'data-mp-action-width',
        density === 'compact' ? '32.00' : '48.00',
      );
      await field.evaluate((node: HTMLElement) => node.style.setProperty('--mp-feedback', '0.68'));
      expect(await page.evaluate(() => window.devicePixelRatio)).toBe(1.75);

      await page.mouse.move(0, 0);
      await expectAligned(field);
      const originalInput = (await input.boundingBox())!;
      const originalClear = (await clear.boundingBox())!;
      expect(originalInput.width).toBeCloseTo(1163.97, 2);
      const x = direction === 'ltr' ? 120 : originalInput.width - 120;
      await input.hover({ position: { x, y: originalInput.height / 2 } });
      await expectAligned(field);
      await expect
        .poll(() => material.evaluate((node) => Math.abs(new DOMMatrix(getComputedStyle(node).transform).a)))
        .toBeGreaterThan(1.003);
      const hoverClear = (await clear.boundingBox())!;
      const hoverShift = (originalInput.width / 2 - originalClear.width / 2) * 0.008 * 0.68;
      expect(
        Math.abs(hoverClear.x + hoverClear.width / 2 - originalClear.x - originalClear.width / 2),
      ).toBeCloseTo(hoverShift, 1);
      expect(hoverClear.width / originalClear.width).toBeCloseTo(1 + 0.008 * 0.68, 3);

      await clear.hover();
      await expectAligned(field);
      const beforePress = (await clear.boundingBox())!;
      await page.mouse.move(beforePress.x + beforePress.width / 2, beforePress.y + beforePress.height / 2);
      await page.mouse.down();
      await expectAligned(field);
      await expect
        .poll(() => material.evaluate((node) => Math.abs(new DOMMatrix(getComputedStyle(node).transform).a)))
        .toBeLessThan(0.995);
      expect(await input.boundingBox()).toEqual(originalInput);
      const pressedClear = (await clear.boundingBox())!;
      const pressShift = (originalInput.width / 2 - originalClear.width / 2) * 0.012 * 0.68;
      expect(
        Math.abs(pressedClear.x + pressedClear.width / 2 - originalClear.x - originalClear.width / 2),
      ).toBeCloseTo(pressShift, 1);
      expect(pressedClear.width / originalClear.width).toBeCloseTo(1 - 0.012 * 0.68, 3);
      await page.mouse.up();
      await expect(input).toHaveValue('');
      await expect(input).toBeFocused();

      await input.fill('Example');
      await expect(material).toHaveAttribute('data-mp-progress', '1.000');
      await page.mouse.move(0, 0);
      await page.keyboard.press('Tab');
      await expect(clear).toBeFocused();
      await expectAligned(field);
      await page.keyboard.press('Enter');
      await expect(input).toHaveValue('');
      await expect(input).toBeFocused();

      await page.emulateMedia({ reducedMotion: 'reduce' });
      await input.fill('Example');
      await expect(material).toHaveAttribute('data-mp-progress', '1.000');
      await clear.hover();
      await expectAligned(field);
      expect(
        await material.evaluate((node) => Math.abs(new DOMMatrix(getComputedStyle(node).transform).a)),
      ).toBeCloseTo(1, 4);
      await page.mouse.down();
      await expectAligned(field);
      expect(
        await material.evaluate((node) => Math.abs(new DOMMatrix(getComputedStyle(node).transform).a)),
      ).toBeCloseTo(1, 4);
      await page.mouse.up();
      await expect(input).toHaveValue('');
      await expect(input).toBeFocused();
      expect(await page.pageErrors()).toEqual([]);
    });
  }
}
