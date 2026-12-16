import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/slider-unified.html');
  expect(response?.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('one range value and ref survive an appearance change', async ({ page }) => {
  let slider = page.getByRole('slider', { name: 'Priority' });
  await expect(slider).toHaveValue('6');
  await expect(slider).toHaveAttribute('id', 'shared-range');
  await expect(slider).toHaveAttribute('max', '10');
  await expect(slider).toHaveAttribute('data-testid', 'shared-native');
  await expect(slider).toHaveAttribute('aria-describedby', 'range-help');
  await expect(slider).toHaveAttribute('aria-invalid', 'true');
  await expect(slider).toHaveAttribute('title', 'Priority range');
  await page.getByRole('button', { name: 'Focus by ref' }).click();
  await expect(slider).toBeFocused();
  await slider.press('ArrowLeft');
  await expect(slider).toHaveValue('3');
  await expect(page.getByTestId('events')).toHaveText('change:3,commit:3');
  await page.getByRole('button', { name: 'Magnetic off' }).click();
  slider = page.getByRole('slider', { name: 'Priority' });
  await expect(slider).toHaveValue('3');
  await expect(slider).toHaveAttribute('id', 'shared-range');
  await expect(slider).toHaveAttribute('max', '10');
  await expect(slider).toHaveAttribute('data-testid', 'shared-native');
  await expect(slider).toHaveAttribute('aria-describedby', 'range-help');
  await expect(slider).toHaveAttribute('aria-invalid', 'true');
  await expect(slider).toHaveAttribute('title', 'Priority range');
  await page.getByRole('button', { name: 'Focus by ref' }).click();
  await expect(slider).toBeFocused();
  await page.getByRole('button', { name: 'Clear events' }).click();
  await page.getByRole('button', { name: 'Set Priority to maximum' }).click();
  await expect(slider).toHaveValue('9');
  await expect(page.getByTestId('events')).toHaveText('change:9,commit:9');
  await page.getByRole('button', { name: 'Magnetic on' }).click();
  await expect(page.getByRole('slider', { name: 'Priority' })).toHaveValue('9');
});

test('changing the appearance while editing restores focus and the accepted value', async ({ page }) => {
  let slider = page.getByRole('slider', { name: 'Priority' });
  await slider.focus();
  await expect(slider).toBeFocused();
  await page.getByRole('button', { name: 'Change without moving focus' }).click();
  slider = page.getByRole('slider', { name: 'Priority' });
  await expect(slider).toBeFocused();
  await expect(slider).toHaveValue('6');
  await slider.press('ArrowLeft');
  await expect(slider).toHaveValue('3');
  await page.getByRole('button', { name: 'Change without moving focus' }).click();
  slider = page.getByRole('slider', { name: 'Priority' });
  await expect(slider).toBeFocused();
  await expect(slider).toHaveValue('3');
});

test('both appearances submit and reset a linked form without reporting a change', async ({ page }) => {
  for (let appearance = 0; appearance < 2; appearance++) {
    if (appearance) await page.getByRole('button', { name: 'Magnetic off' }).click();
    const slider = page.getByRole('slider', { name: 'Priority' });
    await slider.focus();
    await slider.press('Home');
    await expect(slider).toHaveValue('0');
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByTestId('submitted')).toHaveText('[["priority","0"]]');
    await page.getByRole('button', { name: 'Clear events' }).click();
    await page.getByRole('button', { name: 'Cancel reset off' }).click();
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(slider).toHaveValue('0');
    await page.getByRole('button', { name: 'Cancel reset on' }).click();
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(slider).toHaveValue('6');
    await expect(page.getByTestId('events')).toHaveText('');
  }
});

test('host may reject a requested value in either appearance', async ({ page }) => {
  for (let appearance = 0; appearance < 2; appearance++) {
    if (appearance) await page.getByRole('button', { name: 'Magnetic off' }).click();
    const slider = page.getByRole('slider', { name: 'Locked' });
    await slider.focus();
    await slider.press('ArrowRight');
    await expect(slider).toHaveValue('3');
    await expect(page.getByTestId('locked-changes')).toHaveText(String(appearance + 1));
  }
});

test('native keyboard and pointer callbacks work in either appearance', async ({ page }) => {
  for (let appearance = 0; appearance < 2; appearance++) {
    if (appearance) await page.getByRole('button', { name: 'Magnetic off' }).click();
    const slider = page.getByRole('slider', { name: 'Priority' });
    await slider.focus();
    await slider.press('PageDown');
    await expect(slider).toHaveValue('6');
    await expect(page.getByTestId('native-events')).toHaveText('key:shared-range:true');
    await page.getByRole('button', { name: 'Clear native events' }).click();
    const track = appearance ? page.locator('.mp-liquid-slider-control').first() : slider;
    const box = (await track.boundingBox())!;
    await page.keyboard.down('Shift');
    await page.mouse.click(box.x + box.width * 0.2, box.y + box.height / 2);
    await page.keyboard.up('Shift');
    await expect(slider).toHaveValue('6');
    await expect(page.getByTestId('native-events')).toHaveText('down:shared-range:true,up:shared-range:true');
    await page.getByRole('button', { name: 'Clear native events' }).click();
  }
});

