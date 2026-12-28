import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.use({ hasTouch: true });
test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('keyboard, point identity across views, missing values and table alternative', async ({ page }) => {
  await page.goto('/checks/chart-production.html');
  const chart = page.getByTestId('line');
  const inspect = chart.getByRole('slider', { name: 'Activity trend' });
  await expect(inspect).toHaveAttribute('aria-valuetext', 'Thu, Tasks: 8 tasks');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(inspect).toBeFocused();
  expect(await inspect.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe('none');
  await inspect.press('Home');
  await expect(inspect).toHaveAttribute('aria-valuetext', 'Mon, Tasks: -2 tasks');
  await inspect.press('ArrowRight');
  await expect(inspect).toHaveAttribute('aria-valuetext', 'Tue, Tasks: 0 tasks');
  await inspect.press('ArrowRight');
  await expect(inspect).toHaveAttribute('aria-valuetext', 'Wed, Tasks: No data');
  await page.getByRole('button', { name: 'Change view' }).click();
  await expect(inspect).toHaveAttribute('aria-valuetext', 'Wed, Tasks: No data');
  await page.getByRole('button', { name: 'Reverse points' }).click();
  await expect(inspect).toHaveAttribute('aria-valuetext', 'Wed, Tasks: No data');
  await chart.getByText('Data table', { exact: true }).click();
  const table = chart.getByRole('table', { name: 'Activity trend' });
  await expect(table.getByRole('row', { name: 'Tue 0 tasks' })).toBeVisible();
  await expect(table.getByRole('row', { name: 'Wed No data' })).toBeVisible();
  await expect(page.getByTestId('empty')).toContainText('No data to display');
});

test('mouse and touch inspect points, and pointer cancellation restores the previous point', async ({
  page,
}) => {
  await page.goto('/checks/chart-production.html');
  const inspect = page.getByTestId('line').getByRole('slider');
  const box = (await inspect.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.13, box.y + 30);
  await expect(inspect).toHaveAttribute('aria-valuetext', 'Mon, Tasks: -2 tasks');
  await page.touchscreen.tap(box.x + box.width * 0.88, box.y + 35);
  await expect(inspect).toHaveAttribute('aria-valuetext', 'Thu, Tasks: 8 tasks');
  await inspect.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    element.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 47,
        pointerType: 'touch',
        button: 0,
        clientX: rect.left + rect.width * 0.3,
      }),
    );
  });
  await expect(inspect).toHaveAttribute('aria-valuetext', 'Tue, Tasks: 0 tasks');
  await inspect.evaluate((element) => {
    element.dispatchEvent(
      new PointerEvent('pointercancel', { bubbles: true, pointerId: 47, pointerType: 'touch', button: 0 }),
    );
  });
  await expect(inspect).toHaveAttribute('aria-valuetext', 'Thu, Tasks: 8 tasks');
});

test('range sliders update accepted endpoints while a controlled refusal remains unchanged', async ({
  page,
}) => {
  await page.goto('/checks/chart-production.html');
  const sliders = page.getByTestId('bars').locator('.mp-chart-range input');
  await sliders.nth(0).focus();
  await sliders.nth(0).press('ArrowRight');
  await expect(sliders.nth(0)).toHaveAttribute('aria-valuetext', 'Tue');
  await sliders.nth(1).focus();
  await sliders.nth(1).press('ArrowLeft');
  await expect(sliders.nth(1)).toHaveAttribute('aria-valuetext', 'Wed');
  const refused = page.getByTestId('refused').locator('.mp-chart-range input').first();
  await refused.focus();
  await refused.press('ArrowRight');
  await expect(page.getByTestId('proposal')).toHaveText('b-d');
  await expect(refused).toHaveAttribute('aria-valuetext', 'Mon');
  await expect(refused).toHaveValue('0');
});

