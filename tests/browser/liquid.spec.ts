import { expect, test, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.use({ reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/liquid.html');
  expect(response?.ok()).toBe(true);
  // Browser engines assign different pointer IDs to their primary mouse.
  await page.evaluate(() => {
    document.addEventListener(
      'pointerdown',
      (e) => {
        document.documentElement.dataset.testPointer = String(e.pointerId);
      },
      true,
    );
  });
});

async function mouseId(page: Page) {
  const id = await page.locator('html').getAttribute('data-test-pointer');
  expect(id).not.toBeNull();
  return Number(id);
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

async function bounds(locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  const rect = await locator.boundingBox();
  if (!rect) throw new Error('Control is not measurable');
  return rect;
}

async function moveByPointer(page: Page, drag: Locator, x: number, y: number) {
  const rect = await bounds(drag);
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 5 });
}

async function frames(page: Page) {
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
}

test('slider supports keyboard, snap, form submission and cancelled pointer gestures', async ({ page }) => {
  const slider = page.getByRole('slider', { name: 'Level' });
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveValue('41');
  await expect(slider).toHaveAttribute('aria-valuetext', '41%');
  await expect(page.getByTestId('committed')).toHaveText('41');
  await page.keyboard.press('Home');
  await expect(slider).toHaveValue('0');
  await expect(page.getByTestId('commits')).toHaveText('2');

  const track = page.locator('#slider-form .mp-liquid-slider-control');
  let rect = await bounds(track);
  await page.mouse.click(rect.x + rect.width * 0.94, rect.y + rect.height / 2);
  await expect(slider).toHaveValue('100');
  await expect(page.getByTestId('committed')).toHaveText('100');
  await expect(page.locator('#slider-form .mp-liquid-slider-art path').first()).toHaveAttribute('d', /A/);
  expect(
    await page
      .locator('#slider-form')
      .evaluate((form) => Object.fromEntries(new FormData(form as HTMLFormElement))),
  ).toEqual({ level: '100' });

  await slider.focus();
  await page.keyboard.press('Home');
  const commitsBeforeCancel = await page.getByTestId('commits').textContent();
  rect = await bounds(track);
  await page.mouse.move(rect.x + rect.width * 0.2, rect.y + rect.height / 2);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * 0.65, rect.y + rect.height / 2, { steps: 5 });
  await expect(slider).not.toHaveValue('0');
  await track.dispatchEvent('pointercancel', {
    pointerId: await mouseId(page),
    pointerType: 'mouse',
    bubbles: true,
  });
  await page.mouse.up();
  await expect(slider).toHaveValue('0');
  await expect(page.getByTestId('commits')).toHaveText(commitsBeforeCancel!);
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('committed')).toHaveText('1');
});

test('native reset restores an uncontrolled slider and keeps a controlled value', async ({ page }) => {
  const volume = page.getByRole('slider', { name: 'Volume', exact: true });
  await volume.focus();
  await page.keyboard.press('End');
  await expect(volume).toHaveValue('100');
  await expect(page.getByTestId('volume-changes')).toHaveText('1');
  await expect(page.getByTestId('volume-commits')).toHaveText('1');
  const reset = await page.locator('#uncontrolled-slider-form').evaluate((node) => {
    const form = node as HTMLFormElement;
    form.reset();
    return Object.fromEntries(new FormData(form).entries());
  });
  expect(reset).toEqual({ volume: '35' });
  await expect(volume).toHaveValue('35');
  await expect(page.locator('#uncontrolled-slider-form .mp-liquid-slider-value')).toHaveText('35');
  await expect(page.getByTestId('volume-changes')).toHaveText('1');
  await expect(page.getByTestId('volume-commits')).toHaveText('1');

  await volume.focus();
  await page.keyboard.press('End');
  const canceled = await page.locator('#uncontrolled-slider-form').evaluate((node) => {
    const form = node as HTMLFormElement;
    form.addEventListener('reset', (event) => event.preventDefault(), { once: true });
    form.reset();
    return Object.fromEntries(new FormData(form).entries());
  });
  expect(canceled).toEqual({ volume: '100' });
  await expect(volume).toHaveValue('100');
  await expect(page.locator('#uncontrolled-slider-form .mp-liquid-slider-value')).toHaveText('100');
  await expect(page.getByTestId('volume-changes')).toHaveText('2');
  await expect(page.getByTestId('volume-commits')).toHaveText('2');

  const level = page.getByRole('slider', { name: 'Level' });
  await level.focus();
  await page.keyboard.press('End');
  const controlled = await page.locator('#slider-form').evaluate((node) => {
    const form = node as HTMLFormElement;
    form.reset();
    return Object.fromEntries(new FormData(form).entries());
  });
  expect(controlled).toEqual({ level: '100' });
  await expect(level).toHaveValue('100');
});

