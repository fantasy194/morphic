import { expect, test, type Locator, type Page } from '@playwright/test';

async function example(page: Page) {
  await page.goto('/#/components/Input/loading');
  const demo = page.locator('.preview [data-example="InputLoading"]');
  const field = demo.getByRole('textbox', { name: 'Find tasks' });
  const wave = demo.locator('[data-mp-glide-wave]');
  await expect(field).toHaveAttribute('aria-busy', 'true');
  await expect(wave).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return { demo, field, wave };
}

async function expectMovement(wave: Locator, moving: boolean) {
  const before = await wave.getAttribute('d');
  expect(before).toBeTruthy();
  if (moving) await expect.poll(() => wave.getAttribute('d')).not.toBe(before);
  else {
    const samples = await wave.evaluate(async (path) => {
      const changes = new Set([path.getAttribute('d')]);
      for (let i = 0; i < 8; i++) {
        await new Promise(requestAnimationFrame);
        changes.add(path.getAttribute('d'));
      }
      return changes.size;
    });
    expect(samples).toBe(1);
  }
}

test('a pause freezes the crest, never the native input, caret or stop target', async ({ page }) => {
  const { demo, field, wave } = await example(page);
  const stop = demo.getByRole('button', { name: 'Stop search' });
  const original = await field.elementHandle();
  const position = async () => Promise.all([field.boundingBox(), stop.boundingBox()]);
  await field.focus();
  await field.evaluate((input: HTMLInputElement) => input.setSelectionRange(3, 7));
  const initial = await position();
  await expectMovement(wave, true);
  await expectMovement(wave, true);
  expect(await position()).toEqual(initial);
  expect(await field.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])).toEqual([
    3, 7,
  ]);
  await expect(demo.locator('.mp-input-glide__focus')).toHaveCSS('display', 'inline');
  await expect(field).toHaveCSS('filter', 'none');
  await expect(stop).toHaveCSS('filter', 'none');
  const dots = demo.locator('[data-mp-glide-dots] use');
  await expect(dots).toHaveCount(2);
  await demo.getByRole('button', { name: 'Pause' }).click();
  await expectMovement(wave, false);
  const frozen = await wave.getAttribute('d');
  await demo.getByRole('switch', { name: 'Dots' }).click();
  await expect(dots).toHaveCount(0);
  await demo.getByRole('slider').press('End');
  await expect(wave).toHaveAttribute('d', frozen!);
  await demo.getByRole('button', { name: 'Resume' }).click();
  await expectMovement(wave, true);
  await stop.click();
  await expect(field).toBeFocused();
  await expect(field).not.toHaveAttribute('aria-busy', 'true');
  await expect(wave).toHaveCount(0);
  await field.press('Enter');
  await expect(wave).toBeVisible();
  await expect(dots).toHaveCount(0);
  await field.dispatchEvent('keydown', { key: 'Escape', isComposing: true });
  await expect(field).toHaveAttribute('aria-busy', 'true');
  await field.press('Escape');
  await expect(field).not.toHaveAttribute('aria-busy', 'true');
  await field.fill('New query');
  await field.press('Enter');
  await expect(field).toHaveAttribute('aria-busy', 'true');
  await field.press('a');
  await expect(field).not.toHaveAttribute('aria-busy', 'true');
  expect(await field.evaluate((el, initial) => initial === el, original)).toBe(true);
  await field.fill('');
  await expect(demo.getByRole('button', { name: 'Start search' })).toBeDisabled();
  await field.press('Enter');
  await expect(field).not.toHaveAttribute('aria-busy', 'true');
});

