import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';

// The original is also distributed as a standalone, byte-identical document.
// Keep these tests independent of the new React playground.
test.use({ reducedMotion: 'reduce' });

async function svgPoint(svg: Locator, x: number, y: number) {
  await svg.scrollIntoViewIfNeeded();
  return svg.evaluate(
    (element, position) => {
      const canvas = element as SVGSVGElement;
      const point = canvas.createSVGPoint();
      point.x = position.x;
      point.y = position.y;
      const matrix = canvas.getScreenCTM();
      if (!matrix) throw new Error('The SVG is not measurable');
      const screen = point.matrixTransform(matrix);
      return { x: screen.x, y: screen.y };
    },
    { x, y },
  );
}

async function drag(page: Page, svg: Locator, from: [number, number], to: [number, number]) {
  const start = await svgPoint(svg, ...from);
  const end = await svgPoint(svg, ...to);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(Math.round(end.x), Math.round(end.y), { steps: 6 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/original.html');
  expect(response?.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('serves the original document unchanged', async ({ request }) => {
  const response = await request.get('/original.html');
  expect(response.ok()).toBe(true);
  expect(await response.body()).toEqual(await readFile(new URL('../../index.html', import.meta.url)));
});

test('the physics lab switches renderers, responds to keyboard and resets its settings', async ({ page }) => {
  const distance = page.getByRole('slider', { name: 'Metaball distance' });
  const bridge = page.locator('#labBridge');
  const shape = page.locator('#labShape');
  await expect(bridge).toHaveAttribute('d', /A16 16/);

  await page.getByLabel('Fillet radius · 融合弧度').focus();
  await page.keyboard.press('Home');
  await expect(page.locator('#radiusVal')).toHaveText('3 px');
  await expect(bridge).toHaveAttribute('d', /A3 3/);

  await distance.focus();
  await expect(distance).toBeFocused();
  await page.keyboard.press('End');
  await expect(distance).toHaveAttribute('aria-valuenow', '235');
  await expect(page.locator('#labState')).toHaveText('SEPARATE');
  await expect(bridge).toHaveAttribute('d', '');

  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await expect(page.locator('#filterMode')).toHaveAttribute('aria-pressed', 'true');
  await expect(shape).toHaveAttribute('filter', 'url(#goo)');
  await expect(page.locator('#labState')).toHaveText('FILTER MODE · ALPHA THRESHOLD');
  await page.getByRole('button', { name: 'Geometry', exact: true }).click();
  await expect(shape).not.toHaveAttribute('filter');

  await page.getByRole('switch', { name: 'Show attraction field' }).click();
  await expect(page.locator('#labField')).toBeHidden();
  await page.getByRole('button', { name: 'Reset all' }).click();
  await expect(distance).toHaveAttribute('aria-valuenow', '92');
  await expect(page.locator('#radiusVal')).toHaveText('16 px');
  await expect(bridge).toHaveAttribute('d', /A16 16/);
  await expect(page.locator('#labField')).toBeVisible();
});

test('liquid slider supports keyboard, pointer and attraction at the end stop', async ({ page }) => {
  const slider = page.getByRole('slider', { name: 'Effort level' });
  await slider.focus();
  await page.keyboard.press('Home');
  await expect(slider).toHaveAttribute('aria-valuenow', '0');
  await page.keyboard.press('End');
  await expect(slider).toHaveAttribute('aria-valuenow', '100');

  // Aim at the center of the 49% step, away from device pixel rounding boundaries.
  await drag(page, slider, [242, 88], [43 + 199 * 0.49, 88]);
  await expect(slider).toHaveAttribute('aria-valuenow', '49');
  await expect(page.locator('#sliderStatus')).toContainText('49%');
  await drag(page, slider, [140, 88], [230, 88]);
  await expect(slider).toHaveAttribute('aria-valuenow', '100');
  await expect(page.locator('#sliderStatus')).toContainText('snapped');
  await expect(page.locator('#sliderBridge')).toHaveAttribute('d', /A/);
});

test('magnetic button, tabs, menu and popover respond to real input', async ({ page }) => {
  const stage = page.locator('#magStage');
  await stage.scrollIntoViewIfNeeded();
  const bounds = await stage.boundingBox();
  if (!bounds) throw new Error('Magnetic stage is not measurable');
  await page.mouse.move(bounds.x + bounds.width * 0.6, bounds.y + bounds.height * 0.5);
  await expect(page.locator('#magStatus')).toHaveText('Magnetic field active');
  await page.getByRole('button', { name: 'Explore' }).click();
  await expect(page.locator('#magStatus')).toHaveText('Activated 1×');
  await page.locator('#magReset').click();
  await expect(page.locator('#magStatus')).toHaveText('Move your cursor nearby');

  const home = page.getByRole('tab', { name: 'Home' });
  const search = page.getByRole('tab', { name: 'Search' });
  await home.focus();
  await page.keyboard.press('ArrowRight');
  await expect(search).toBeFocused();
  await expect(search).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toHaveText('Search selected');

  const menu = page.getByRole('button', { name: 'Toggle quick actions' });
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'New note' }).click();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#menuStatus')).toHaveText('New note selected');
  await menu.click();
  await menu.press('Escape');
  await expect(menu).toHaveAttribute('aria-expanded', 'false');

  const trigger = page.getByRole('button', { name: 'More filters' });
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  const warning = page.getByRole('checkbox', { name: 'Include warnings' });
  await warning.check();
  await expect(page.locator('#popStatus')).toHaveText('2 filters enabled');
  await warning.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
});

test('dragging previews, commits and cancels without a false attachment', async ({ page }) => {
  const draggable = page.getByRole('group', { name: /Drag item into drop zone/ });
  const status = page.locator('#dragStatus');
  await draggable.focus();
  for (let i = 0; i < 9; i++) await page.keyboard.press('Shift+ArrowRight');
  await expect(status).toHaveText('Release to attach');
  await page.keyboard.press('Enter');
  await expect(status).toHaveText('Attached · item grouped');
  await page.getByRole('button', { name: 'Reset', exact: true }).last().click();
  await expect(status).toHaveText('Drag into the target');

  const start = await svgPoint(draggable, 65, 88);
  const end = await svgPoint(draggable, 220, 88);
  await draggable.evaluate((svg) =>
    svg.addEventListener(
      'pointerdown',
      (event) => {
        svg.setAttribute('data-test-pointer', String((event as PointerEvent).pointerId));
      },
      { once: true },
    ),
  );
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 6 });
  await expect(status).toHaveText('Release to attach');
  const pointerId = Number(await draggable.getAttribute('data-test-pointer'));
  await draggable.dispatchEvent('pointercancel', { pointerId, pointerType: 'mouse', bubbles: true });
  await page.mouse.up();
  await expect(status).toHaveText('Drag into the target');
  await expect(page.locator('#dropIcon')).toHaveAttribute('d', 'M229 88h12M235 82v12');

  await drag(page, draggable, [65, 88], [220, 88]);
  await expect(status).toHaveText('Attached · item grouped');
});