test('draggable previews without committing, supports keyboard and respects controlled state', async ({
  page,
}) => {
  const area = page.getByRole('region', { name: 'Attach item' });
  const item = area.locator('.mp-liquid-drag-hit');
  await expect(item).toHaveAccessibleName('Attach Item to Group');
  const status = area.locator('.mp-liquid-drag-status');
  await item.focus();
  for (let i = 0; i < 20; i++) await page.keyboard.press('Shift+ArrowRight');
  await expect(status).toContainText('Release or press Enter');
  await expect(page.getByTestId('attached')).toHaveText('false');
  await expect(page.getByTestId('changes')).toHaveText('0');
  await page.keyboard.press('Escape');
  await expect(status).toContainText('separate');
  for (let i = 0; i < 20; i++) await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('attached')).toHaveText('true');
  await expect(page.getByTestId('changes')).toHaveText('1');
  await expect(item).toHaveAccessibleName('Detach Item from Group');

  const refusedArea = page.getByRole('region', { name: 'Rejected attachment' });
  const refused = refusedArea.locator('.mp-liquid-drag-hit');
  await refused.focus();
  for (let i = 0; i < 20; i++) await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('rejected')).toHaveText('1');
  await expect(refusedArea.locator('.mp-liquid-drag-status')).toContainText('separate');
});

test('pointer cancellation preserves the previous attachment and release commits', async ({ page }) => {
  const area = page.getByRole('region', { name: 'Attach item' });
  const drag = area.locator('.mp-liquid-drag-hit');
  const drawing = area.locator('.mp-liquid-drag-area');
  const rect = await bounds(drawing);
  await moveByPointer(page, drag, rect.x + rect.width - 64, rect.y + 68);
  await expect(area.locator('.mp-liquid-drag-status')).toContainText('Release or press Enter');
  const primaryId = await mouseId(page);
  await drag.dispatchEvent('pointercancel', {
    pointerId: primaryId + 1,
    pointerType: 'touch',
    bubbles: true,
  });
  await expect(area.locator('.mp-liquid-drag-status')).toContainText('Release or press Enter');
  await drag.dispatchEvent('pointercancel', { pointerId: primaryId, pointerType: 'mouse', bubbles: true });
  await page.mouse.up();
  await expect(page.getByTestId('attached')).toHaveText('false');
  await expect(page.getByTestId('changes')).toHaveText('0');
  await drag.click();
  await expect(page.getByTestId('attached')).toHaveText('true');
  await expect(page.getByTestId('changes')).toHaveText('1');
  await drag.click();
  await expect(page.getByTestId('attached')).toHaveText('false');
  await expect(page.getByTestId('changes')).toHaveText('2');
  await moveByPointer(page, drag, rect.x + rect.width - 64, rect.y + 68);
  await page.mouse.up();
  await expect(page.getByTestId('attached')).toHaveText('true');
  await expect(page.getByTestId('changes')).toHaveText('3');
});

test('the visible item supports click and keyboard toggling with localized labels', async ({ page }) => {
  const area = page.getByRole('region', { name: 'Attach item' });
  const item = area.locator('.mp-liquid-drag-hit');
  await item.click();
  await expect(page.getByTestId('attached')).toHaveText('true');
  await expect(page.getByTestId('changes')).toHaveText('1');
  await expect(item).toHaveAccessibleName('Detach Item from Group');
  await item.click();
  await expect(page.getByTestId('attached')).toHaveText('false');
  await expect(page.getByTestId('changes')).toHaveText('2');
  await item.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('attached')).toHaveText('true');
  await expect(page.getByTestId('changes')).toHaveText('3');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('attached')).toHaveText('false');
  await expect(page.getByTestId('changes')).toHaveText('4');

  const refusedArea = page.getByRole('region', { name: 'Rejected attachment' });
  const refused = refusedArea.locator('.mp-liquid-drag-hit');
  await refused.click();
  await expect(page.getByTestId('rejected')).toHaveText('1');
  await expect(refused).toHaveAccessibleName('Attach Rejected item to Group');
  await expect(refusedArea.locator('.mp-liquid-drag-status')).toContainText('separate');

  const localized = page.getByRole('region', { name: 'Localized attachment' });
  const localizedButton = localized.getByRole('button', { name: '将文件加入文件组' });
  await localizedButton.click();
  await expect(localized.getByRole('button', { name: '从文件组移除文件' })).toBeVisible();
  await expect(localized.locator('.mp-liquid-drag-status')).toContainText('文件已加入文件组');
});

test('the infinity marker sets the maximum and honours cancellation and disabled state', async ({ page }) => {
  const slider = page.getByRole('slider', { name: 'Level' });
  const maximum = page.getByRole('button', { name: 'Set Level to maximum' });
  await expect(maximum).toBeVisible();
  await maximum.click();
  await expect(slider).toHaveValue('100');
  await expect(page.getByTestId('committed')).toHaveText('100');
  await expect(page.getByTestId('commits')).toHaveText('1');
  await maximum.click();
  await expect(page.getByTestId('commits')).toHaveText('1');

  await slider.focus();
  await page.keyboard.press('Home');
  const commitsBeforeCancel = await page.getByTestId('commits').textContent();
  const rect = await bounds(maximum);
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  await maximum.dispatchEvent('pointercancel', {
    pointerId: await mouseId(page),
    pointerType: 'mouse',
    bubbles: true,
  });
  await page.mouse.up();
  await expect(slider).toHaveValue('0');
  await expect(page.getByTestId('commits')).toHaveText(commitsBeforeCancel!);
  await maximum.focus();
  await page.keyboard.press('Enter');
  await expect(slider).toHaveValue('100');
  await expect(page.getByRole('button', { name: 'Maximum disabled volume' })).toBeDisabled();
});

