import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

const consoleErrors = new WeakMap<object, string[]>();

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  consoleErrors.set(page, errors);
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/checks/unified-input.html');
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
  expect(consoleErrors.get(page)).toEqual([]);
});

test('form surface follows the shared superellipse without moving the native content', async ({ page }) => {
  const field = page.getByRole('textbox', { name: 'Plain' });
  const surface = field.locator('..').locator('[data-mp-layer="material"]');
  const body = surface.locator('[data-mp-body]');
  const initial = await body.getAttribute('d');
  const fieldBox = await field.boundingBox();
  await page.getByRole('button', { name: 'Change exponent' }).click();
  await expect(body).not.toHaveAttribute('d', initial!);
  await expect(field).toHaveValue('Original');
  expect(await field.boundingBox()).toEqual(fieldBox);
  await field.focus();
  await expect(field).toBeFocused();
  await expect(surface.locator('.mp-focus-contour__wash')).toBeVisible();
  await expect(field).toHaveCSS('transform', 'none');
  await expect(field).toHaveCSS('filter', 'none');
  await expect(field).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(body).not.toHaveAttribute('d', /NaN|Infinity/);
});

test('clear dispatches the native event once and controlled refusals remain authoritative', async ({
  page,
}) => {
  const controlled = page.getByRole('textbox', { name: 'Controlled' });
  await page.getByRole('button', { name: 'Clear controlled' }).click();
  await expect(controlled).toHaveValue('');
  await expect(controlled).toBeFocused();
  await expect(page.getByTestId('changes')).toHaveText('1');
  await expect(page.getByTestId('value-changes')).toHaveText('1');
  await controlled.fill('Next');
  await expect(controlled).toHaveValue('Next');

  await page.getByRole('button', { name: 'Clear refused' }).click();
  await expect(page.getByRole('textbox', { name: 'Refused' })).toHaveValue('Protected');
  await expect(page.getByTestId('refusals')).toHaveText('1');
  await expect(page.getByRole('button', { name: 'Clear read only' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Clear disabled' })).toHaveCount(0);
});

test('native reset preserves controlled values and resets a field linked to another form', async ({
  page,
}) => {
  const plain = page.getByRole('textbox', { name: 'Plain' });
  const controlled = page.getByRole('textbox', { name: 'Controlled' });
  const external = page.getByRole('textbox', { name: 'External' });
  await plain.fill('Edited');
  await controlled.fill('Current');
  await external.fill('Different');
  const result = await page.locator('#native-form').evaluate((node) => {
    const form = node as HTMLFormElement;
    form.reset();
    return Object.fromEntries(new FormData(form).entries());
  });
  expect(result).toMatchObject({ plain: 'Original', controlled: 'Current' });
  await expect(plain).toHaveValue('Original');
  await expect(controlled).toHaveValue('Current');
  await page.getByRole('button', { name: 'Reset external form' }).click();
  await expect(external).toHaveValue('Outside');
  await page.getByRole('button', { name: 'Change default' }).click();
  await plain.fill('Keep editing');
  await page.getByRole('button', { name: 'Reset native form' }).click();
  await expect(plain).toHaveValue('New default');
  const canceled = page.getByRole('textbox', { name: 'Canceled' });
  await canceled.fill('Keep this edit');
  await page.getByRole('button', { name: 'Cancel reset' }).click();
  await expect(canceled).toHaveValue('Keep this edit');
});

test('clear and validation can change without replacing the input or losing focus and selection', async ({
  page,
}) => {
  const field = page.getByRole('textbox', { name: 'Dynamic' });
  await page.getByRole('button', { name: 'Focus through ref' }).click();
  await expect(field).toBeFocused();
  await field.evaluate((element: HTMLInputElement) => {
    element.setSelectionRange(2, 5);
    (window as typeof window & { retainedInput?: HTMLInputElement }).retainedInput = element;
  });
  await page
    .getByRole('button', { name: 'Toggle clearable' })
    .evaluate((node: HTMLButtonElement) => node.click());
  await page
    .getByRole('button', { name: 'Change validation' })
    .evaluate((node: HTMLButtonElement) => node.click());
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field.locator('../..').getByRole('status')).toHaveText('Check format');
  expect(
    await field.evaluate((element: HTMLInputElement) => [
      element === (window as typeof window & { retainedInput?: HTMLInputElement }).retainedInput,
      element.selectionStart,
      element.selectionEnd,
    ]),
  ).toEqual([true, 2, 5]);
  const descriptions = await field.evaluate((element) =>
    (element.getAttribute('aria-describedby') || '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent),
  );
  expect(descriptions).toEqual(['A hint', 'Check format', 'Status from the host']);
  await expect(page.getByRole('button', { name: 'Clear dynamic' })).toBeVisible();
  await page
    .getByRole('button', { name: 'Change validation' })
    .evaluate((node: HTMLButtonElement) => node.click());
  await expect(field).not.toHaveAttribute('aria-invalid', 'true');
  await expect(field.locator('../..').getByRole('status')).toHaveText('Valid format');
});

test('the material transitions continuously when a trailing action is enabled and removed', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const field = page.getByRole('textbox', { name: 'Dynamic' });
  const body = field.locator('..').locator('[data-mp-body]');
  const initial = await body.getAttribute('d');
  const frames = await page.evaluate(async () => {
    const input = Array.from(document.querySelectorAll('input')).find(
      (item) => item.labels?.[0]?.textContent === 'Dynamic',
    )!;
    const surface = input.parentElement!.querySelector('[data-mp-layer=material]')!;
    const bodyPath = surface.querySelector('[data-mp-body]')!;
    const button = Array.from(document.querySelectorAll('button')).find(
      (item) => item.textContent === 'Toggle clearable',
    )!;
    button.click();
    const values: Array<{ progress: number; path: string | null }> = [];
    for (let i = 0; i < 45; i++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      values.push({
        progress: Number(surface.getAttribute('data-mp-progress')),
        path: bodyPath.getAttribute('d'),
      });
    }
    return values;
  });
  expect(frames.some((frame) => frame.progress > 0 && frame.progress < 1)).toBe(true);
  expect(new Set(frames.map((frame) => frame.path)).size).toBeGreaterThan(3);
  expect(frames.every((frame) => !/NaN|Infinity/.test(frame.path || ''))).toBe(true);
  await expect(body).not.toHaveAttribute('d', initial!);
  await page.getByRole('button', { name: 'Toggle clearable' }).click();
  await expect.poll(() => body.getAttribute('d')).toBe(initial);
  await expect(field).toHaveValue('Example');
  await expect(field).toHaveCSS('filter', 'none');
});

test('the validation capsule retargets its width while the native input remains stable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const field = page.getByRole('textbox', { name: 'Dynamic' });
  const before = await field.boundingBox();
  const widths = await page.evaluate(async () => {
    const input = Array.from(document.querySelectorAll('input')).find(
      (item) => item.labels?.[0]?.textContent === 'Dynamic',
    )!;
    const surface = input.parentElement!.querySelector('[data-mp-layer=material]')!;
    const button = Array.from(document.querySelectorAll('button')).find(
      (item) => item.textContent === 'Change validation',
    )!;
    button.click();
    const values: number[] = [];
    for (let i = 0; i < 45; i++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      values.push(Number(surface.getAttribute('data-mp-action-width')));
    }
    return values;
  });
  expect(new Set(widths).size).toBeGreaterThan(4);
  expect(widths.at(-1)!).toBeGreaterThan(widths[0]! + 20);
  expect(await field.boundingBox()).toEqual(before);
  await expect(field).toHaveValue('Example');
});

test('number input retains the native editing and keyboard semantics', async ({ page }) => {
  const field = page.getByRole('spinbutton', { name: 'Number', exact: true });
  await field.focus();
  await field.press('ControlOrMeta+A');
  await field.pressSequentially('3.5');
  await expect(field).toHaveValue('3.5');
  await field.press('ArrowUp');
  await expect(field).toHaveValue('3.6');
  const compact = page.getByRole('spinbutton', { name: 'Compact number' });
  await expect(compact.locator('../..')).not.toHaveAttribute('data-stacked', '');
  await expect(compact).toHaveValue('3');
});

test('a custom native input width also sizes the material', async ({ page }) => {
  const field = page.getByRole('textbox', { name: 'Custom width' });
  const body = field.locator('..').locator('[data-mp-layer=material]');
  await expect
    .poll(async () => Math.abs((await field.boundingBox())!.width - (await body.boundingBox())!.width))
    .toBeLessThan(1);
  expect((await field.boundingBox())!.width).toBeCloseTo(240, 0);
  const painted = page.getByRole('textbox', { name: 'Custom paint' });
  await painted.focus();
  await expect(painted).not.toHaveCSS('outline-style', 'none');
});

test('a native file input clears its file list without a nonempty scripted assignment', async ({ page }) => {
  const field = page.getByLabel('Attachment', { exact: true });
  await field.setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('A note') });
  await expect(field).toHaveValue(/note\.txt$/);
  await page.getByRole('button', { name: 'Clear attachment' }).click();
  await expect(field).toHaveValue('');
  expect(await field.evaluate((node: HTMLInputElement) => node.files?.length)).toBe(0);
});