test('stacked segments, keyboard point selection and range controls remain independent', async ({ page }) => {
  await page.goto('/checks/chart-production.html');
  const chart = page.getByTestId('stacked');
  const groups = chart.locator('.mp-chart-bars');
  const first = groups.nth(0).locator('rect').first();
  const second = groups.nth(1).locator('rect').first();
  const negative = groups.nth(2).locator('rect').first();
  await expect(chart.locator('.mp-chart-bar-segment')).toHaveCount(5);
  expect(await first.getAttribute('x')).toBe(await second.getAttribute('x'));
  expect(await first.getAttribute('x')).toBe(await negative.getAttribute('x'));
  expect(Number(await second.getAttribute('y'))).toBeLessThan(Number(await first.getAttribute('y')));
  const inspect = chart.getByRole('slider', { name: 'Stacked activity' });
  await inspect.focus();
  await inspect.press('Home');
  await inspect.press('Enter');
  await expect(chart.getByRole('status')).toHaveText('Selected: Mon');
  await expect(page.getByTestId('point-actions')).toHaveText('a');
  await expect(inspect).toHaveAttribute('aria-valuetext', /Mon.*Selected/);
  await inspect.press('ArrowRight');
  await expect(inspect).toHaveAttribute('aria-valuetext', /Tue.*Reopened: No data/);
  await expect(chart.getByRole('status')).toHaveText('Selected: Mon');
  await chart.locator('.mp-chart-range input').first().press('ArrowRight');
  await expect(page.getByTestId('point-actions')).toHaveText('a');
  await inspect.focus();
  await inspect.press('Space');
  await expect(page.getByTestId('point-actions')).toHaveText('a,b');
  await expect(chart.getByRole('status')).toHaveText('Selected: Tue');
  await chart.getByText('Data table', { exact: true }).click();
  await chart.getByRole('button', { name: 'Select point: Wed' }).click();
  await expect(page.getByTestId('point-actions')).toHaveText('a,b,c');
  await expect(chart.getByRole('status')).toHaveText('Selected: Wed');
  await expect(chart.getByRole('button', { name: 'Select point: Wed' })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('click and touch select once; scrubbing or cancelling does not select', async ({ page }) => {
  await page.goto('/checks/chart-production.html');
  const chart = page.getByTestId('stacked');
  const inspect = chart.getByRole('slider', { name: 'Stacked activity' });
  await inspect.scrollIntoViewIfNeeded();
  const box = (await inspect.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.click(box.x + box.width * 0.13, y);
  await expect(page.getByTestId('point-actions')).toHaveText('a');
  await page.mouse.move(box.x + box.width * 0.13, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.88, y, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByTestId('point-actions')).toHaveText('a');
  await expect(chart.getByRole('status')).toHaveText('Selected: Mon');
  await page.touchscreen.tap(box.x + box.width * 0.625, y);
  await expect(page.getByTestId('point-actions')).toHaveText('a,c');
  await expect(chart.getByRole('status')).toHaveText('Selected: Wed');
  await inspect.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    element.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 55,
        pointerType: 'touch',
        button: 0,
        clientX: rect.left + rect.width * 0.3,
        clientY: rect.top + 20,
      }),
    );
  });
  await expect(inspect).toHaveAttribute('aria-valuetext', /Tue/);
  await inspect.evaluate((element) =>
    element.dispatchEvent(
      new PointerEvent('pointercancel', { bubbles: true, pointerId: 55, pointerType: 'touch' }),
    ),
  );
  await expect(inspect).toHaveAttribute('aria-valuetext', /Wed.*Selected/);
  await expect(page.getByTestId('point-actions')).toHaveText('a,c');
});

