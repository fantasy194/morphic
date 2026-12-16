import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/forms.html?shape=1');
  expect(response?.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('global exponent reaches rectangular controls and leaves circular controls round', async ({
  page,
}, info) => {
  const root = page.locator('#shape-harness');
  const input = root.getByRole('textbox', { name: 'Adaptive input' });
  const primary = root.getByTestId('shape-primary');
  const secondary = root.getByTestId('shape-secondary');
  const magnetic = root.getByTestId('shape-magnetic');
  const checkbox = root.getByRole('checkbox', { name: 'Adaptive checkbox' });
  const accordion = root.locator('.mp-accordion');
  const targets = [input, primary, secondary, magnetic, checkbox, accordion];
  const defaultValue = await page
    .getByRole('textbox', { name: 'Project' })
    .evaluate((element) => Number(getComputedStyle(element).getPropertyValue('--mp-corner-k')));
  expect(defaultValue).toBeCloseTo(Math.log2(3), 5);

  for (const target of targets) {
    await expect(target).toHaveCSS('--mp-corner-k', '1');
    await expect(target).toHaveCSS('--mp-corner-scale', '1');
  }
  const supports = await page.evaluate(() => CSS.supports('corner-shape', 'superellipse(1)'));
  const surface = input.locator('..');
  const path = surface.locator('path[data-mp-body]');
  await expect(path).toHaveAttribute('d', /^M/);
  const previous = await path.getAttribute('d');
  await surface.screenshot({ path: info.outputPath('input-n2.png') });
  await primary.screenshot({ path: info.outputPath('button-n2.png') });
  await root.getByRole('button', { name: 'Set exponent 5' }).click();
  for (const target of targets) {
    await expect(target).toHaveCSS('--mp-corner-scale', '0.4');
    const k = await target.evaluate((element) =>
      Number(getComputedStyle(element).getPropertyValue('--mp-corner-k')),
    );
    expect(k).toBeCloseTo(Math.log2(5), 5);
  }
  await expect(path).not.toHaveAttribute('d', previous!);
  await expect(path).toHaveAttribute('d', /^M/);
  if (supports) {
    for (const target of [input, primary, accordion]) {
      const value = await target.evaluate((element) =>
        getComputedStyle(element).getPropertyValue('corner-shape'),
      );
      expect(value).toContain('superellipse');
      expect(Number(value.match(/superellipse\(([-\d.]+)\)/)?.[1])).toBeCloseTo(Math.log2(5), 4);
    }
    const circle = root.getByTestId('shape-circle');
    await expect(circle).toHaveAttribute('data-mp-round', '');
    const shape = await circle
      .locator('.mp-button__surface')
      .evaluate((element) => getComputedStyle(element).getPropertyValue('corner-shape'));
    expect(['round', 'superellipse(1)']).toContain(shape);
  }
  await surface.screenshot({ path: info.outputPath('input-n5.png') });
  await primary.screenshot({ path: info.outputPath('button-n5.png') });
  await expect(root.getByRole('switch', { name: 'Circular switch' }).locator('.mp-switch__thumb')).toHaveCSS(
    'border-radius',
    '50%',
  );
});

test('custom styles, focus, native form behavior and refs remain intact', async ({ page }) => {
  const root = page.locator('#shape-harness');
  const input = root.getByRole('textbox', { name: 'Custom input' });
  await expect(input).toHaveCSS('width', '234px');
  await expect(input).toHaveCSS('background-color', 'rgb(225, 242, 249)');
  await expect(input).toHaveCSS('border-top-color', 'rgb(22, 60, 94)');
  await expect(input).toHaveCSS('border-top-width', '3px');
  await expect(input).toHaveCSS('border-top-left-radius', '19px');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await root.getByRole('button', { name: 'Focus custom input' }).click();
  await expect(input).toBeFocused();
  await input.fill('Focusable');
  await expect(input).toHaveValue('Focusable');
  await root.getByRole('button', { name: 'Focus primary button' }).click();
  await expect(root.getByTestId('shape-primary')).toBeFocused();
  await root.getByTestId('shape-primary').press('Enter');
  await expect(page.locator('body')).toHaveAttribute('data-primary-clicked', 'yes');
  await root.getByRole('button', { name: 'Inspect accordion ref' }).click();
  await expect(root.locator('.mp-accordion')).toHaveAttribute('data-ref-ok', 'yes');
  await root.getByRole('button', { name: 'Panel' }).click();
  await expect(root.getByText('Details')).toBeVisible();
  await expect(root.getByRole('textbox', { name: 'Disabled input' })).toBeDisabled();
  await root.getByRole('button', { name: 'Set exponent 5' }).click();
  await expect(input).toHaveCSS('border-top-left-radius', '19px');
  await expect(input).toHaveCSS('background-color', 'rgb(225, 242, 249)');
});

test('themes, narrow layouts and forced colors keep controls usable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const root = page.locator('#shape-harness');
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => {
      document.documentElement.dataset.mpTheme = value;
    }, theme);
    await expect(root.getByRole('textbox', { name: 'Adaptive input' })).toBeVisible();
    await expect(root.getByTestId('shape-primary')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  const input = root.getByRole('textbox', { name: 'Adaptive input' });
  const surface = input.locator('..');
  const ring = surface.locator('.mp-focus-contour__ring');
  const rest = await ring.evaluate((node) => getComputedStyle(node).fill);
  await input.focus();
  await expect(input).toBeFocused();
  if (await page.evaluate(() => matchMedia('(forced-colors: active)').matches)) {
    await expect(ring).toBeVisible();
    await expect(ring).not.toHaveCSS('fill', rest);
    const highlight = await page.evaluate(() => {
      const sample = document.createElement('span');
      sample.style.cssText = 'color:Highlight;forced-color-adjust:none';
      document.body.append(sample);
      const color = getComputedStyle(sample).color;
      sample.remove();
      return color;
    });
    await expect(ring).toHaveCSS('fill', highlight);
    if (await page.evaluate(() => CSS.supports('forced-color-adjust', 'none'))) {
      await expect(ring).toHaveCSS('forced-color-adjust', 'none');
    }
  } else {
    await expect(surface.locator('.mp-focus-contour__wash')).toBeVisible();
  }
  await root.getByTestId('shape-primary').click();
  await expect(page.locator('body')).toHaveAttribute('data-primary-clicked', 'yes');
});

test('server markup hydrates and remains interactive', async ({ page }) => {
  const response = await page.goto('/checks/forms.html?shape=hydrate');
  expect(response?.ok()).toBe(true);
  const root = page.locator('#root');
  await expect(root).toHaveAttribute('data-hydration-errors', '0');
  await page.getByRole('button', { name: 'Set exponent 5' }).click();
  await expect(page.getByRole('textbox', { name: 'Adaptive input' })).toHaveCSS('--mp-corner-scale', '0.4');
  await expect(root).toHaveAttribute('data-hydration-errors', '0');
});
