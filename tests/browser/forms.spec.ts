import { expect, test, type Locator } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/forms.html');
  expect(response?.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

async function transform(locator: Locator) {
  return locator.locator('.mp-button__surface').evaluate((element) => {
    const matrix = new DOMMatrix(getComputedStyle(element).transform);
    return { x: matrix.m41, scale: matrix.a };
  });
}

test('form controls support keyboard, labels, controlled values and submission', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Project' });
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  const description = (await input.getAttribute('aria-describedby'))!.split(' ');
  expect(description).toHaveLength(2);
  for (const id of description) await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);

  await page.keyboard.press('Tab');
  await expect(input).toBeFocused();
  await page.keyboard.press('Tab');
  const grid = page.getByRole('switch', { name: 'Show grid' });
  await expect(grid).toBeFocused();
  await expect(grid).toHaveCSS('outline-style', 'none');
  expect(await grid.evaluate((element) => getComputedStyle(element, '::after').height)).toBe('4px');
  expect(await grid.evaluate((element) => getComputedStyle(element, '::before').boxShadow)).not.toBe('none');
  await page.keyboard.press('Space');
  await expect(grid).toHaveAttribute('aria-checked', 'false');

  const refused = page.getByRole('switch', { name: 'Rejected change' });
  await refused.click();
  await expect(refused).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByTestId('refused')).toHaveText('1');

  const agree = page.getByRole('checkbox', { name: 'Agree', exact: true });
  await agree.focus();
  await page.keyboard.press('Space');
  await expect(agree).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('checkbox', { name: 'Mixed' })).toHaveAttribute('aria-checked', 'mixed');

  await page.getByRole('radio', { name: 'Comfortable' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Compact' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: 'Disabled' })).toHaveAttribute('aria-disabled', 'true');

  await page.getByRole('button', { name: 'Run action' }).click();
  await expect(page.getByTestId('actions')).toHaveText('1');
  await expect(page.getByTestId('submits')).toHaveText('0');
  await page.getByRole('button', { name: 'Submit form' }).click();
  await expect(page.getByTestId('submits')).toHaveText('1');
  await expect(page.getByTestId('submitted')).toHaveText(
    '{"project":"Morphic","agree":"on","density":"compact","choice":"first"}',
  );
});

test('native reset restores uncontrolled defaults and preserves controlled values', async ({ page }) => {
  const grid = page.getByRole('switch', { name: 'Show grid' });
  const agree = page.getByRole('checkbox', { name: 'Agree', exact: true });
  const controlled = page.getByRole('checkbox', { name: 'Controlled checkbox' });
  await grid.click();
  await agree.click();
  await controlled.click();
  await page.getByRole('radio', { name: 'Compact' }).click();
  await page.getByRole('radio', { name: 'Second choice' }).click();
  await page.getByRole('radio', { name: 'Empty one' }).click();

  const synchronousValues = await page.locator('#example-form').evaluate((element) => {
    const form = element as HTMLFormElement;
    form.reset();
    return Object.fromEntries(new FormData(form).entries());
  });
  expect(synchronousValues).toEqual({
    project: 'Morphic',
    grid: 'on',
    controlled: 'on',
    density: 'comfortable',
    choice: 'second',
  });
  await expect(grid).toHaveAttribute('aria-checked', 'true');
  await expect(agree).toHaveAttribute('aria-checked', 'false');
  await expect(controlled).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: 'Comfortable' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: 'Second choice' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: 'Empty one' })).toHaveAttribute('aria-checked', 'false');

  const canceled = page.getByRole('switch', { name: 'Canceled reset' });
  await canceled.click();
  await page.getByRole('button', { name: 'Cancel reset' }).click();
  await expect(canceled).toHaveAttribute('aria-checked', 'true');

  const external = page.getByRole('switch', { name: 'External switch' });
  await external.click();
  await page.getByRole('radio', { name: 'Outside B' }).click();
  await page.getByRole('button', { name: 'Reset external' }).click();
  await expect(external).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: 'Outside A' })).toHaveAttribute('aria-checked', 'true');
});

test('accordion panels and explicit reduced motion work', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const first = page.getByRole('button', { name: 'First panel' });
  const second = page.getByRole('button', { name: 'Second panel' });
  await expect(page.getByRole('heading', { name: 'First panel', level: 2 })).toBeVisible();
  await first.click();
  await second.click();
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await expect(second).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('First content')).toBeVisible();
  await expect(page.getByText('Second content')).toBeVisible();
  const panel = page.locator('.mp-accordion__panel').first();
  await expect(panel).toHaveCSS('transition-timing-function', /^linear\(/);
  const duration = await panel.evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
  expect(duration).toBeGreaterThan(0);
  await first.click();
  await first.click();
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('First content')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(panel).toHaveCSS('transition-duration', '0s');
  const quiet = page.getByRole('switch', { name: 'Reduced motion switch' });
  await quiet.click();
  await expect(quiet).toHaveAttribute('aria-checked', 'true');
  const thumb = page
    .locator('.mp-switch')
    .filter({ hasText: 'Reduced motion switch' })
    .locator('.mp-switch__thumb');
  await expect
    .poll(() => thumb.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).m41))
    .toBe(20);
});

test('example controls pass automated accessibility checks', async ({ page }) => {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
});

test.describe('touch', () => {
  test.use({ hasTouch: true });
  test('switches and checkboxes work with touch', async ({ page }) => {
    const grid = page.getByRole('switch', { name: 'Show grid' });
    const agree = page.getByRole('checkbox', { name: 'Agree', exact: true });
    await grid.tap();
    await expect(grid).toHaveAttribute('aria-checked', 'false');
    await agree.tap();
    await expect(agree).toHaveAttribute('aria-checked', 'true');
  });
});

test('magnetic button returns after pointer cancellation and keeps its hit target stable', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const button = page.getByRole('button', { name: 'Magnetic action' });
  await button.scrollIntoViewIfNeeded();
  // Let scroll events finish before moving into the attraction field.
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  const before = await button.boundingBox();
  if (!before) throw new Error('Magnetic button is not measurable');
  await page.mouse.move(before.x - 25, before.y + before.height / 2);
  await page.mouse.move(before.x - 18, before.y + before.height / 2);
  await expect.poll(async () => (await transform(button)).x).toBeLessThan(-0.5);
  const after = await button.boundingBox();
  expect(after?.x).toBeCloseTo(before.x);
  expect(after?.y).toBeCloseTo(before.y);

  await button.dispatchEvent('pointerdown', { pointerType: 'touch', button: 0, pointerId: 7, bubbles: true });
  await expect.poll(async () => (await transform(button)).scale).toBeLessThan(0.99);
  await button.dispatchEvent('pointercancel', {
    pointerType: 'touch',
    button: 0,
    pointerId: 7,
    bubbles: true,
  });
  await expect.poll(async () => (await transform(button)).scale).toBeGreaterThan(0.995);
});
