import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

function controls(page: Page) {
  return {
    slider: page.getByRole('slider', { name: 'Superellipse', exact: true }),
    field: page.getByRole('spinbutton', { name: 'Superellipse exponent' }),
    preset: page.getByRole('combobox', { name: 'Material' }),
  };
}

test('one corner setting reaches SVG and CSS controls, persists across routes and stays independent of presets', async ({
  page,
}) => {
  const { slider, field, preset } = controls(page);
  const rail = page.locator('.stage .mp-selection-body');
  const select = page.locator('[data-example=Select] .mp-select-field-surface > path');
  const input = page.locator('[data-example=Input] .mp-input').first();
  await expect(slider).toHaveValue('3');
  await expect(rail).toHaveAttribute('d', /C/);
  await expect(select).toHaveAttribute('d', /C/);
  const railStart = await rail.getAttribute('d');
  const selectStart = await select.getAttribute('d');
  await slider.press('Home');
  await expect(field).toHaveValue('2.0');
  await expect(input).toHaveCSS('--mp-corner-scale', '1');
  await expect(rail).not.toHaveAttribute('d', railStart!);
  await expect(select).not.toHaveAttribute('d', selectStart!);
  await slider.press('End');
  await expect(field).toHaveValue('5.0');
  await expect(input).toHaveCSS('--mp-corner-scale', '0.4');
  await expect(preset).toHaveText('Balanced');
  await field.fill('3.5');
  await field.press('Enter');
  await expect(slider).toHaveValue('3.5');
  const composer = page.locator('[data-example=ChatComposer] .mp-composer__shape').first();
  for (const shape of [rail, select, composer]) {
    await expect(shape).toHaveAttribute('d', /^M/);
    await expect(shape).not.toHaveAttribute('d', /NaN|Infinity|undefined/);
  }
  await preset.click();
  const item = page.getByRole('option', { name: 'Viscous' });
  await expect(item).toHaveCSS('--mp-corner-scale', String(2 / 3.5));
  await item.click();
  await expect(preset).toHaveText('Viscous');
  await expect(slider).toHaveValue('3.5');
  await page.getByRole('button', { name: 'View code' }).click();
  const code = page.getByRole('dialog').locator('code');
  await expect(code).toContainText('superellipse={3.5}');
  await expect(code).toContainText('fusionBlur={7}');
  await page.keyboard.press('Escape');
  await page.goto('/#/components/Input');
  const preview = page.locator('.preview .mp-input').first();
  const exponent = () =>
    preview.evaluate((el) => 2 ** Number(getComputedStyle(el).getPropertyValue('--mp-corner-k')));
  await expect.poll(exponent).toBeCloseTo(3.5, 5);
  await page.reload();
  await expect.poll(exponent).toBeCloseTo(3.5, 5);
  await page.goto('/#/playground');
  await expect(slider).toHaveValue('3.5');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(slider).toHaveValue('3');
  await expect(rail).toHaveAttribute('d', railStart!);
  await page.reload();
  await expect(slider).toHaveValue('3');
});

test('the numeric editor handles partial input, bounds, fractional values and narrow Chinese layouts', async ({
  page,
}) => {
  const { slider, field } = controls(page);
  for (const [draft, expected] of [
    ['3.81', '3.8'],
    ['', '3.8'],
    ['1', '2'],
    ['8', '5'],
  ]) {
    await field.fill(draft);
    await field.press('Enter');
    await expect(slider).toHaveValue(expected);
    await expect(field).toHaveValue(Number(expected).toFixed(1));
  }
  await page.setViewportSize({ width: 320, height: 720 });
  await page.getByRole('button', { name: '简体中文' }).click();
  const zh = page.getByRole('slider', { name: '超椭圆', exact: true });
  await zh.press('ArrowLeft');
  await expect(page.getByRole('spinbutton', { name: '超椭圆指数' })).toHaveValue('4.9');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Geometry, Select and Filter Chips use the same resting edge without blurring any bodies', async ({
  page,
}) => {
  const targets = [
    page.getByTestId('lab'),
    page.locator('[data-example=Select]'),
    page.locator('[data-example=FilterChips]'),
  ];
  const blur = page.getByRole('slider', { name: 'Fusion blur' });
  for (const target of targets) {
    await expect(target.locator('[data-mp-seam] feGaussianBlur').first()).toHaveAttribute(
      'stdDeviation',
      '0.64',
    );
    // Masks combine the focus tint and forced-color contour only. They
    // never clip a material body or receive the joint's blur filter.
    await expect(
      target.locator('[filter]:not(path[data-mp-bridge]), mask:not([data-mp-focus-contour] mask)'),
    ).toHaveCount(0);
    await expect(
      target.locator('[mask]:not([data-mp-focus-contour] rect), [data-mp-focus-contour] [filter]'),
    ).toHaveCount(0);
    await expect(target.locator('path[data-mp-bridge][filter]').first()).toBeAttached();
  }
  await blur.press('Home');
  for (const target of targets) {
    await expect(target.locator('[data-mp-seam], [filter]')).toHaveCount(0);
    await expect(target.locator('[data-mp-bridge]').first()).toBeAttached();
  }
  await blur.press('End');
  for (const target of targets) {
    await expect(target.locator('[data-mp-seam] feGaussianBlur').first()).toHaveAttribute(
      'stdDeviation',
      '1.6',
    );
  }
});