test('controlled refusal, single-point activation and missing-point table actions', async ({ page }) => {
  await page.goto('/checks/chart-production.html');
  const refused = page.getByTestId('refused');
  const inspect = refused.getByRole('slider', { name: 'Fixed range' });
  await inspect.focus();
  await inspect.press('Home');
  await inspect.press('Enter');
  await expect(page.getByTestId('refused-point')).toHaveText('a');
  await expect(refused.getByRole('status')).toHaveText('No point selected');
  await expect(refused.locator('.mp-chart-selected')).toHaveCount(0);
  const single = page.getByTestId('single');
  const button = single.getByRole('button', { name: /Single point: Only/ });
  await button.focus();
  await button.press('Enter');
  await expect(single.getByRole('status')).toHaveText('Selected: Only');
  const empty = page.getByTestId('empty');
  await empty.getByText('Data table', { exact: true }).click();
  await empty.getByRole('button', { name: 'Select point: X' }).click();
  await expect(empty.getByRole('status')).toHaveText('Selected: X');
});

test('a synthetic assistive-technology click activates the current point', async ({ page }) => {
  await page.goto('/checks/chart-production.html');
  const chart = page.getByTestId('stacked');
  await chart.getByRole('slider', { name: 'Stacked activity' }).dispatchEvent('click', { detail: 0 });
  await expect(page.getByTestId('point-actions')).toHaveText('d');
  await expect(chart.getByRole('status')).toHaveText('Selected: Thu');
});

test('drag range previews before committing, sorts endpoints and leaves point selection alone', async ({
  page,
}) => {
  await page.goto('/checks/chart-production.html');
  const chart = page.getByTestId('stacked');
  const plot = chart.getByRole('slider', { name: 'Stacked activity' });
  await expect(plot).toHaveAccessibleDescription(/Drag across the chart/);
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  const y = box.y + box.height / 2;
  const ends = chart.locator('.mp-chart-range input');
  await page.mouse.move(box.x + box.width * 0.13, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.625, y, { steps: 4 });
  await expect(chart.locator('.mp-chart-range-preview')).toBeVisible();
  await expect(chart.locator('.mp-chart-range-preview-label')).toHaveText('Range preview: Mon – Wed');
  await expect(page.getByTestId('range-actions')).toHaveText('');
  await expect(ends.nth(0)).toHaveAttribute('aria-valuetext', 'Mon');
  await expect(ends.nth(1)).toHaveAttribute('aria-valuetext', 'Thu');
  await page.mouse.up();
  await expect(chart.locator('.mp-chart-range-preview')).toHaveCount(0);
  await expect(page.getByTestId('range-actions')).toHaveText('a-c');
  await expect(page.getByTestId('point-actions')).toHaveText('');
  await expect(ends.nth(1)).toHaveAttribute('aria-valuetext', 'Wed');
  await page.mouse.move(box.x + box.width * 0.875, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.375, y, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByTestId('range-actions')).toHaveText('a-c,b-d');
  await expect(ends.nth(0)).toHaveAttribute('aria-valuetext', 'Tue');
  await expect(ends.nth(1)).toHaveAttribute('aria-valuetext', 'Thu');
});

test('drag cancellation and a controlled refusal restore the accepted range', async ({ page }) => {
  await page.goto('/checks/chart-production.html');
  const chart = page.getByTestId('stacked');
  const plot = chart.getByRole('slider', { name: 'Stacked activity' });
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.13, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.625, y, { steps: 4 });
  await expect(chart.locator('.mp-chart-range-preview')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(chart.locator('.mp-chart-range-preview')).toHaveCount(0);
  await page.mouse.up();
  await expect(page.getByTestId('range-actions')).toHaveText('');
  await expect(page.getByTestId('point-actions')).toHaveText('');
  await expect(chart.locator('.mp-chart-range input').nth(1)).toHaveAttribute('aria-valuetext', 'Thu');

  const refused = page.getByTestId('refused');
  const controlled = refused.getByRole('slider', { name: 'Fixed range' });
  await controlled.scrollIntoViewIfNeeded();
  const r = (await controlled.boundingBox())!;
  await page.mouse.move(r.x + r.width * 0.13, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width * 0.375, r.y + r.height / 2, { steps: 4 });
  await expect(refused.locator('.mp-chart-range-preview')).toBeVisible();
  await page.mouse.up();
  await expect(page.getByTestId('proposal')).toHaveText('a-b');
  await expect(refused.locator('.mp-chart-range-preview')).toHaveCount(0);
  await expect(refused.locator('.mp-chart-range input').nth(1)).toHaveAttribute('aria-valuetext', 'Thu');
  await expect(page.getByTestId('refused-point')).toHaveText('none');
});

