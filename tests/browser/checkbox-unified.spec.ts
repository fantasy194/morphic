import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.goto('/checks/checkbox-unified.html');
});

test('the same checkbox supports forms, compact rows and a mixed selection', async ({ page }) => {
  const ordinary = page.getByRole('checkbox', { name: 'Receive news' });
  const row = page.getByRole('checkbox', { name: 'Select row', exact: true });
  const all = page.getByRole('checkbox', { name: 'Select every row' });
  const denied = page.getByRole('checkbox', { name: 'Denied selection' });
  const disabled = page.getByRole('checkbox', { name: 'Disabled row' });
  await expect(ordinary).toHaveAttribute('aria-checked', 'true');
  await expect(all).toHaveAttribute('aria-checked', 'mixed');
  await expect(disabled).toBeDisabled();
  await row.focus();
  await row.press('Space');
  await expect(row).toHaveAttribute('aria-checked', 'true');
  await all.click();
  await expect(all).toHaveAttribute('aria-checked', 'true');
  await denied.click();
  await expect(denied).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByTestId('denied')).toHaveText('1');
  expect(
    await page
      .locator('#checkbox-form')
      .evaluate((form) => Object.fromEntries(new FormData(form as HTMLFormElement))),
  ).toEqual({ news: 'on', row: 'r1' });
  expect(await ordinary.boundingBox()).not.toEqual(await row.boundingBox());
  expect((await row.boundingBox())!.width).toBe(28);
  await expect(page.getByRole('checkbox', { name: 'Hidden label' })).toBeVisible();
  expect(
    await page.locator('#checkbox-form').evaluate((form) => (form as HTMLFormElement).checkValidity()),
  ).toBe(false);
  await page.getByRole('checkbox', { name: 'Required choice' }).click();
  expect(
    await page.locator('#checkbox-form').evaluate((form) => (form as HTMLFormElement).checkValidity()),
  ).toBe(true);
});

test('changing the density preserves the checked value and focused target', async ({ page }) => {
  const target = page.getByRole('checkbox', { name: 'Switchable size' });
  await target.click();
  await target.focus();
  await target.evaluate(
    (node) => ((window as typeof window & { initialCheckbox: Element }).initialCheckbox = node),
  );
  expect((await target.boundingBox())!.width).toBeCloseTo(44, 2);
  await page
    .getByRole('button', { name: 'Toggle size' })
    .evaluate((button: HTMLButtonElement) => button.click());
  expect((await target.boundingBox())!.width).toBeCloseTo(28, 2);
  expect(
    await target.evaluate(
      (node) => node === (window as typeof window & { initialCheckbox: Element }).initialCheckbox,
    ),
  ).toBe(true);
  await expect(target).toHaveAttribute('aria-checked', 'true');
  await expect(target).toBeFocused();
});

test('uncontrolled and controlled values retain form reset and ref behavior', async ({ page }) => {
  const row = page.getByRole('checkbox', { name: 'Select row', exact: true });
  const controlled = page.getByRole('checkbox', { name: 'Controlled row' });
  await row.click();
  await controlled.click();
  const values = await page.locator('#checkbox-form').evaluate((node) => {
    const form = node as HTMLFormElement;
    form.reset();
    return Object.fromEntries(new FormData(form));
  });
  expect(values).toEqual({ news: 'on', controlled: 'on' });
  await expect(row).toHaveAttribute('aria-checked', 'false');
  await expect(controlled).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Focus span ref' }).click();
  await expect(page.getByRole('checkbox', { name: 'Ref control' })).toBeFocused();
  await page.getByRole('button', { name: 'Focus native ref' }).click();
  await expect(page.getByRole('checkbox', { name: 'Native ref' })).toBeFocused();
  await page.getByRole('button', { name: 'Inspect input ref' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-hidden-input', 'INPUT');
});

test('linked and canceled resets, and read-only table controls, keep their values', async ({ page }) => {
  const linked = page.getByRole('checkbox', { name: 'Linked checkbox', exact: true });
  const native = page.getByRole('checkbox', { name: 'Linked native checkbox' });
  await linked.click();
  await native.click();
  const values = await page.locator('#linked-checkbox-form').evaluate((node) => {
    const form = node as HTMLFormElement;
    form.reset();
    return Object.fromEntries(new FormData(form));
  });
  expect(values).toEqual({ external: 'on', native: 'on' });
  await expect(linked).toHaveAttribute('aria-checked', 'true');
  await expect(native).toBeChecked();

  const canceled = page.getByRole('checkbox', { name: 'Canceled reset checkbox' });
  await canceled.click();
  await page.getByRole('button', { name: 'Cancel checkbox reset' }).click();
  await expect(canceled).toHaveAttribute('aria-checked', 'true');

  const readOnly = page.getByRole('checkbox', { name: 'Read-only native checkbox' });
  await expect(readOnly).toHaveAttribute('aria-checked', 'mixed');
  await readOnly.click();
  await expect(readOnly).toHaveAttribute('aria-checked', 'mixed');
  expect(await readOnly.evaluate((node: HTMLInputElement) => node.indeterminate)).toBe(true);
  await readOnly.focus();
  await readOnly.press('Space');
  await expect(readOnly).toHaveAttribute('aria-checked', 'mixed');
  await expect(page.getByTestId('denied')).toHaveText('0');
});

test('the compact and native outlines stay visible in every built-in palette', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const palette of ['violet', 'blue', 'teal', 'aqua', 'cyan', 'amber', 'rose', 'slate']) {
    for (const theme of ['light', 'dark']) {
      await page.locator('html').evaluate(
        (node, [p, t]) => {
          node.setAttribute('data-mp-palette', p);
          node.setAttribute('data-mp-theme', t);
        },
        [palette, theme],
      );
      for (const selector of ['.mp-checkbox--compact .mp-checkbox__root', '.mp-data-checkbox__box']) {
        const ratio = await page
          .locator(selector)
          .first()
          .evaluate((element) => {
            const style = getComputedStyle(element, '::before');
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 1;
            const context = canvas.getContext('2d')!;
            const luminance = (color: string) => {
              context.clearRect(0, 0, 1, 1);
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
              const rgb = Array.from(context.getImageData(0, 0, 1, 1).data)
                .slice(0, 3)
                .map((v) => {
                  const n = v / 255;
                  return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
                });
              return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
            };
            const border = luminance(style.borderColor);
            const background = luminance(style.backgroundColor);
            return (Math.max(border, background) + 0.05) / (Math.min(border, background) + 0.05);
          });
        expect(ratio, `${palette} ${theme} ${selector}`).toBeGreaterThanOrEqual(3);
      }
    }
  }
});

test('compact controls remain legible and keyboard focusable in both themes and high contrast', async ({
  page,
}) => {
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.locator('html').evaluate((node, value) => node.setAttribute('data-mp-theme', value), theme);
    await page.setViewportSize({ width: 320, height: 800 });
    const row = page.getByRole('checkbox', { name: 'Select row', exact: true });
    await row.focus();
    await expect(row).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(result.violations).toEqual([]);
  }
  await page.emulateMedia({ forcedColors: 'active' });
  const row = page.getByRole('checkbox', { name: 'Select row', exact: true });
  await row.focus();
  expect(await row.evaluate((element) => getComputedStyle(element, '::before').borderStyle)).toBe('solid');
});
