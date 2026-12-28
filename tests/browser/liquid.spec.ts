import { expect, test, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.use({ reducedMotion: 'reduce' });

test.beforeEach(async ({ page }) => {
  // Browser engines assign different pointer IDs to their primary mouse.
  // Reinstall on navigation so an active development server can reload safely.
  await page.addInitScript(() => {
    document.addEventListener(
      'pointerdown',
      (e) => {
        document.documentElement.dataset.testPointer = String(e.pointerId);
      },
      true,
    );
  });
  const response = await page.goto('/checks/liquid.html');
  expect(response?.ok()).toBe(true);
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
  await expect(page.locator('#slider-form .mp-liquid-slider-art[data-merged] circle')).toHaveCount(1);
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

test('a controlled slider can reject a maximum request without showing a false snap', async ({ page }) => {
  const section = page.getByRole('region', { name: 'Rejected slider' });
  const slider = section.getByRole('slider', { name: 'Locked value' });
  const maximum = section.getByRole('button', { name: 'Set Locked value to maximum' });
  const pair = section.locator('[data-mp-fusion]');
  await expect(slider).toHaveValue('25');
  await expect(pair).toHaveAttribute('data-mp-fusion', 'apart');
  const x = await pair.locator('circle').first().getAttribute('cx');
  await maximum.click();
  await expect(page.getByTestId('rejected-slider')).toHaveText('1');
  await expect(slider).toHaveValue('25');
  await expect(pair).toHaveAttribute('data-mp-fusion', 'apart');
  await expect(pair.locator('circle').first()).toHaveAttribute('cx', x!);
  await maximum.click();
  await expect(page.getByTestId('rejected-slider')).toHaveText('2');
  await expect(slider).toHaveValue('25');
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
  await expect
    .poll(() =>
      area.locator('.mp-liquid-drag-area').evaluate((node) => getComputedStyle(node, '::after').height),
    )
    .toBe('4px');
  const marker = await area.locator('.mp-liquid-drag-area').evaluate((node) => {
    const ring = getComputedStyle(node, '::after');
    return {
      x: parseFloat(ring.left),
      size: parseFloat(ring.width),
      radius: ring.borderRadius,
      center: parseFloat((node.querySelector('.mp-liquid-drag-hit') as HTMLElement).style.left),
    };
  });
  expect(marker.x).toBeCloseTo(marker.center, 0);
  expect(marker.size).toBeGreaterThan(10);
  expect(marker.size).toBeLessThan(24);
  expect(marker.radius).toBe('999px');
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
  await expect(refusedArea.locator('[data-mp-fusion]')).toHaveAttribute('data-mp-fusion', 'apart');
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

test('the slider shows a reversible attraction preview and keeps the analytic bridge', async ({ page }) => {
  const slider = page.getByRole('slider', { name: 'Level' });
  const form = page.locator('#slider-form');
  const surface = form.locator('.mp-liquid-slider-surface');
  const pair = surface.locator('[data-mp-fusion]');
  const stop = pair.locator('circle').last();
  const shortcut = form.getByRole('button', { name: 'Set Level to maximum' });
  const track = form.locator('.mp-liquid-slider-control');
  await slider.focus();
  await page.keyboard.press('Home');
  await expect(pair).toHaveAttribute('data-mp-fusion', 'apart');
  const rest = Number(await stop.getAttribute('cx'));
  const originalShortcut = await bounds(shortcut);
  const rect = await bounds(track);
  await page.mouse.move(rect.x + rect.width * 0.85, rect.y + rect.height / 2);
  await page.mouse.down();
  await expect(slider).toHaveValue('85');
  expect(Number(await stop.getAttribute('cx'))).toBeLessThan(rest);
  const previewShortcut = await shortcut.boundingBox();
  // Nested percentage positioning can differ by one browser layout subpixel.
  expect(previewShortcut?.x).toBeCloseTo(originalShortcut.x, 1);
  expect(previewShortcut?.width).toBeCloseTo(originalShortcut.width);
  await expect(pair).toHaveAttribute('data-mp-fusion', 'apart');
  await expect(page.getByTestId('committed')).toHaveText('0');
  await track.dispatchEvent('pointercancel', {
    pointerId: await mouseId(page),
    pointerType: 'mouse',
    bubbles: true,
  });
  await page.mouse.up();
  await expect(slider).toHaveValue('0');
  await expect.poll(async () => Number(await stop.getAttribute('cx'))).toBeCloseTo(rest, 2);

  await slider.focus();
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowLeft');
  await expect(pair).toHaveAttribute('data-mp-fusion', 'joined');
  await expect(pair.locator('[data-mp-bridge]')).toHaveAttribute('d', /A/);
  await expect(pair.locator('[data-mp-seam] path[data-mp-bridge][filter]')).toHaveCount(1);
  await page.keyboard.press('ArrowRight');
  await expect(pair.locator('circle')).toHaveCount(1);
  await expect(pair.locator('circle')).toHaveAttribute('r', '17');
  await expect(pair.locator('[data-mp-bridge], [data-mp-seam]')).toHaveCount(0);
  await expect(surface.locator('svg > path')).not.toHaveAttribute('filter');
  await expect.poll(() => surface.evaluate((node) => getComputedStyle(node, '::after').height)).toBe('4px');
  expect(await surface.evaluate((node) => parseFloat(getComputedStyle(node, '::after').width))).toBeCloseTo(
    34 * 0.46,
    1,
  );
});

test('the compact end stop can be grabbed, canceled and dragged back out', async ({ page }) => {
  const form = page.locator('#slider-form');
  const slider = form.getByRole('slider');
  const button = form.getByRole('button', { name: 'Set Level to maximum' });
  const track = form.locator('.mp-liquid-slider-control');
  await button.click();
  const target = await bounds(button);
  const start = target.x + target.width / 2;
  const y = target.y + target.height / 2;
  const range = await bounds(track);
  expect(target.width).toBe(44);
  expect(target.height).toBe(44);
  await expect(form.locator('svg[data-merged] circle')).toHaveCount(1);
  const circle = await form.locator('svg[data-merged] circle').boundingBox();
  expect(circle!.x + circle!.width / 2).toBeCloseTo(start, 1);
  for (const cancel of [true, false]) {
    await page.mouse.move(start, y);
    await page.mouse.down();
    await page.mouse.move(start - range.width / 2, y, { steps: 8 });
    await expect(slider).toHaveValue('50');
    await expect(form.locator('.mp-liquid-slider-art circle')).toHaveCount(2);
    if (cancel) {
      await track.dispatchEvent('pointercancel', {
        pointerId: await mouseId(page),
        pointerType: 'mouse',
        bubbles: true,
      });
    }
    await page.mouse.up();
    await expect(slider).toHaveValue(cancel ? '100' : '50');
    await expect(page.getByTestId('commits')).toHaveText(cancel ? '1' : '2');
  }
});

test('draggable target bends only during preview and returns on cancellation', async ({ page }) => {
  const area = page.getByRole('region', { name: 'Attach item' });
  const hit = area.locator('.mp-liquid-drag-hit');
  const drawing = area.locator('.mp-liquid-drag-area');
  const pair = drawing.locator('[data-mp-fusion]');
  const target = pair.locator('circle').last();
  const rect = await bounds(drawing);
  const restX = Number(await target.getAttribute('cx'));
  const initialHit = await bounds(hit);
  await moveByPointer(page, hit, rect.x + rect.width - 164, rect.y + 68);
  // Both the initial and preview states are apart. Wait for the pointer move
  // to reach the surface before checking its radius and the unchanged target.
  await expect.poll(async () => Number(await target.getAttribute('cx'))).toBeLessThan(restX);
  await expect(pair).toHaveAttribute('data-mp-fusion', 'apart');
  expect(Number(await target.getAttribute('r'))).toBeGreaterThan(28);
  const previewHit = await hit.boundingBox();
  expect(previewHit?.width).toBeCloseTo(initialHit.width);
  expect(previewHit?.height).toBeCloseTo(initialHit.height);
  await expect(page.getByTestId('attached')).toHaveText('false');
  await expect(page.getByTestId('changes')).toHaveText('0');

  await page.mouse.move(rect.x + rect.width - 118, rect.y + 68, { steps: 5 });
  await expect(pair).toHaveAttribute('data-mp-fusion', 'joined');
  await expect(pair.locator('[data-mp-bridge]')).toHaveAttribute('d', /A/);
  await expect(pair.locator('[data-mp-seam] path[data-mp-bridge][filter]')).toHaveCount(1);
  const marks = area.locator('.mp-liquid-drag-art > g:has(> .mp-icon)');
  await expect(marks).not.toHaveAttribute('filter');
  await expect(marks.locator('.mp-icon')).toHaveCount(2);
  await page.mouse.move(rect.x + rect.width - 64, rect.y + 68, { steps: 5 });
  await expect(marks.locator('.lucide-plus')).toHaveAttribute('opacity', '0');
  await expect(page.getByTestId('attached')).toHaveText('false');
  await dragCancel(page, hit);
  await expect(page.getByTestId('attached')).toHaveText('false');
  await expect(page.getByTestId('changes')).toHaveText('0');
  await expect(pair).toHaveAttribute('data-mp-fusion', 'apart');
  await expect.poll(async () => Number(await target.getAttribute('cx'))).toBeCloseTo(restX, 2);
  await expect(target).toHaveAttribute('r', '28');
});

async function dragCancel(page: Page, hit: Locator) {
  await hit.dispatchEvent('pointercancel', {
    pointerId: await mouseId(page),
    pointerType: 'mouse',
    bubbles: true,
  });
  await page.mouse.up();
}

test('zero fusion blur keeps geometric joins and removes the optional soft edge', async ({ page }) => {
  const sharp = page.getByRole('region', { name: 'Sharp fusion' });
  await sharp.getByRole('slider', { name: 'Sharp stop' }).press('ArrowLeft');
  const pair = sharp.locator('.mp-liquid-slider-art [data-mp-fusion]');
  await expect(pair).toHaveAttribute('data-mp-fusion', 'joined');
  await expect(pair.locator('[data-mp-bridge]')).toHaveAttribute('d', /A/);
  await expect(pair.locator('[data-mp-seam]')).toHaveCount(0);
  const filter = page.getByRole('status', { name: 'Sharp loader' }).locator('filter feGaussianBlur');
  await expect(filter.first()).toHaveAttribute('stdDeviation', '4');
  await expect(filter.last()).toHaveAttribute('stdDeviation', '0');
  const normal = page.getByRole('status', { name: 'Loading data' }).locator('filter feGaussianBlur').last();
  await expect(normal).toHaveAttribute('stdDeviation', '0.48');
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

  async function pauseMotion(page: Page) {
    await page.clock.install({ time: 0 });
    await page.goto('/checks/liquid.html');
    await expect(page.locator('#slider-form')).toBeVisible();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
    await page.clock.runFor(700);
  }

  test('an accepted maximum joins two disks, then shrinks the single disk', async ({ page }) => {
    await pauseMotion(page);
    const surface = page.locator('#slider-form .mp-liquid-slider-art');
    await page.locator('#slider-form .mp-liquid-slider-stop').click();
    const frames = [];
    for (let frame = 0; frame < 32; frame++) {
      await page.clock.runFor(16);
      frames.push(
        await surface.evaluate((svg) => {
          const disks = svg.querySelectorAll('circle');
          return {
            bridge: !!svg.querySelector('[data-mp-bridge]'),
            soft: !!svg.querySelector('[data-mp-seam]'),
            count: disks.length,
            r: Number(disks[0]?.getAttribute('r')),
          };
        }),
      );
    }
    const joined = frames.findIndex((f) => f.bridge && f.soft && f.count === 2);
    const round = frames.findIndex((f) => f.count === 1 && f.r > 18);
    expect(joined).toBeGreaterThanOrEqual(0);
    expect(round).toBeGreaterThan(joined);
    expect(frames[round].r).toBeCloseTo(22, 1);
    expect(frames.slice(round).every((frame) => frame.count === 1)).toBe(true);
    await page.clock.runFor(700);
    await expect(surface.locator('circle')).toHaveCount(1);
    await expect(surface.locator('circle')).toHaveAttribute('r', '17');
    await expect(surface.locator('[data-mp-bridge], [data-mp-seam]')).toHaveCount(0);
  });

  test('only a confirmed attachment sends a pulse through the target', async ({ page }) => {
    await pauseMotion(page);
    const region = page.getByRole('region', { name: 'Attach item' });
    const rejected = page.getByRole('region', { name: 'Rejected attachment' });
    const halo = (scope: Locator) => scope.locator('.mp-liquid-drag-art > circle').first();
    const start = Number(await halo(region).getAttribute('r'));
    const button = region.locator('.mp-liquid-drag-hit');
    for (let i = 0; i < 20; i++) await button.press('Shift+ArrowRight');
    await expect(region.locator('.mp-liquid-drag-status')).toContainText('Release or press Enter');
    await page.clock.runFor(168);
    await expect(halo(region)).toHaveAttribute('r', String(start));
    await button.press('Escape');
    await page.clock.runFor(750);
    await rejected.locator('.mp-liquid-drag-hit').press('Enter');
    await expect(page.getByTestId('rejected')).toHaveText('1');
    await button.press('Enter');
    await expect(page.getByTestId('attached')).toHaveText('true');
    await page.clock.runFor(176);
    expect(Number(await halo(region).getAttribute('r'))).toBeLessThan(start - 1);
    await expect(halo(rejected)).toHaveAttribute('r', String(start));
    await page.clock.runFor(128);
    expect(Number(await halo(region).getAttribute('r'))).toBeGreaterThan(start);
    await page.clock.runFor(500);
    await expect(halo(region)).toHaveAttribute('r', String(start));
  });

  test('the slider stop springs toward a preview and settles back after cancellation', async ({ page }) => {
    const form = page.locator('#slider-form');
    const track = form.locator('.mp-liquid-slider-control');
    const stop = form.locator('[data-mp-fusion] circle').last();
    const rect = await bounds(track);
    const rest = Number(await stop.getAttribute('cx'));
    await page.mouse.move(rect.x + rect.width * 0.85, rect.y + rect.height / 2);
    await page.mouse.down();
    await expect.poll(async () => Number(await stop.getAttribute('cx'))).toBeLessThan(rest - 0.2);
    await expect(page.getByTestId('commits')).toHaveText('0');
    await track.dispatchEvent('pointercancel', {
      pointerId: await mouseId(page),
      pointerType: 'mouse',
      bubbles: true,
    });
    await page.mouse.up();
    await expect(page.getByRole('slider', { name: 'Level' })).toHaveValue('40');
    await expect.poll(async () => Number(await stop.getAttribute('cx'))).toBeCloseTo(rest, 1);
    await expect(page.getByTestId('commits')).toHaveText('0');
  });

  test('the loader separates its four particles and gathers them back inside the paint box', async ({
    page,
  }) => {
    const loader = page.getByRole('status', { name: 'Loading data' });
    await loader.scrollIntoViewIfNeeded();
    const data = await loader.evaluate(async (root) => {
      const balls = [...root.querySelectorAll<SVGCircleElement>('mask circle')];
      const separated = new Set<number>(),
        rejoined = new Set<number>();
      let extent = 0;
      const start = performance.now();
      do {
        await new Promise(requestAnimationFrame);
        const [center, ...outer] = balls.map((b) => ({
          x: b.cx.baseVal.value,
          y: b.cy.baseVal.value,
          r: b.r.baseVal.value,
        }));
        outer.forEach((b, i) => {
          const gap = Math.hypot(center.x - b.x, center.y - b.y) - center.r - b.r;
          if (gap > 10) separated.add(i);
          if (gap < 0 && separated.has(i)) rejoined.add(i);
          extent = Math.max(extent, Math.hypot(b.x - 60, b.y - 60) + b.r);
        });
      } while (rejoined.size < 4 && performance.now() - start < 8500);
      return { separated: separated.size, rejoined: rejoined.size, extent };
    });
    expect(data.separated).toBe(4);
    expect(data.rejoined).toBe(4);
    expect(data.extent).toBeLessThan(48);
  });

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