test('default charts keep scrubbing separate and single points do not gain range controls', async ({
  page,
}) => {
  await page.goto('/checks/chart-production.html');
  const chart = page.getByTestId('bars');
  const plot = chart.getByRole('slider', { name: 'Activity buckets' });
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.13, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.625, box.y + 30, { steps: 4 });
  await page.mouse.up();
  await expect(chart.locator('.mp-chart-range-preview')).toHaveCount(0);
  await expect(chart.locator('.mp-chart-range input').nth(1)).toHaveAttribute('aria-valuetext', 'Thu');
  const single = page.getByTestId('single');
  await expect(single.locator('.mp-chart-range input')).toHaveCount(0);
  await single.getByRole('button', { name: /Single point: Only/ }).click();
  await expect(single.getByRole('status')).toHaveText('Selected: Only');
});

test('removing data during a drag cancels the preview and does not strand the next gesture', async ({
  page,
}) => {
  await page.goto('/checks/chart-production.html');
  const chart = page.getByTestId('stacked');
  const plot = chart.getByRole('slider', { name: 'Stacked activity' });
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.13, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.625, box.y + 30, { steps: 4 });
  await expect(chart.locator('.mp-chart-range-preview')).toBeVisible();
  await page
    .getByRole('button', { name: 'Remove live data' })
    .evaluate((element: HTMLButtonElement) => element.click());
  await expect(chart).toContainText('No data to display');
  await page.mouse.up();
  await expect(page.getByTestId('range-actions')).toHaveText('');
  await page
    .getByRole('button', { name: 'Restore live data' })
    .evaluate((element: HTMLButtonElement) => element.click());
  const restored = chart.getByRole('slider', { name: 'Stacked activity' });
  await restored.focus();
  await restored.press('Home');
  await restored.press('Enter');
  await expect(page.getByTestId('point-actions')).toHaveText('a');
});

test('a cancelled touch drag never commits and vertical movement remains scrollable', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 360, height: 600 });
  await page.goto('/checks/chart-production.html');
  const chart = page.getByTestId('stacked');
  const plot = chart.getByRole('slider', { name: 'Stacked activity' });
  await plot.scrollIntoViewIfNeeded();
  expect(await plot.evaluate((element) => getComputedStyle(element).touchAction)).toContain('pan-y');
  await plot.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    element.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerId: 77,
        pointerType: 'touch',
        button: 0,
        clientX: rect.left + rect.width * 0.13,
        clientY: rect.top + 30,
      }),
    );
    element.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerId: 77,
        pointerType: 'touch',
        clientX: rect.left + rect.width * 0.625,
        clientY: rect.top + 30,
      }),
    );
  });
  await expect(chart.locator('.mp-chart-range-preview')).toBeVisible();
  await plot.evaluate((element) =>
    element.dispatchEvent(
      new PointerEvent('pointercancel', { bubbles: true, pointerId: 77, pointerType: 'touch' }),
    ),
  );
  await expect(chart.locator('.mp-chart-range-preview')).toHaveCount(0);
  await expect(page.getByTestId('range-actions')).toHaveText('');
  await expect(page.getByTestId('point-actions')).toHaveText('');
  if (browserName !== 'chromium') return;
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  const before = await page.evaluate(() => window.scrollY);
  const client = await page.context().newCDPSession(page);
  const x = box.x + box.width / 2;
  const y = box.y + box.height * 0.75;
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let index = 1; index <= 5; index++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y - index * 18 }],
    });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
  await expect(page.getByTestId('range-actions')).toHaveText('');
  await client.detach();
});

