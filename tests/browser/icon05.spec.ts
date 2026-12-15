import { expect, test, type Locator, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

async function press(page: Page, button: Locator) {
  await button.scrollIntoViewIfNeeded();
  const rect = await button.boundingBox();
  if (!rect) throw new Error('Button is not measurable');
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  return rect;
}

async function scale(button: Locator) {
  return button.locator('.mp-button__surface').evaluate((element) => {
    const matrix = new DOMMatrix(getComputedStyle(element).transform);
    return matrix.a;
  });
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const response = await page.goto('/checks/icon05.html');
  expect(response?.ok()).toBe(true);
});

test('default and compact icon buttons have explicit names, round shapes, and correct target sizes', async ({
  page,
}) => {
  const normal = page.getByRole('button', { name: 'Add task', exact: true });
  const compact = page.getByRole('button', { name: 'Compact task action' });
  const labelButton = page.getByRole('button', { name: 'Compact text' });
  const magneticButton = page.getByRole('button', { name: 'Compact magnetic' });
  const first = await normal.boundingBox();
  const second = await compact.boundingBox();
  expect(first).toMatchObject({ width: 44, height: 44 });
  expect(second).toMatchObject({ width: 36, height: 36 });
  expect((await labelButton.boundingBox())?.height).toBe(36);
  expect((await magneticButton.boundingBox())?.height).toBe(36);
  await expect(normal).toHaveAttribute('data-mp-round', '');
  await expect(compact).toHaveAttribute('data-mp-round', '');
  await expect(normal).toHaveCSS('border-radius', '50%');
  await expect(compact).toHaveCSS('border-radius', '50%');
  await expect(normal.locator('.mp-button__surface')).toHaveAttribute('aria-hidden', 'true');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('press feedback stays on the material and honors the shared strength token', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Add task', exact: true });
  const icon = button.locator('svg');
  const iconBefore = await icon.boundingBox();
  const hit = await press(page, button);
  await expect.poll(() => scale(button)).toBeLessThan(0.985);
  expect(await icon.boundingBox()).toEqual(iconBefore);
  expect(await button.boundingBox()).toEqual(hit);
  await expect(button.locator('.mp-button__surface')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.mouse.up();
  await expect(page.getByTestId('count')).toHaveText('1');
  await expect.poll(() => scale(button)).toBeGreaterThan(0.995);

  await button.evaluate((element) => element.style.setProperty('--mp-feedback', '0'));
  await press(page, button);
  expect(await scale(button)).toBeCloseTo(1, 4);
  await page.mouse.up();
  await expect(page.getByTestId('count')).toHaveText('2');
});

test('keyboard activation, toggle state, disabled state, refs, and native form behavior are preserved', async ({
  page,
}) => {
  const normal = page.getByRole('button', { name: 'Add task', exact: true });
  await page.getByRole('button', { name: 'Focus add' }).click();
  await expect(normal).toBeFocused();
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('count')).toHaveText('2');
  const toggle = page.getByRole('button', { name: 'Toggle bookmark' });
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle.locator('.mp-button__surface')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('button', { name: 'Disabled action' })).toBeDisabled();
  await page.getByRole('button', { name: 'Default form action' }).click();
  await expect(page.getByTestId('submitted')).toHaveText('0');
  await page.getByRole('button', { name: 'Submit form' }).click();
  await expect(page.getByTestId('submitted')).toHaveText('1');
});

test('both reduced-motion settings preserve the controls and suppress material movement', async ({
  page,
}) => {
  const explicit = page.getByRole('button', { name: 'Reduced action' });
  await press(page, explicit);
  expect(await scale(explicit)).toBeCloseTo(1, 4);
  await page.mouse.up();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const normal = page.getByRole('button', { name: 'Add task', exact: true });
  await press(page, normal);
  expect(await scale(normal)).toBeCloseTo(1, 4);
  await page.mouse.up();
  await expect(page.getByTestId('count')).toHaveText('1');
});