test('loading leaves native form data, validation, clear and filter actions with the host', async ({
  page,
}) => {
  await page.setViewportSize({ width: 850, height: 1200 });
  await page.goto('/checks/unified-input.html');
  const toggle = page.getByRole('button', { name: 'Toggle busy' });
  const field = page.getByLabel('Plain', { exact: true });
  const control = page.getByLabel('Controlled', { exact: true });
  const search = page.getByRole('searchbox', { name: 'Complete search' });
  const toggleBusy = () => toggle.evaluate((btn: HTMLButtonElement) => btn.click());
  const plain = field.locator('xpath=ancestor::*[contains(@class, "mp-liquid-field__control")][1]');
  const combined = search.locator('xpath=ancestor::*[contains(@class, "mp-liquid-field__control")][1]');
  await field.focus();
  await toggleBusy();
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('aria-busy', 'true');
  await expect(field).toHaveAccessibleDescription('Native hint');
  await expect(plain.locator('[data-mp-glide-wave]')).toHaveCount(1);
  await expect(plain.locator('[data-mp-glide-dots]')).toHaveCount(0);
  await expect(page.locator('[data-mp-glide-dots] use')).toHaveCount(1);
  await expect(search).toHaveAttribute('aria-busy', 'true');
  await expect(combined.locator('[data-mp-glide-wave]')).toHaveCount(1);
  await field.fill('Edited while busy');
  await expect(field).toHaveAttribute('aria-busy', 'true');
  expect(
    await page
      .locator('#native-form')
      .evaluate((form: HTMLFormElement) => Object.fromEntries(new FormData(form))),
  ).toEqual({ plain: 'Edited while busy', controlled: 'Ready', complete: 'Plans' });
  await page.getByRole('button', { name: 'Clear controlled' }).click();
  await expect(control).toBeFocused();
  await expect(control).toHaveValue('');
  await expect(control).toHaveAttribute('aria-busy', 'true');
  await page.getByRole('button', { name: 'Add search to favorites' }).click();
  await expect(page.getByTestId('actions')).toHaveText('1');
  const filters = page.getByRole('button', { name: 'Open project filters' });
  await filters.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Project filters' })).toBeVisible();
  await expect(search).toHaveAttribute('aria-busy', 'true');
  await expect(combined.locator('[data-mp-glide-wave]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(filters).toBeFocused();
  await expect(combined.locator('[data-mp-glide-wave]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Reset native form' }).click();
  await expect(field).toHaveValue('Original');
  await toggleBusy();
  await expect(field).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('[data-mp-glide-wave]')).toHaveCount(0);
});

test('narrow dark Aqua and Cyan keep a readable busy state with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  const { demo, field, wave } = await example(page);
  await expect(demo.getByRole('button', { name: 'Pause' })).toHaveCount(0);
  await expectMovement(wave, false);
  for (const palette of ['aqua', 'cyan']) {
    await page.locator('html').evaluate((node, palette) => {
      node.dataset.mpTheme = 'dark';
      node.dataset.mpPalette = palette;
    }, palette);
    await expect(field).toBeEditable();
    const styles = await field.evaluate((el) => {
      const svg = el.parentElement!.querySelector('[data-mp-glide-wave]')!;
      const expected = document.createElement('i');
      expected.style.color = 'var(--mp-primary-ink)';
      el.parentElement!.append(expected);
      const ink = getComputedStyle(expected).color;
      expected.style.color = 'var(--mp-primary)';
      const color = getComputedStyle(expected).color;
      expected.remove();
      return {
        ink,
        color,
        text: getComputedStyle(el).color,
        fill: getComputedStyle(svg).fill,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(styles.overflow).toBeLessThanOrEqual(0);
    expect(styles.text).toBe(styles.ink);
    expect(styles.fill).toBe(styles.color);
    expect(styles.text).not.toBe(styles.fill);
  }
  await field.press('Escape');
  await expect(wave).toHaveCount(0);
  await field.press('Enter');
  await expectMovement(wave, false);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expectMovement(wave, true);
});

test('offscreen fields suspend painting and resume when visible again', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 350 });
  await page.goto('/checks/unified-input.html');
  await page.getByRole('button', { name: 'Toggle busy' }).click();
  const wave = page.locator('#native-form [data-mp-glide-wave]').first();
  const field = page.getByLabel('Plain', { exact: true });
  await expect(wave).toHaveCount(1);
  await expect(wave).not.toBeInViewport();
  await expect(page.locator('#native-form [data-mp-glide-dots]')).toHaveCount(1);
  await expect(page.locator('#native-form .mp-liquid-field__material').first()).toHaveAttribute(
    'data-mp-progress',
    '0.000',
  );
  await field.scrollIntoViewIfNeeded();
  await expectMovement(wave, true);
  await page.getByRole('button', { name: 'Toggle busy' }).scrollIntoViewIfNeeded();
  await expect(wave).not.toBeInViewport();
  await expect
    .poll(async () =>
      wave.evaluate(async (el) => {
        const d = el.getAttribute('d');
        for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
        return el.getAttribute('d') === d;
      }),
    )
    .toBe(true);
  await expectMovement(wave, false);
  await field.scrollIntoViewIfNeeded();
  await expectMovement(wave, true);
});

test('forced colors keep native focus and busy semantics without a moving fill', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  test.skip(
    !(await page.evaluate(() => matchMedia('(forced-colors:active)').matches)),
    'Forced colors unsupported',
  );
  await page.goto('/#/components/Input/loading');
  const field = page.getByRole('textbox', { name: 'Find tasks' });
  await expect(field).toHaveAttribute('aria-busy', 'true');
  await field.focus();
  await expect(page.locator('.preview .mp-input-glide')).toBeHidden();
  await expect(page.locator('.preview .mp-focus-contour__ring')).toBeVisible();
  await field.press('Escape');
  await expect(field).not.toHaveAttribute('aria-busy', 'true');
});
