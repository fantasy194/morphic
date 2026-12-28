import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/compact-switches.html');
  expect(response?.ok()).toBeTruthy();
});

async function metrics(control: Locator) {
  return control.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const track = getComputedStyle(element, '::before');
    const thumb = element.querySelector<HTMLElement>('.mp-switch__thumb');
    if (!thumb) throw new Error('Switch thumb missing');
    const style = getComputedStyle(thumb);
    return {
      targetWidth: rect.width,
      targetHeight: rect.height,
      trackWidth: parseFloat(track.width),
      trackHeight: parseFloat(track.height),
      trackLeft: parseFloat(track.left),
      trackTop: parseFloat(track.top),
      thumbWidth: parseFloat(style.width),
      thumbHeight: parseFloat(style.height),
      thumbLeft: parseFloat(style.left),
      thumbTop: parseFloat(style.top),
      travel: new DOMMatrix(style.transform).m41,
    };
  });
}

test('compact switches fit a desktop row and default switches retain their geometry', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const normal = page.getByRole('switch', { name: 'Default switch' });
  const compact = page.getByRole('switch', { name: 'Compact switch' });
  const normalGeometry = await metrics(normal);
  const compactGeometry = await metrics(compact);
  expect(normalGeometry).toMatchObject({
    targetWidth: 48,
    targetHeight: 44,
    trackWidth: 48,
    trackHeight: 28,
    trackLeft: 0,
    trackTop: 8,
    thumbWidth: 20,
    thumbHeight: 20,
    thumbLeft: 4,
    thumbTop: 12,
    travel: 0,
  });
  const desktop = await page.evaluate(
    () => matchMedia('(pointer: fine)').matches && !matchMedia('(any-pointer: coarse)').matches,
  );
  const targetHeight = desktop ? 32 : 44;
  expect(compactGeometry).toMatchObject({
    targetWidth: 44,
    targetHeight,
    trackWidth: 32,
    trackHeight: 18,
    trackLeft: 6,
    trackTop: (targetHeight - 18) / 2,
    thumbWidth: 14,
    thumbHeight: 14,
    thumbLeft: 8,
    thumbTop: (targetHeight - 14) / 2,
    travel: 0,
  });
  await expect(compact).not.toHaveAttribute('size', 'compact');
  const box = await compact.boundingBox();
  if (!box) throw new Error('Compact switch is not measurable');
  await compact.evaluate((element) => {
    const thumb = element.querySelector<HTMLElement>('.mp-switch__thumb');
    if (!thumb) throw new Error('Switch thumb missing');
    const samples: number[] = [];
    (window as Window & { compactTravelSamples?: number[] }).compactTravelSamples = samples;
    new MutationObserver(() => {
      samples.push(new DOMMatrix(getComputedStyle(thumb).transform).m41);
    }).observe(thumb, { attributes: true, attributeFilter: ['style'] });
  });
  // This point is inside the hit target, above the painted track.
  await page.mouse.click(box.x + box.width / 2, box.y + 3);
  await expect(compact).toHaveAttribute('aria-checked', 'true');
  await expect.poll(async () => (await metrics(compact)).travel).toBeCloseTo(14, 1);
  const samples = await page.evaluate(
    () => (window as Window & { compactTravelSamples?: number[] }).compactTravelSamples ?? [],
  );
  expect(samples.some((value) => value > 0.5 && value < 13.5)).toBe(true);
});

test('keyboard, controlled refusal, form reset and loading stay honest', async ({ page }) => {
  const compact = page.getByRole('switch', { name: 'Compact switch' });
  await page.getByRole('button', { name: 'Reduced motion off' }).click();
  await compact.focus();
  await compact.press('Space');
  await expect(compact).toHaveAttribute('aria-checked', 'true');
  await expect.poll(async () => (await metrics(compact)).travel).toBe(14);
  await expect(compact.locator('.mp-switch__thumb')).toHaveAttribute('data-mp-phase', 'rest');

  const refused = page.getByRole('switch', { name: 'Refused switch' });
  await refused.focus();
  await refused.press('Space');
  await expect(refused).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByTestId('refusals')).toHaveText('1');
  await expect(page.getByRole('switch', { name: 'Disabled switch' })).toBeDisabled();
  const readOnly = page.getByRole('switch', { name: 'Read-only switch' });
  await readOnly.click();
  await expect(readOnly).toHaveAttribute('aria-checked', 'true');
  const loading = page.getByRole('switch', { name: 'Loading switch' });
  await expect(loading).toHaveAttribute('aria-busy', 'true');
  await expect(loading).toHaveAttribute('aria-checked', 'true');
  await expect(loading.locator('.mp-loading')).toBeVisible();

  await page.getByRole('button', { name: 'Submit form' }).click();
  const submitted = JSON.parse((await page.getByTestId('submitted').textContent()) || '[]');
  expect(submitted).toContainEqual(['compact-switch', 'on']);
  expect(submitted).toContainEqual(['compact-choice', 'one']);
  await page.getByRole('button', { name: 'Reset form' }).click();
  await expect(compact).toHaveAttribute('aria-checked', 'false');
  await expect.poll(async () => (await metrics(compact)).travel).toBe(0);
});