test('loader pauses and task states change only after an explicit step', async ({ page }) => {
  const loader = page.getByRole('button', { name: 'Pause', exact: true });
  await expect(page.locator('#loaderStatus')).toHaveText('Reduced motion · static');
  await loader.click();
  await expect(page.locator('#loaderStatus')).toHaveText('Paused');
  await expect(page.locator('#loaderText')).toHaveText('PAUSED');
  const first = await page.locator('#load0').getAttribute('cx');
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  await expect(page.locator('#load0')).toHaveAttribute('cx', first!);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.locator('#loaderStatus')).toHaveText('Reduced motion · static');

  const status = page.locator('#stateStatus');
  const next = page.getByRole('button', { name: 'Next step' });
  await expect(status).toHaveText('Pending');
  await next.click();
  await expect(status).toHaveText('Validating');
  await expect(page.locator('#stateChecks path')).toHaveCount(1);
  await next.click();
  await expect(status).toHaveText('Booking');
  await next.click();
  await expect(status).toHaveText('Done');
  await page.getByRole('button', { name: 'Restart' }).click();
  await expect(status).toHaveText('Pending');
});

test('both themes remain usable on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('heading', { name: 'LiquidSlider' })).toBeVisible();
});

test.describe('motion enabled', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('loader continues, pauses at its current phase and honors the motion toggle', async ({ page }) => {
    const ball = page.locator('#load0');
    const initial = await ball.getAttribute('cx');
    await expect.poll(() => ball.getAttribute('cx')).not.toBe(initial);
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    const frozen = await ball.getAttribute('cx');
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    await expect(ball).toHaveAttribute('cx', frozen!);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect.poll(() => ball.getAttribute('cx')).not.toBe(frozen);

    const reduce = page.getByRole('switch', { name: 'Reduce motion' });
    await reduce.click();
    await expect(reduce).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#loaderStatus')).toHaveText('Reduced motion · static');
    const reduced = await ball.getAttribute('cx');
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    await expect(ball).toHaveAttribute('cx', reduced!);
  });

  test('tabs and slider settle at the latest keyboard selection', async ({ page }) => {
    const home = page.getByRole('tab', { name: 'Home' });
    await home.focus();
    await page.keyboard.press('End');
    await expect(page.getByRole('tab', { name: 'Profile' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(home).toHaveAttribute('aria-selected', 'true');
    await expect
      .poll(async () => Number(await page.locator('#tabPill').getAttribute('x')))
      .toBeCloseTo(25, 0);

    const slider = page.getByRole('slider', { name: 'Effort level' });
    await slider.focus();
    await page.keyboard.press('Home');
    await page.keyboard.press('End');
    await page.keyboard.press('Home');
    await expect(slider).toHaveAttribute('aria-valuenow', '0');
    await expect
      .poll(async () => Number(await page.locator('#sliderThumb').getAttribute('cx')))
      .toBeCloseTo(43, 0);
  });
});
