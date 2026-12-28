import { expect, test, type Locator } from '@playwright/test';

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

async function screenPoint(lab: Locator, x: number, y = 79) {
  return lab.evaluate(
    (element: SVGSVGElement, point) => {
      const matrix = element.getScreenCTM();
      if (!matrix) throw new Error('The field has no screen transform');
      const result = new DOMPoint(point.x, point.y).matrixTransform(matrix);
      return { x: result.x, y: result.y };
    },
    { x, y },
  );
}

async function expectOneCircle(lab: Locator, renderer: 'geometry' | 'filter') {
  const circles = lab.locator(renderer === 'geometry' ? '[data-mp-fusion] > circle' : 'g[filter] > circle');
  await expect
    .poll(
      async () => {
        if ((await circles.count()) !== 1) return Infinity;
        return Math.abs(Number(await circles.first().getAttribute('cx')) - 181.5);
      },
      { timeout: 10000 },
    )
    .toBeLessThan(0.01);
  await expect(circles).toHaveCount(1);
  await expect(circles.first()).toHaveAttribute('r', '52');
  await expect(lab.locator('[data-mp-fusion-grip]')).toHaveCount(1);
  await expect(lab.locator('[data-mp-bridge]')).toHaveCount(0);
}

test('slider and keyboard reach a single circle at zero, with accurate guidance', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  const lab = page.getByTestId('lab');
  const slider = page.getByRole('slider', { name: 'Distance', exact: true });
  await expect(slider).toHaveAttribute('min', '0');
  await expect(lab).toHaveAttribute('aria-valuemin', '0');
  await slider.press('Home');
  await expect(slider).toHaveValue('0');
  await expect(lab).toHaveAttribute('aria-valuenow', '0');
  await expectOneCircle(lab, 'geometry');
  await expect(page.locator('.lab-status')).toContainText('Fully merged');
  await expect(lab.locator('.mp-fusion-field__orbits circle')).toHaveCount(1);
  await expect(lab.locator('.mp-fusion-field__orbits path')).toHaveCount(0);
  await page.locator('.stage').screenshot({ path: testInfo.outputPath('geometry-zero.png') });

  await page.getByRole('button', { name: 'Hide fields' }).click();
  await expect(lab.locator('.mp-fusion-field__orbits')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show fields' }).click();
  await expect(lab.locator('.mp-fusion-field__orbits circle')).toHaveCount(1);
  await lab.focus();
  await lab.press('End');
  await expect(lab).toHaveAttribute('aria-valuenow', '215');
  await lab.press('Home');
  await expect(lab).toHaveAttribute('aria-valuenow', '0');
  await lab.press('Shift+ArrowRight');
  await expect(lab).toHaveAttribute('aria-valuenow', '10');
  await lab.press('Home');
  await expectOneCircle(lab, 'geometry');
});

test('filter and geometry both remain circular throughout containment', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const lab = page.getByTestId('lab');
  const slider = page.getByRole('slider', { name: 'Distance', exact: true });
  await slider.press('Home');
  await expectOneCircle(lab, 'geometry');
  await page.getByRole('radio', { name: 'Filter' }).click();
  await expectOneCircle(lab, 'filter');
  await expect(lab.locator('g[filter] .mp-icon')).toHaveCount(0);
  await expect(page.locator('.lab-status')).toContainText('Fully merged');
  await page.locator('.stage').screenshot({ path: testInfo.outputPath('filter-zero.png') });
  for (let index = 0; index < 9; index++) await slider.press('ArrowRight');
  await expect(lab).toHaveAttribute('aria-valuenow', '9');
  await expect(lab.locator('g[filter] > circle')).toHaveCount(1);
  await expect(lab.locator('[data-mp-fusion-grip]')).toHaveCount(1);
  await slider.press('ArrowRight');
  await expect(lab).toHaveAttribute('aria-valuenow', '10');
  await expect(lab.locator('g[filter] > circle')).toHaveCount(2);
  const opacity = Number(await lab.locator('g[filter] > circle').last().getAttribute('opacity'));
  expect(opacity).toBeGreaterThan(0);
  expect(opacity).toBeLessThan(1);
  await page.getByRole('radio', { name: 'Geometry' }).click();
  await expect(lab.locator('[data-mp-bridge]')).toHaveCount(1);
  await expect(lab.locator('[data-mp-fusion] > circle')).toHaveCount(2);
});