test('a horizontal touch drag commits the range without selecting a point', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP provides trusted touch gestures in Chromium');
  await page.setViewportSize({ width: 360, height: 600 });
  await page.goto('/checks/chart-production.html');
  const chart = page.getByTestId('stacked');
  const plot = chart.getByRole('slider', { name: 'Stacked activity' });
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const y = box.y + box.height / 2;
  const start = box.x + box.width * 0.13;
  const end = box.x + box.width * 0.625;
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: start, y }] });
  for (let index = 1; index <= 4; index++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: start + ((end - start) * index) / 4, y }],
    });
  }
  await expect(chart.locator('.mp-chart-range-preview')).toBeVisible();
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.getByTestId('range-actions')).toHaveText('a-c');
  await expect(page.getByTestId('point-actions')).toHaveText('');
  await client.detach();
});

test('rounded bars and the data disclosure preserve focus in forced colors', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/checks/chart-production.html');
  const regular = page.getByTestId('bars');
  expect(Number(await regular.locator('.mp-chart-bars rect').first().getAttribute('rx'))).toBeGreaterThan(0);
  const chart = page.getByTestId('stacked');
  expect(Number(await chart.locator('clipPath rect').first().getAttribute('rx'))).toBeGreaterThan(0);
  await expect(chart.locator('.mp-chart-bar-segment').first()).toHaveAttribute(
    'clip-path',
    /url\(#mp-chart-stack-/,
  );
  const plot = chart.getByRole('slider', { name: 'Stacked activity' });
  await plot.focus();
  await plot.press('Home');
  await plot.press('Enter');
  const selected = chart.locator('.mp-chart-selected');
  await expect(selected).toBeVisible();
  expect(await selected.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe('solid');
  const summary = chart.getByText('Data table', { exact: true });
  expect(await summary.evaluate((element) => getComputedStyle(element).listStyleType)).toBe('none');
  await summary.focus();
  await summary.press('Enter');
  await expect(chart.getByRole('table')).toBeVisible();
});

test('stacked chart and its expanded table meet automated accessibility checks', async ({ page }) => {
  await page.goto('/checks/chart-production.html');
  await page.getByTestId('stacked').getByText('Data table', { exact: true }).click();
  const report = await new AxeBuilder({ page })
    .include('[data-testid="stacked"]')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(report.violations).toEqual([]);
});

for (const theme of ['light', 'dark']) {
  test(`${theme} mode and reduced motion stay usable at 320px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
    await page.goto('/checks/chart-production.html');
    await page
      .locator('html')
      .evaluate((element, value) => element.setAttribute('data-mp-theme', value), theme);
    const inspect = page.getByTestId('line').getByRole('slider');
    await inspect.focus();
    await inspect.press('Home');
    await expect(inspect).toHaveAttribute('aria-valuenow', '1');
    const indicator = inspect.locator('.mp-chart-indicator');
    await expect(indicator).toHaveAttribute('x1', '131');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(overflow).toBe(false);
    await expect(inspect).toBeVisible();
    await page.getByTestId('bars').getByText('Data table').click();
    await expect(page.getByTestId('bars').getByRole('table')).toBeVisible();
    const stacked = page.getByTestId('stacked').getByRole('slider', { name: 'Stacked activity' });
    await stacked.focus();
    await stacked.press('Home');
    await stacked.press('Enter');
    const selected = page.getByTestId('stacked').locator('.mp-chart-selected');
    await expect(selected).toBeVisible();
    await expect(page.getByTestId('stacked').locator('.mp-chart-selected-mark')).toBeVisible();
    await page.getByTestId('stacked').screenshot({ path: testInfo.outputPath('chart.png') });
  });
}
