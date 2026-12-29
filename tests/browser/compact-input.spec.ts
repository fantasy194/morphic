import { expect, test, type Locator } from '@playwright/test';

const frame = (input: Locator) => input.locator('..');
const material = (input: Locator) => frame(input).locator('.mp-liquid-field__material');

test.beforeEach(async ({ page }) => {
  await page.goto('/checks/compact-input.html');
  await expect(page.getByLabel('Default')).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('density preserves native size, focus, editing, form submission and the default shape', async ({
  page,
}) => {
  const plain = page.getByLabel('Default');
  const text = page.getByLabel('Text', { exact: true });
  await expect(frame(plain).locator('..')).toHaveCSS('row-gap', '8px');
  await expect(frame(text).locator('..')).toHaveCSS('row-gap', '5px');
  await expect(plain).toHaveCSS('height', '48px');
  await expect(plain).toHaveCSS('font-size', '14px');
  await expect(text).toHaveCSS('height', '32px');
  await expect(text).toHaveAttribute('size', '14');
  await expect(text).not.toHaveAttribute('density');
  await expect(material(text)).toHaveAttribute('viewBox', / 32$/);
  const shape = material(text).locator('[data-mp-body]');
  const before = await shape.getAttribute('d');
  await page.getByRole('button', { name: 'Shape' }).click();
  await expect(shape).not.toHaveAttribute('d', before!);
  await plain.focus();
  await page.keyboard.press('Tab');
  await expect(text).toBeFocused();
  await expect(material(text).locator('.mp-focus-contour__wash')).toBeVisible();
  await expect(text).toHaveCSS('filter', 'none');
  await expect(text).toHaveCSS('transform', 'none');
  await text.fill('Edited');
  expect(
    await page.locator('form').evaluate((node) => new FormData(node as HTMLFormElement).get('text')),
  ).toBe('Edited');
  await page.getByRole('button', { name: 'Density' }).click();
  await expect(material(text)).toHaveAttribute('viewBox', / 48$/);
  await expect(frame(text).locator('..')).toHaveCSS('row-gap', '8px');
  await expect(text).toHaveValue('Edited');
  await expect(text).toHaveAttribute('size', '14');
  await page.getByRole('button', { name: 'Density' }).click();
  await expect(material(text)).toHaveAttribute('viewBox', / 32$/);
  await expect(plain).toHaveCSS('height', '48px');
});

test('compact search and password actions can be reached by keyboard and return focus once', async ({
  page,
}) => {
  const search = page.getByRole('searchbox', { name: 'Search', exact: true });
  await expect(search).toHaveAttribute('size', '18');
  await expect(search).toHaveCSS('padding-inline-start', '32px');
  const icon = frame(search).locator('.mp-fluid-search__icon svg');
  await expect(icon).toHaveCSS('width', '16px');
  const field = (await search.boundingBox())!;
  const leading = (await icon.boundingBox())!;
  expect(Math.abs(leading.y + leading.height / 2 - field.y - 16)).toBeLessThan(1);
  await expect(material(search).locator('[data-mp-tail]')).toHaveAttribute('r', '16');
  await search.focus();
  await page.keyboard.press('Tab');
  const clear = page.getByRole('button', { name: 'Clear search' });
  await expect(clear).toBeFocused();
  await expect(clear).toHaveCSS('width', '32px');
  await expect(clear).toHaveCSS('height', '32px');
  await page.keyboard.press('Enter');
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expect(page.getByTestId('edits')).toHaveText('1');
  await expect(material(search)).toHaveAttribute('data-mp-progress', '0.000');
  await page.keyboard.press('Tab');
  const password = page.getByLabel('Password', { exact: true });
  await expect(password).toBeFocused();
  await expect(password).toHaveAttribute('type', 'password');
  await expect(password).toHaveCSS('height', '32px');
  await password.fill('sample');
  const reset = page.getByRole('button', { name: 'Clear password' });
  await expect(reset).toHaveCSS('opacity', '1');
  await reset.click();
  await expect(password).toHaveValue('');
  await expect(password).toBeFocused();
  await expect(page.getByRole('button', { name: /^Clear (locked|disabled)$/ })).toHaveCount(0);
});

test('compact actions share the 32px anchor in both directions and validation fits', async ({ page }) => {
  const input = page.getByRole('searchbox', { name: 'Filters', exact: true });
  const clear = page.getByRole('button', { name: 'Clear filters' });
  const confirm = page.getByRole('button', { name: 'Confirm' });
  const filter = page.getByRole('button', { name: 'Search filters' });
  const valid = page.getByLabel('Validation', { exact: true });
  await expect(frame(valid).locator('.mp-liquid-field__feedback')).toHaveCSS('height', '32px');
  await expect(material(input)).toHaveAttribute('data-mp-action-width', '96.00');
  for (const rtl of [false, true]) {
    if (rtl) await page.getByRole('button', { name: 'Direction' }).click();
    await expect(input).toHaveCSS('direction', rtl ? 'rtl' : 'ltr');
    const actionBoxes = await Promise.all([clear, confirm, filter].map((el) => el.boundingBox()));
    const [first, middle, last] = actionBoxes;
    for (const box of actionBoxes) expect(box).toMatchObject({ width: 32, height: 32 });
    expect(middle!.x - first!.x).toBeCloseTo(rtl ? -32 : 32);
    expect(last!.x - middle!.x).toBeCloseTo(rtl ? -32 : 32);
    await filter.focus();
    await page.keyboard.press('Enter');
    const panel = page.getByRole('dialog', { name: 'Filters' });
    await expect(panel.locator('.mp-select-sheet')).toHaveAttribute('data-extent', '1.000');
    await expect(frame(input).locator('.mp-fluid-search__edge')).toBeVisible();
    const sheet = (await panel.boundingBox())!;
    expect(
      Math.abs(Math.max(sheet.y - last!.y - last!.height, last!.y - sheet.y - sheet.height) - (14 * 32) / 48),
    ).toBeLessThan(1.5);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(filter).toBeFocused();
  }
});

test('reduced motion, busy paint, narrow stacking and forced colors keep compact actions usable', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 210, height: 820 });
  const search = page.getByRole('searchbox', { name: 'Search', exact: true });
  const input = page.getByRole('searchbox', { name: 'Filters', exact: true });
  await expect(frame(input).locator('..')).toHaveAttribute('data-stacked', '');
  await expect(search).toHaveCSS('height', '32px');
  await expect(frame(search)).toHaveCSS('height', '32px');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(search).toHaveAttribute('aria-busy', 'true');
  await expect(material(search).locator('.mp-input-glide')).toBeVisible();
  const clear = page.getByRole('button', { name: 'Clear search' });
  await expect(clear).toHaveCSS('width', '32px');
  await clear.click();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  const filter = page.getByRole('button', { name: 'Search filters' });
  await filter.click();
  const panel = page.getByRole('dialog', { name: 'Filters' });
  await expect(panel).toBeVisible();
  const rect = (await panel.boundingBox())!;
  expect(rect.x).toBeGreaterThanOrEqual(0);
  expect(rect.x + rect.width).toBeLessThanOrEqual(210);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await search.focus();
  await expect(search).toBeFocused();
  if (await page.evaluate(() => matchMedia('(forced-colors: active)').matches))
    await expect(material(search).locator('.mp-focus-contour__ring')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