test('zero remains a single circle at extreme filter settings', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const lab = page.getByTestId('lab');
  await page.getByRole('slider', { name: 'Distance', exact: true }).press('Home');
  await page.getByRole('radio', { name: 'Filter' }).click();
  const spread = page.getByRole('slider', { name: 'Filter spread' });
  const blur = page.getByRole('slider', { name: 'Fusion blur' });
  for (const spreadKey of ['Home', 'End']) {
    await spread.press(spreadKey);
    for (const blurKey of ['Home', 'End']) {
      await blur.press(blurKey);
      await expectOneCircle(lab, 'filter');
    }
  }
  await page.locator('.stage').screenshot({ path: testInfo.outputPath('filter-maximum-zero.png') });
});

test('clicking while the zero target is settling keeps it at zero', async ({ page }) => {
  await page.goto('/');
  const lab = page.getByTestId('lab');
  await page.getByRole('slider', { name: 'Stiffness' }).press('Home');
  await page.getByRole('slider', { name: 'Damping' }).press('End');
  await page.getByRole('slider', { name: 'Distance', exact: true }).press('Home');
  const body = lab.locator('[data-mp-fusion] > circle').first();
  await expect
    .poll(async () => 2 * (181.5 - Number(await body.getAttribute('cx'))), {
      intervals: [30],
      timeout: 8000,
    })
    .toBeLessThan(8);
  const point = await screenPoint(lab, 181.5);
  await page.mouse.click(point.x, point.y);
  await expect(lab).toHaveAttribute('aria-valuenow', '0');
  await expectOneCircle(lab, 'geometry');
});

test('a merged grip can be pulled left or right, return to zero and cancel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const lab = page.getByTestId('lab');
  await lab.scrollIntoViewIfNeeded();
  const right = await screenPoint(lab, 232.5);
  const center = await screenPoint(lab, 181.5);
  await page.mouse.move(right.x, right.y);
  await page.mouse.down();
  await page.mouse.move(center.x, center.y, { steps: 8 });
  await page.mouse.up();
  await expect(lab).toHaveAttribute('aria-valuenow', '0');
  await expectOneCircle(lab, 'geometry');
  for (const direction of [1, -1]) {
    const start = await screenPoint(lab, 181.5);
    const end = await screenPoint(lab, 181.5 + direction * 30);
    const near = await screenPoint(lab, 181.5 + direction * 3);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(near.x, near.y);
    await expect(lab).toHaveAttribute('aria-valuenow', '6');
    const gripX = Number(
      (await lab.locator('[data-mp-fusion-grip]').first().getAttribute('transform'))!.match(
        /translate\(([-\d.]+)/,
      )![1],
    );
    expect(direction * (gripX - 181.5)).toBeGreaterThan(0);
    await page.mouse.move(end.x, end.y, { steps: 6 });
    await page.mouse.up();
    await expect(lab).toHaveAttribute('aria-valuenow', '60');
    await expect(lab.locator('[data-mp-fusion-grip]')).toHaveCount(2);
    await lab.press('Home');
    await expectOneCircle(lab, 'geometry');
  }
  const start = await screenPoint(lab, 181.5);
  const end = await screenPoint(lab, 203);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 4 });
  await expect(lab).not.toHaveAttribute('aria-valuenow', '0');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(lab).toHaveAttribute('aria-valuenow', '0');
  await expectOneCircle(lab, 'geometry');
});