test('canceled drags restore the value and never fire a commit', async ({ page }) => {
  await page.evaluate(() => {
    document.addEventListener(
      'pointerdown',
      (event) => {
        document.documentElement.dataset.sliderPointer = String(event.pointerId);
      },
      true,
    );
  });
  for (let appearance = 0; appearance < 2; appearance++) {
    if (appearance) await page.getByRole('button', { name: 'Magnetic off' }).click();
    const slider = page.getByRole('slider', { name: 'Priority' });
    await page.getByRole('button', { name: 'Clear events' }).click();
    const track = appearance ? page.locator('.mp-liquid-slider-control').first() : slider;
    const box = (await track.boundingBox())!;
    const start = appearance ? box.x + box.width * (2 / 3) : box.x + 7.5 + (box.width - 15) * 0.6;
    await page.mouse.move(start, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.12, box.y + box.height / 2, { steps: 6 });
    await expect.poll(async () => Number(await slider.inputValue())).toBeLessThan(6);
    const pointerId = Number(await page.locator('html').getAttribute('data-slider-pointer'));
    await track.dispatchEvent('pointercancel', { pointerId, pointerType: 'mouse', bubbles: true });
    await page.mouse.up();
    await expect(slider).toHaveValue('6');
    await expect(page.getByTestId('events')).not.toContainText('commit:');
  }
});

test('the magnetic material, stop and keyboard follow right-to-left direction', async ({ page }) => {
  await page.getByRole('button', { name: 'Magnetic off' }).click();
  const section = page.getByRole('region', { name: 'Shared value' });
  const slider = section.getByRole('slider', { name: 'Priority' });
  const art = section.locator('.mp-liquid-slider-art');
  const thumb = art.locator('[data-mp-fusion] circle').first();
  const stop = section.getByRole('button', { name: 'Set Priority to maximum' });
  const leftToRight = Number(await thumb.getAttribute('cx'));
  const stopLeftToRight = (await stop.boundingBox())!;
  const artBox = (await art.boundingBox())!;
  await page.getByRole('button', { name: 'Direction ltr' }).click();
  const rightToLeft = Number(await thumb.getAttribute('cx'));
  const stopRightToLeft = (await stop.boundingBox())!;
  expect(leftToRight + rightToLeft).toBeCloseTo(artBox.width, 1);
  expect(stopRightToLeft.x).toBeLessThan(stopLeftToRight.x);
  await slider.focus();
  await slider.press('ArrowLeft');
  await expect(slider).toHaveValue('9');
  await expect(art.locator('[data-mp-fusion]')).toHaveAttribute('data-mp-fusion', 'joined');
});

test('magnetic direction responds to an ancestor changing direction', async ({ page }) => {
  const section = page.getByTestId('inherited-direction');
  const art = section.locator('.mp-liquid-slider-art');
  const thumb = art.locator('[data-mp-fusion] circle').first();
  const ltr = Number(await thumb.getAttribute('cx'));
  const width = (await art.boundingBox())!.width;
  await expect(section.getByTestId('custom-max-icon')).toBeVisible();
  await expect(section.getByRole('button', { name: 'Set inherited range to its upper bound' })).toBeVisible();
  await expect(art.locator(':scope > path')).toHaveCount(0);
  await section.evaluate((node) => {
    node.dir = 'rtl';
  });
  await expect.poll(async () => Number(await thumb.getAttribute('cx'))).toBeCloseTo(width - ltr, 1);
  const slider = section.getByRole('slider', { name: 'Inherited' });
  await slider.focus();
  await slider.press('ArrowLeft');
  await expect(slider).toHaveValue('12');
});

test('both appearances remain usable in narrow light and dark layouts', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  let magnetic = false;
  for (const theme of ['light', 'dark']) {
    await page.evaluate((next) => {
      document.documentElement.dataset.mpTheme = next;
    }, theme);
    for (const appearance of [false, true]) {
      if (appearance !== magnetic) {
        await page.getByRole('button', { name: magnetic ? 'Magnetic on' : 'Magnetic off' }).click();
        magnetic = appearance;
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const results = await new AxeBuilder({ page }).include('main').analyze();
      expect(results.violations).toEqual([]);
    }
  }
});

test('resizing a visible magnetic slider cannot widen the page', async ({ page }) => {
  for (let count = 0; count < 3; count++) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.setViewportSize({ width: 320, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('high contrast keeps the slider and maximum action focus contours inside the surface', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.getByRole('button', { name: 'Magnetic off' }).click();
  const section = page.getByRole('region', { name: 'Shared value' });
  const slider = section.getByRole('slider', { name: 'Priority' });
  await slider.focus();
  await slider.press('Home');
  const thumb = section.locator('.mp-liquid-slider-thumb');
  await expect(thumb).toHaveCSS('outline-style', 'solid');
  expect(
    parseFloat(await thumb.evaluate((node) => getComputedStyle(node).outlineOffset)),
  ).toBeLessThanOrEqual(0);
  const stop = section.getByRole('button', { name: 'Set Priority to maximum' });
  await stop.focus();
  await expect(stop).toHaveCSS('outline-style', 'solid');
  expect(parseFloat(await stop.evaluate((node) => getComputedStyle(node).outlineOffset))).toBeLessThanOrEqual(
    0,
  );
});