test('changing size keeps the same accepted switch and calculates new travel', async ({ page }) => {
  await page.getByRole('button', { name: 'Reduced motion off' }).click();
  const dynamic = page.getByRole('switch', { name: 'Dynamic switch' });
  const dynamicSelection = page.getByRole('radiogroup', { name: 'Dynamic selection' });
  await dynamicSelection.getByRole('radio', { name: 'Second' }).click();
  await dynamic.evaluate((element) => {
    (window as Window & { originalSwitch?: Element }).originalSwitch = element;
  });
  await expect.poll(async () => (await metrics(dynamic)).travel).toBe(20);
  await page.getByRole('button', { name: 'Toggle switch size' }).click();
  await expect.poll(async () => (await metrics(dynamic)).travel).toBe(14);
  expect((await dynamicSelection.boundingBox())?.height).toBe(32);
  await expect(dynamicSelection.getByRole('radio', { name: 'Second' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(dynamic).toHaveAttribute('aria-checked', 'true');
  expect(
    await dynamic.evaluate(
      (element) => element === (window as Window & { originalSwitch?: Element }).originalSwitch,
    ),
  ).toBe(true);
  await page.getByRole('button', { name: 'Toggle switch size' }).click();
  await expect.poll(async () => (await metrics(dynamic)).travel).toBe(20);
  expect((await dynamicSelection.boundingBox())?.height).toBe(44);
  await expect(dynamicSelection.getByRole('radio', { name: 'Second' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
});

test('density changes fit the thumb and selected segment to their rails before the next paint', async ({
  page,
}) => {
  const selection = page.getByRole('radiogroup', { name: 'Dynamic selection' });
  const second = selection.getByRole('radio', { name: 'Second' });
  const toggle = page.getByRole('button', { name: 'Toggle switch size' });
  await second.click();
  await expect(selection.locator('.mp-selection-surface')).toHaveAttribute('data-moving', 'false');
  await second.focus();
  for (const compact of [true, false]) {
    const frames = await toggle.evaluate(async (button) => {
      const group = document.querySelector('[aria-label="Dynamic selection"]')!;
      const control = document.querySelector('[data-testid="dynamic-switch"]')!;
      (button as HTMLElement).click();
      const samples = [];
      for (let i = 0; i < 4; i++) {
        await new Promise(requestAnimationFrame);
        const thumb = control.querySelector('.mp-switch__thumb')!.getBoundingClientRect();
        const target = control.getBoundingClientRect();
        const surface = group.querySelector('.mp-selection-surface')!.getBoundingClientRect();
        const item = group.querySelector('[role="radio"][aria-checked="true"]')!.getBoundingClientRect();
        samples.push({
          thumb: thumb.height,
          centerOffset: thumb.y + thumb.height / 2 - (target.y + target.height / 2),
          rightInset: target.right - thumb.right,
          segmentError: Math.max(
            Math.abs(item.x - surface.x),
            Math.abs(item.y - surface.y),
            Math.abs(item.width - surface.width),
            Math.abs(item.height - surface.height),
          ),
        });
      }
      return samples;
    });
    for (const frame of frames) {
      expect(frame.thumb).toBe(compact ? 14 : 20);
      expect(frame.centerOffset).toBeCloseTo(0, 1);
      expect(frame.rightInset).toBeCloseTo(compact ? 8 : 4, 1);
      expect(frame.segmentError).toBeLessThan(0.5);
    }
    await expect(second).toBeFocused();
    await expect(second).toHaveAttribute('aria-checked', 'true');
  }
});

test('compact segmented selection retains native radio behavior and a 32px rail', async ({ page }) => {
  const compact = page.getByRole('radiogroup', { name: 'Compact selection' });
  const normal = page.getByRole('radiogroup', { name: 'Default selection' });
  expect((await compact.boundingBox())?.height).toBe(32);
  expect((await normal.boundingBox())?.height).toBe(44);
  const first = compact.getByRole('radio', { name: 'First' });
  const second = compact.getByRole('radio', { name: 'Second' });
  expect((await first.boundingBox())?.height).toBe(26);
  await expect(compact.getByRole('radio', { name: 'Unavailable' })).toHaveAttribute('aria-disabled', 'true');
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect(second).toHaveAttribute('aria-checked', 'true');
  await expect(compact.locator('.mp-selection-surface')).toHaveCount(1);

  const refused = page.getByRole('radiogroup', { name: 'Refused selection' });
  await refused.getByRole('radio', { name: 'Second' }).click();
  await expect(refused.getByRole('radio', { name: 'First' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('selection-requests')).toHaveText('1');
  await page.getByRole('button', { name: 'Reset form' }).click();
  await expect(first).toHaveAttribute('aria-checked', 'true');
});

test('focus, both themes, reduced motion and narrow layout remain accessible', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.getByRole('button', { name: 'Reduced motion off' }).click();
  await page.keyboard.press('Tab');
  const compact = page.getByRole('switch', { name: 'Compact switch' });
  await compact.focus();
  expect(await compact.evaluate((element) => getComputedStyle(element, '::after').content)).not.toBe('none');
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Toggle theme' }).click();
    await expect(compact).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.emulateMedia({ forcedColors: 'active' });
  await compact.focus();
  await expect(compact).toHaveCSS('outline-style', 'solid');
  await expect(compact).toHaveCSS('outline-width', '2px');
});

test.describe('touch target', () => {
  test.use({ hasTouch: true });
  test('the compact switch responds outside its painted track', async ({ page }) => {
    const compact = page.getByRole('switch', { name: 'Compact switch' });
    const box = await compact.boundingBox();
    if (!box) throw new Error('Compact switch is not measurable');
    if (await page.evaluate(() => matchMedia('(any-pointer: coarse)').matches))
      expect(box).toMatchObject({ width: 44, height: 44 });
    await page.touchscreen.tap(box.x + box.width / 2, box.y + 3);
    await expect(compact).toHaveAttribute('aria-checked', 'true');
  });
});