test('replay returns to zero, interruption cancels the timer, and reset works with reduced motion', async ({
  page,
}) => {
  await page.goto('/');
  const lab = page.getByTestId('lab');
  const slider = page.getByRole('slider', { name: 'Distance', exact: true });
  const stage = page.locator('.stage');
  await slider.press('Home');
  await expectOneCircle(lab, 'geometry');
  await stage.getByRole('button', { name: 'Replay' }).click();
  await expect(lab).toHaveAttribute('aria-valuenow', '195');
  await expect(lab).toHaveAttribute('aria-valuenow', '0', { timeout: 3000 });
  await expectOneCircle(lab, 'geometry');
  await stage.getByRole('button', { name: 'Replay' }).click();
  await lab.press('Home');
  await page.waitForTimeout(700);
  await expect(lab).toHaveAttribute('aria-valuenow', '0');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(lab).toHaveAttribute('aria-valuenow', '102');
  await page.getByRole('switch', { name: 'Reduce motion' }).click();
  await slider.press('Home');
  await expectOneCircle(lab, 'geometry');
  await stage.getByRole('button', { name: 'Step' }).click();
  await expect(lab).toHaveAttribute('aria-valuenow', '195');
  await page.waitForTimeout(700);
  await expect(lab).toHaveAttribute('aria-valuenow', '195');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(lab).toHaveAttribute('aria-valuenow', '102');
});

test('320px touch separates the merged circle and permits vertical scrolling', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'CDP provides trusted touch gestures in Chromium');
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const lab = page.getByTestId('lab');
  await lab.scrollIntoViewIfNeeded();
  const client = await page.context().newCDPSession(page);
  const beforeCancel = await screenPoint(lab, 232.5);
  const mergedPosition = await screenPoint(lab, 181.5);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [beforeCancel] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [mergedPosition] });
  await expect(lab).toHaveAttribute('aria-valuenow', '0');
  await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await expect(lab).toHaveAttribute('aria-valuenow', '102');
  await lab.press('Home');
  await expectOneCircle(lab, 'geometry');
  expect(await lab.evaluate((node) => getComputedStyle(node).touchAction)).toContain('pan-y');
  const start = await screenPoint(lab, 181.5);
  const end = await screenPoint(lab, 211.5);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
  for (let step = 1; step <= 5; step++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: start.x + ((end.x - start.x) * step) / 5, y: start.y }],
    });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(lab).toHaveAttribute('aria-valuenow', '60');
  await lab.press('Home');
  await expectOneCircle(lab, 'geometry');
  const cancelledStart = await screenPoint(lab, 181.5);
  const cancelledEnd = await screenPoint(lab, 211.5);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [cancelledStart] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [cancelledEnd] });
  await expect(lab).toHaveAttribute('aria-valuenow', '60');
  await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await expect(lab).toHaveAttribute('aria-valuenow', '0');
  await expectOneCircle(lab, 'geometry');
  const leftStart = await screenPoint(lab, 181.5);
  const leftEnd = await screenPoint(lab, 151.5);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [leftStart] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [leftEnd] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(lab).toHaveAttribute('aria-valuenow', '60');
  await lab.press('Home');
  await expectOneCircle(lab, 'geometry');
  const before = await page.evaluate(() => scrollY);
  const vertical = await screenPoint(lab, 181.5);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [vertical] });
  for (let step = 1; step <= 5; step++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: vertical.x, y: vertical.y - 18 * step }],
    });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before);
  await expect(lab).toHaveAttribute('aria-valuenow', '0');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await client.detach();
});

test('the single circle remains clear in the dark theme with reduced motion', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('/');
  const lab = page.getByTestId('lab');
  await page.getByRole('slider', { name: 'Distance', exact: true }).press('Home');
  await expectOneCircle(lab, 'geometry');
  await expect(page.locator('html')).toHaveAttribute('data-mp-theme', 'dark');
  await page.locator('.stage').screenshot({ path: testInfo.outputPath('geometry-zero-dark.png') });
  await page.getByRole('radio', { name: 'Filter' }).click();
  await expectOneCircle(lab, 'filter');
  await page.locator('.stage').screenshot({ path: testInfo.outputPath('filter-zero-dark.png') });
});

test('the interactive example also opts into zero without changing the default contract', async ({
  page,
}) => {
  await page.goto('/#/components/FusionPair/interactive');
  const demo = page.locator('[data-example="FusionField"]');
  const lab = demo.getByRole('slider', { name: 'Drag the circles' });
  const slider = demo.getByRole('slider', { name: 'Distance', exact: true });
  await expect(lab).toHaveAttribute('aria-valuemin', '0');
  await slider.press('Home');
  await expect(lab).toHaveAttribute('aria-valuenow', '0');
  await expectOneCircle(lab, 'geometry');
});