test('forced colors show the actual material contour and a distinct focus color', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  const field = page.getByRole('textbox', { name: 'Plain' });
  const surface = field.locator('..').locator('[data-mp-layer=material]');
  const ring = surface.locator('.mp-focus-contour__ring');
  const body = surface.locator('[data-mp-body]');
  const maskBody = surface.locator('mask[id^=mp-focus-ring] path').first();
  await expect(ring).toBeVisible();
  await expect(maskBody).toHaveAttribute('d', (await body.getAttribute('d'))!);
  const rest = await ring.evaluate((node) => getComputedStyle(node).fill);
  await field.focus();
  await expect(field).toBeFocused();
  await expect(ring).toBeVisible();
  await expect.poll(() => ring.evaluate((node) => getComputedStyle(node).fill)).not.toBe(rest);
  if (await page.evaluate(() => CSS.supports('forced-color-adjust', 'none'))) {
    await expect(ring).toHaveCSS('forced-color-adjust', 'none');
  }
});

test('custom action, clear, validation and filters compose without submitting a form', async ({ page }) => {
  const field = page.getByRole('searchbox', { name: 'Complete search' });
  const action = page.getByRole('button', { name: 'Add search to favorites' });
  const filter = page.getByRole('button', { name: 'Open project filters' });
  await expect(field).toHaveValue('Plans');
  await expect(field.locator('../..').getByRole('status')).toHaveText('Format looks good');
  await action.focus();
  await action.press('Enter');
  await expect(page.getByTestId('actions')).toHaveText('1');
  await expect(page.getByTestId('submits')).toHaveText('0');
  await page.getByRole('button', { name: 'Toggle action disabled' }).click();
  await expect(action).toBeDisabled();
  await page.getByRole('button', { name: 'Toggle action disabled' }).click();
  await expect(action).toBeEnabled();
  await filter.click();
  const dialog = page.getByRole('dialog', { name: 'Project filters' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('checkbox', { name: 'Open projects' }).check();
  await expect(field).toHaveValue('Plans');
  await dialog.press('Escape');
  await expect(filter).toBeFocused();
  await page.getByRole('button', { name: 'Clear complete search' }).click();
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
  await expect(page.getByTestId('submits')).toHaveText('0');
});

test('combined actions preserve their order and popover attachment in RTL', async ({ page }) => {
  await page.getByRole('button', { name: 'Toggle direction' }).click();
  const input = page.getByRole('searchbox', { name: 'Complete search' });
  const clear = page.getByRole('button', { name: 'Clear complete search' });
  const action = page.getByRole('button', { name: 'Add search to favorites' });
  const filter = page.getByRole('button', { name: 'Open project filters' });
  const [filterBounds, actionBounds, clearBounds] = await Promise.all([
    filter.boundingBox(),
    action.boundingBox(),
    clear.boundingBox(),
  ]);
  expect(filterBounds!.x).toBeLessThan(actionBounds!.x);
  expect(actionBounds!.x).toBeLessThan(clearBounds!.x);
  await filter.click();
  const dialog = page.getByRole('dialog', { name: 'Project filters' });
  await expect(dialog).toBeVisible();
  await expect(page.locator('.mp-fluid-search__positioner:visible')).toHaveAttribute('dir', 'rtl');
  await dialog.press('Escape');
  await expect(filter).toBeFocused();
  await expect(input).toHaveValue('Plans');
});

test('rapid filter and validation changes do not replace the input or leave the popover open', async ({
  page,
}) => {
  const field = page.getByRole('searchbox', { name: 'Complete search' });
  const button = page.getByRole('button', { name: 'Open project filters' });
  await field.evaluate((element: HTMLInputElement) => {
    (window as typeof window & { retainedSearch?: HTMLInputElement }).retainedSearch = element;
  });
  for (let i = 0; i < 8; i++) {
    await page
      .getByRole('button', { name: 'Change validation' })
      .evaluate((node: HTMLButtonElement) => node.click());
    await button.evaluate((node: HTMLButtonElement) => node.click());
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('dialog', { name: 'Project filters' }).press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  }
  expect(
    await field.evaluate(
      (element) =>
        element === (window as typeof window & { retainedSearch?: HTMLInputElement }).retainedSearch,
    ),
  ).toBe(true);
  await expect(field).toHaveValue('Plans');
  await expect(page.getByRole('dialog', { name: 'Project filters' })).toBeHidden();
});

test('a narrow field stacks every action without clipping the text or targets', async ({ page }) => {
  await page.setViewportSize({ width: 220, height: 820 });
  const field = page.getByRole('searchbox', { name: 'Complete search' });
  const root = field.locator('../..');
  await expect(root).toHaveAttribute('data-stacked', '');
  const box = await root.boundingBox();
  const fieldBox = await field.boundingBox();
  expect(box).toBeTruthy();
  expect(fieldBox!.width).toBeGreaterThan(150);
  for (const name of ['Clear complete search', 'Add search to favorites', 'Open project filters']) {
    const target = page.getByRole('button', { name });
    const bounds = await target.boundingBox();
    expect(bounds).toBeTruthy();
    expect(bounds!.width).toBeGreaterThanOrEqual(44);
    expect(bounds!.x).toBeGreaterThanOrEqual(box!.x - 1);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(box!.x + box!.width + 1);
  }
  await field.fill('Still readable');
  await expect(field).toHaveValue('Still readable');
  await page.getByRole('button', { name: 'Open project filters' }).click();
  const dialog = page.getByRole('dialog', { name: 'Project filters' });
  await expect(dialog).toBeVisible();
  await dialog.press('Escape');
});

test('input states remain accessible in both themes at a narrow width', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 });
  for (const theme of ['light', 'dark']) {
    await page.evaluate((next) => {
      document.documentElement.dataset.mpTheme = next;
      document.body.style.backgroundColor = 'var(--mp-bg)';
      document.body.style.color = 'var(--mp-text)';
    }, theme);
    await page.getByRole('button', { name: 'Change validation' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});
