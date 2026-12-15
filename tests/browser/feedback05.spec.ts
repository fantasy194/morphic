import { expect, test, type Locator, type Page } from '@playwright/test';

async function down(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error('The feedback target is not measurable.');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  return box;
}

async function pseudo(target: Locator) {
  return target.evaluate((element) => {
    const style = getComputedStyle(element, '::before');
    const matrix = new DOMMatrix(style.transform);
    return { x: matrix.a, y: matrix.d, opacity: Number(style.opacity), duration: style.transitionDuration };
  });
}

async function surface(target: Locator) {
  return target.locator('.mp-button__surface').evaluate((element) => {
    const matrix = new DOMMatrix(getComputedStyle(element).transform);
    return { x: matrix.a, y: matrix.d };
  });
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const response = await page.goto('/checks/feedback05.html');
  expect(response?.ok()).toBe(true);
});

test('feedback intensity changes material while preserving the text and hit target', async ({ page }) => {
  for (const amount of [0, 0.5, 1, 1.5]) {
    const checkbox = page.getByRole('checkbox', { name: 'Checkbox ' + amount, exact: true });
    const label = page.getByText('Checkbox ' + amount, { exact: true });
    await checkbox.scrollIntoViewIfNeeded();
    const beforeLabel = await label.boundingBox();
    const before = await down(page, checkbox);
    await expect.poll(async () => (await pseudo(checkbox)).y).toBeCloseTo(1 - 0.08 * amount, 2);
    expect(await label.boundingBox()).toEqual(beforeLabel);
    expect(await checkbox.boundingBox()).toEqual(before);
    await page.mouse.up();
    await expect(checkbox).toHaveAttribute('aria-checked', 'true');
    await expect.poll(async () => (await pseudo(checkbox)).y).toBeCloseTo(1, 2);

    const button = page.getByRole('button', { name: 'Button ' + amount, exact: true });
    const text = button.locator('.mp-button__content');
    await button.scrollIntoViewIfNeeded();
    const beforeContent = await text.boundingBox();
    const beforeTarget = await down(page, button);
    await expect.poll(async () => (await surface(button)).x).toBeCloseTo(1 - 0.04 * amount, 2);
    expect(await text.boundingBox()).toEqual(beforeContent);
    expect(await button.boundingBox()).toEqual(beforeTarget);
    await page.mouse.up();
    await expect.poll(async () => (await surface(button)).x).toBeCloseTo(1, 2);
  }
});

test('keyboard, explicit reduced motion, and OS preference leave focus and values usable', async ({
  page,
}) => {
  const checkbox = page.getByRole('checkbox', { name: 'Checkbox 1', exact: true });
  await checkbox.focus();
  await page.keyboard.down('Space');
  await expect.poll(async () => (await pseudo(checkbox)).y).toBeLessThan(0.97);
  await page.keyboard.up('Space');
  await expect(checkbox).toHaveAttribute('aria-checked', 'true');
  await expect(checkbox).toBeFocused();

  await page.keyboard.down('Space');
  await expect(checkbox).toHaveAttribute('data-mp-feedback-pressed', '');
  await checkbox.evaluate((element) => (element as HTMLElement).blur());
  await expect(checkbox).not.toHaveAttribute('data-mp-feedback-pressed', '');
  await page.keyboard.up('Space');

  const reduced = page.getByRole('checkbox', { name: 'Reduced checkbox' });
  await down(page, reduced);
  expect((await pseudo(reduced)).y).toBeCloseTo(1, 4);
  expect((await pseudo(reduced)).duration).toContain('0s');
  await page.mouse.up();
  await expect(reduced).toHaveAttribute('aria-checked', 'true');

  const reducedButton = page.getByRole('button', { name: 'Reduced button' });
  await down(page, reducedButton);
  expect((await surface(reducedButton)).x).toBeCloseTo(1, 4);
  await page.mouse.up();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await down(page, checkbox);
  expect((await pseudo(checkbox)).y).toBeCloseTo(1, 4);
  await page.mouse.up();
  await expect(checkbox).toHaveAttribute('aria-checked', 'false');
});

test('values outside the public intensity range are clamped', async ({ page }) => {
  const scope = page.locator('[data-amount="1"]');
  const checkbox = scope.getByRole('checkbox', { name: 'Checkbox 1' });
  const button = scope.getByRole('button', { name: 'Button 1' });
  await scope.evaluate((element) => element.style.setProperty('--mp-feedback', '-5'));
  await down(page, checkbox);
  expect((await pseudo(checkbox)).y).toBeCloseTo(1, 4);
  await page.mouse.up();
  await scope.evaluate((element) => element.style.setProperty('--mp-feedback', '7'));
  await down(page, checkbox);
  await expect.poll(async () => (await pseudo(checkbox)).y).toBeCloseTo(0.88, 2);
  await page.mouse.up();
  await down(page, button);
  await expect.poll(async () => (await surface(button)).x).toBeCloseTo(0.94, 2);
  await page.mouse.up();
});

test('other controls respond without shifting labels and disabled fields stay inert', async ({ page }) => {
  const disabled = page.getByRole('checkbox', { name: 'Disabled checkbox' });
  await expect(disabled).toHaveAttribute('aria-disabled', 'true');
  expect((await pseudo(disabled)).y).toBeCloseTo(1, 4);

  const chip = page.getByRole('button', { name: 'Available' });
  const chipLabel = chip.locator('.mp-filter-chip-label');
  await chip.scrollIntoViewIfNeeded();
  const labelBefore = await chipLabel.boundingBox();
  await down(page, chip);
  await expect.poll(async () => (await pseudo(chip)).opacity).toBeGreaterThan(0.1);
  expect(await chipLabel.boundingBox()).toEqual(labelBefore);
  await page.mouse.up();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');

  const segment = page.getByRole('radio', { name: 'Second', exact: true });
  await down(page, segment);
  await expect.poll(async () => (await pseudo(segment)).opacity).toBeGreaterThan(0.1);
  await page.mouse.up();
  await expect(segment).toHaveAttribute('aria-checked', 'true');

  const select = page.getByRole('combobox', { name: 'Select' });
  const value = select.locator('.mp-select-name');
  await select.scrollIntoViewIfNeeded();
  const valueBefore = await value.boundingBox();
  await down(page, select);
  // Select begins its own opening spring on pointer down. A second press
  // deformation would make its shared seam move away from the open sheet.
  await expect(select).toHaveAttribute('aria-expanded', 'true');
  expect(await value.boundingBox()).toEqual(valueBefore);
  await page.mouse.up();
  await expect(page.getByRole('option', { name: 'Two' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.evaluate(() => {
    document.documentElement.dataset.mpTheme = 'dark';
  });
  const input = page.getByRole('textbox', { name: 'Input', exact: true });
  await input.focus();
  await expect(input).toHaveValue('Clear text');
  await expect(input).toBeFocused();

  const composer = page.getByRole('textbox', { name: 'Composer' });
  await composer.focus();
  await page.keyboard.down('Space');
  await expect(page.locator('.mp-composer')).not.toHaveAttribute('data-mp-feedback-pressed', '');
  await page.keyboard.up('Space');
});