test('progress reflects confirmed steps and reduced motion keeps the loader static', async ({ page }) => {
  await expect(page.locator('[aria-current="step"]')).toHaveText('Pending');
  await page.getByRole('button', { name: 'Advance' }).click();
  await expect(page.locator('[aria-current="step"]')).toHaveText('Booking');
  const ball = page.getByRole('status', { name: 'Loading data' }).locator('mask circle').first();
  const initial = await ball.getAttribute('cx');
  await frames(page);
  await expect(ball).toHaveAttribute('cx', initial!);
  const quiet = page.getByRole('status', { name: 'Quiet loader' }).locator('mask circle').first();
  const quietInitial = await quiet.getAttribute('cx');
  await frames(page);
  await expect(quiet).toHaveAttribute('cx', quietInitial!);
});

test('the four components pass a scoped accessibility scan in both themes', async ({ page }) => {
  for (const theme of ['dark', 'light']) {
    await page
      .locator('html')
      .evaluate((element, currentTheme) => element.setAttribute('data-mp-theme', currentTheme), theme);
    const results = await new AxeBuilder({ page })
      .include('.mp-liquid-slider')
      .include('.mp-liquid-drag')
      .include('.mp-liquid-transition')
      .include('.mp-liquid-loader')
      .analyze();
    expect(
      results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })),
    ).toEqual([]);
  }
});

test.describe('motion enabled', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('loader advances, freezes on pause and resumes', async ({ page }) => {
    const loader = page.getByRole('status', { name: 'Loading data' });
    await loader.scrollIntoViewIfNeeded();
    const ball = loader.locator('mask circle').first();
    const initial = await ball.getAttribute('cx');
    await expect.poll(() => ball.getAttribute('cx')).not.toBe(initial);
    await page.getByRole('button', { name: 'Pause loader' }).click();
    const frozen = await ball.getAttribute('cx');
    await frames(page);
    await expect(ball).toHaveAttribute('cx', frozen!);
    await page.getByRole('button', { name: 'Resume loader' }).click();
    await expect.poll(() => ball.getAttribute('cx')).not.toBe(frozen);
  });
});

test.describe('touch input', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('the maximum marker responds to a touch tap', async ({ page }) => {
    const button = page.getByRole('button', { name: 'Set Level to maximum' });
    const rect = await bounds(button);
    await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await expect(page.getByRole('slider', { name: 'Level' })).toHaveValue('100');
    await expect(page.getByTestId('commits')).toHaveText('1');
  });

  test('touch cancellation rolls back slider and draggable previews', async ({ page, browserName }) => {
    test.skip(
      browserName !== 'chromium',
      'The test dispatches touch gestures using the Chromium DevTools Protocol',
    );
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', x?: number, y?: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x === undefined || y === undefined ? [] : [{ x, y }],
      });
    const slider = page.getByRole('slider', { name: 'Level' });
    const control = await bounds(page.locator('#slider-form .mp-liquid-slider-control'));
    const y = control.y + control.height / 2;
    await touch('touchStart', control.x + control.width * 0.4, y);
    await touch('touchMove', control.x + control.width * 0.65, y);
    await touch('touchMove', control.x + control.width * 0.9, y);
    await touch('touchCancel');
    await expect(slider).toHaveValue('40');
    await expect(page.getByTestId('commits')).toHaveText('0');

    const area = page.getByRole('region', { name: 'Attach item' });
    const hit = await bounds(area.getByRole('button', { name: 'Attach Item to Group' }));
    const drawing = await bounds(area.locator('.mp-liquid-drag-area'));
    await touch('touchStart', hit.x + hit.width / 2, hit.y + hit.height / 2);
    await touch('touchMove', drawing.x + drawing.width / 2, drawing.y + 68);
    await touch('touchMove', drawing.x + drawing.width - 64, drawing.y + 68);
    await touch('touchCancel');
    await expect(page.getByTestId('attached')).toHaveText('false');
    await expect(page.getByTestId('changes')).toHaveText('0');

    const tapTarget = area.getByRole('button', { name: 'Attach Item to Group' });
    await tapTarget.scrollIntoViewIfNeeded();
    const tap = await bounds(tapTarget);
    await page.touchscreen.tap(tap.x + tap.width / 2, tap.y + tap.height / 2);
    await expect(page.getByTestId('attached')).toHaveText('true');
    await expect(page.getByTestId('changes')).toHaveText('1');
    const detachTarget = area.getByRole('button', { name: 'Detach Item from Group' });
    const detach = await bounds(detachTarget);
    await page.touchscreen.tap(detach.x + detach.width / 2, detach.y + detach.height / 2);
    await expect(page.getByTestId('attached')).toHaveText('false');
    await expect(page.getByTestId('changes')).toHaveText('2');
    await cdp.detach();
  });
});
