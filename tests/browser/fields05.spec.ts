import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/fields05.html');
  expect(response?.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('the clear action follows the actual value while the input, caret and targets remain stable', async ({
  page,
}) => {
  const field = page.getByRole('textbox', { name: 'Task name' });
  const stage = field.locator('..');
  const surface = stage.locator('[data-mp-layer=material]');
  const button = page.getByRole('button', { name: 'Clear task' });
  await expect(button).toBeEnabled();
  await expect(surface.locator('path[data-mp-bridge]')).toHaveCount(1);
  await expect(surface.locator('path[data-mp-bridge]')).toHaveAttribute('filter', /url\(/);
  await expect(surface.locator('circle[data-mp-tail]')).toHaveAttribute('r', '24');
  const tangencies = await surface.evaluate((svg) => {
    const bridge = svg.querySelector<SVGPathElement>('path[data-mp-bridge]')!;
    const body = svg.querySelector<SVGPathElement>('path[data-mp-body]')!;
    const tail = svg.querySelector<SVGCircleElement>('circle[data-mp-tail]')!;
    const d = bridge.getAttribute('d')!;
    const match = d.match(/^M([-\d.]+) ([-\d.]+) A[\d.]+ [\d.]+ 0 0 0 ([-\d.]+) ([-\d.]+) L/);
    if (!match) throw new Error('Expected a circular bridge');
    const [ax, ay, bx, by] = match.slice(1).map(Number);
    const box = body.getBBox();
    return {
      onBody: Math.hypot(ax - (box.x + box.width - 24), ay - 24),
      onTail: Math.hypot(bx - Number(tail.getAttribute('cx')), by - 24),
    };
  });
  expect(tangencies.onBody).toBeCloseTo(24, 2);
  expect(tangencies.onTail).toBeCloseTo(24, 2);
  expect((await surface.getAttribute('viewBox'))?.split(' ')[2]).toBe('480');
  await field.focus();
  await field.evaluate((element: HTMLInputElement) => element.setSelectionRange(3, 3));
  const before = await field.boundingBox();
  await field.press('X');
  await expect(field).toHaveValue('RevXiew plan');
  await expect(field).toBeFocused();
  expect(await field.evaluate((input: HTMLInputElement) => input.selectionStart)).toBe(4);
  const during = await field.boundingBox();
  expect(during).toEqual(before);
  expect(
    await field.evaluate((element) => [
      getComputedStyle(element).filter,
      getComputedStyle(element).transform,
    ]),
  ).toEqual(['none', 'none']);
  await expect(surface.locator('[filter]:not(path[data-mp-bridge])')).toHaveCount(0);
  await button.click();
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
  await expect(button).toBeHidden();
  await expect.poll(async () => Number(await surface.getAttribute('data-mp-progress'))).toBeLessThan(0.01);
  await page.getByRole('button', { name: 'Exponent five' }).focus();
  await field.click({ position: { x: before!.width - 12, y: 24 } });
  await expect(field).toBeFocused();
  await field.fill('New title');
  await expect(button).toBeVisible();
  await field.press('End');
  await field.dispatchEvent('compositionstart', { data: '' });
  await page.keyboard.insertText('中');
  await field.dispatchEvent('compositionend', { data: '中' });
  await expect(field).toHaveValue('New title中');
  expect(await field.evaluate((input: HTMLInputElement) => input.selectionStart)).toBe(10);
  const again = await field.boundingBox();
  expect(again).toEqual(before);
  await page.getByRole('button', { name: 'Focus title' }).click();
  await expect(field).toBeFocused();
});

test('form resets, controlled refusals, read-only and disabled states are respected', async ({ page }) => {
  const field = page.getByRole('textbox', { name: 'Task name' });
  await field.fill('Changed');
  const protectedField = page.getByRole('textbox', { name: 'Refused edit' });
  await page.getByRole('button', { name: 'Clear protected' }).click();
  await expect(protectedField).toHaveValue('Protected');
  await expect(page.getByTestId('refusals')).toHaveText('1');
  await expect(page.getByRole('button', { name: 'Clear read only' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Clear disabled' })).toHaveCount(0);
  const result = await page.locator('#fields').evaluate((element) => {
    const form = element as HTMLFormElement;
    form.reset();
    return Object.fromEntries(new FormData(form).entries());
  });
  expect(result).toEqual({ task: 'Review plan', refused: 'Protected' });
  await expect(field).toHaveValue('Review plan');
  await expect(protectedField).toHaveValue('Protected');
  const outside = page.getByRole('textbox', { name: 'External field' });
  await outside.fill('Changed');
  await page.getByRole('button', { name: 'Reset external' }).click();
  await expect(outside).toHaveValue('Original');
  const canceled = page.getByRole('textbox', { name: 'Canceled reset' });
  await canceled.fill('Kept');
  await page.getByRole('button', { name: 'Cancel reset' }).click();
  await expect(canceled).toHaveValue('Kept');
});

test('search and filters stay independent, keyboard accessible, and return focus', async ({ page }) => {
  const field = page.getByRole('searchbox', { name: 'Search tasks' });
  await field.fill('design');
  await expect(page.getByTestId('query')).toHaveText('design');
  const trigger = page.getByRole('button', { name: 'Task filters, 0 active' });
  await trigger.focus();
  await trigger.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Filter tasks' });
  await expect(dialog).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(trigger).toHaveAttribute('data-mp-feedback', 'off');
  await expect(dialog.locator('.mp-select-sheet path[data-mp-bridge]')).toBeAttached();
  await page.getByRole('checkbox', { name: 'In progress' }).check();
  await expect(page.getByTestId('filter')).toHaveText('active');
  const changedTrigger = page.getByRole('button', { name: 'Task filters, 1 active' });
  await dialog.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(changedTrigger).toBeFocused();
  await expect(changedTrigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('button', { name: 'Search filters' })).toBeDisabled();
  await page.getByRole('button', { name: 'Refused filters' }).click();
  await expect(page.getByTestId('refused-opens')).toHaveText('1');
  await expect(page.getByRole('button', { name: 'Refused filters' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  const formButton = page.getByRole('button', { name: 'Form filters' });
  await formButton.click();
  await expect(page.getByRole('dialog', { name: 'Form filter options' })).toBeVisible();
  await expect(page.getByTestId('search-submits')).toHaveText('0');
  await page.getByRole('button', { name: 'Close filters' }).click();
  await expect(page.getByTestId('search-submits')).toHaveText('0');
});

test('RTL search keeps the panel attached to the leading side and within the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  const trigger = page.getByRole('button', { name: 'مرشحات البحث' });
  await trigger.click();
  const popup = page.getByRole('dialog', { name: 'مرشحات' });
  await expect(popup).toBeVisible();
  const positioner = page.locator('.mp-fluid-search__positioner:visible');
  await expect(positioner).toHaveAttribute('dir', 'rtl');
  const targetBox = await trigger.boundingBox();
  const panelBox = await popup.boundingBox();
  expect(targetBox).toBeTruthy();
  expect(panelBox).toBeTruthy();
  expect(Math.abs(targetBox!.x - panelBox!.x)).toBeLessThan(10);
  expect(panelBox!.x).toBeGreaterThanOrEqual(0);
  expect(panelBox!.x + panelBox!.width).toBeLessThanOrEqual(320);
  await popup.press('Escape');
  await expect(trigger).toBeFocused();
});

test('geometry stays in local pixels under a scaled host', async ({ page }) => {
  const field = page.getByRole('textbox', { name: 'Scaled title' });
  const material = field.locator('..').locator('[data-mp-layer=material]');
  await expect.poll(async () => Number((await material.getAttribute('viewBox'))!.split(' ')[2])).toBe(220);
  const target = await page.getByRole('button', { name: 'Clear scaled' }).boundingBox();
  const circle = await material.locator('circle[data-mp-tail]').boundingBox();
  expect(target).toBeTruthy();
  expect(circle).toBeTruthy();
  expect(Math.abs(target!.x + target!.width - circle!.x - circle!.width)).toBeLessThan(0.5);
  await page.getByRole('button', { name: 'Clear scaled' }).click();
  await expect(field).toHaveValue('');
});

test('validation is supplied by the host, exposed to assistive technology, and honors shared curvature', async ({
  page,
}) => {
  const field = page.getByRole('textbox', { name: 'Email' });
  const wrapper = field.locator('../..');
  const surface = wrapper.locator('[data-mp-layer=material]');
  const description = async () => {
    const ids = (await field.getAttribute('aria-describedby'))?.split(' ') || [];
    return Promise.all(ids.map((id) => page.locator(`[id="${id}"]`).textContent()));
  };
  await field.fill('alex');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(wrapper.getByRole('status')).toHaveText('Check format');
  expect(await description()).toEqual(['An email address', 'Check format', 'Enter a complete email.']);
  await expect(surface.locator('path[data-mp-bridge]')).toHaveCount(1);
  await expect(surface.locator('path[data-mp-tail]')).toHaveAttribute('transform', /scale\(-1 1\)/);
  const before = await surface.locator('path:not([data-mp-bridge])').first().getAttribute('d');
  await page.getByRole('button', { name: 'Exponent five' }).click();
  await expect
    .poll(() => surface.locator('path:not([data-mp-bridge])').first().getAttribute('d'))
    .not.toBe(before);
  await page.getByRole('button', { name: 'Toggle seam blur' }).click();
  await expect(surface.locator('path[data-mp-bridge]')).not.toHaveAttribute('filter', /url\(/);
  await page.getByRole('button', { name: 'Toggle seam blur' }).click();
  await expect(surface.locator('path[data-mp-bridge]')).toHaveAttribute('filter', /url\(/);
  await field.fill('alex@example.com');
  await expect(field).not.toHaveAttribute('aria-invalid', 'true');
  await expect(wrapper.getByRole('status')).toHaveText('Valid format');
  expect(await description()).toEqual([
    'An email address',
    'Valid format',
    'Format only. Address is not verified.',
  ]);
  expect(await field.evaluate((element) => getComputedStyle(element).filter)).toBe('none');
});

test('reduced motion, feedback level, hydration, narrow layout and themes', async ({ page }) => {
  await page.goto('/checks/fields05.html?hydrate=1');
  await expect(page.locator('#root')).toHaveAttribute('data-hydration-errors', '0');
  const field = page.getByRole('textbox', { name: 'Task name' });
  const surface = field.locator('..').locator('[data-mp-layer=material]');
  await page.mouse.move(700, 10);
  await field.locator('../..').evaluate((node: HTMLElement) => node.style.setProperty('--mp-feedback', '0'));
  await field.hover();
  await expect
    .poll(() => surface.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a))
    .toBeCloseTo(1, 3);
  await field.locator('../..').evaluate((node: HTMLElement) => node.style.setProperty('--mp-feedback', '1'));
  await expect
    .poll(() => surface.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a))
    .toBeGreaterThan(1);
  await field.locator('../..').evaluate((node: HTMLElement) => node.style.setProperty('--mp-feedback', '20'));
  await expect
    .poll(() => surface.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a))
    .toBeCloseTo(1.012, 3);
  await field.locator('../..').evaluate((node: HTMLElement) => node.style.setProperty('--mp-feedback', '-1'));
  await expect
    .poll(() => surface.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a))
    .toBeCloseTo(1, 3);
  await page.getByRole('button', { name: 'Toggle reduced motion' }).click();
  await field.fill('');
  await expect(surface).toHaveAttribute('data-mp-progress', '0.000');
  await field.fill('A');
  await expect(surface).toHaveAttribute('data-mp-progress', '1.000');
  expect(await field.evaluate((node) => getComputedStyle(node).transform)).toBe('none');
  await page.getByRole('button', { name: 'Task filters, 0 active' }).click();
  const popup = page.getByRole('dialog', { name: 'Filter tasks' });
  await expect(popup).toHaveAttribute('data-mp-feedback-reduced', '');
  await popup.press('Escape');
  for (const theme of ['light', 'dark']) {
    await page.evaluate((next) => (document.documentElement.dataset.mpTheme = next), theme);
    await page.setViewportSize({ width: 320, height: 780 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test('the search example filters real sample items and explains an empty result', async ({ page }) => {
  await page.goto('/checks/fields05.html?examples=en');
  const search = page.getByRole('searchbox', { name: 'Search tasks' });
  await search.fill('review');
  await expect(page.getByText('1 matching task', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Task filters, 0 active' }).click();
  await page.getByRole('checkbox', { name: 'Done' }).check();
  await expect(page.getByText('0 matching tasks', { exact: true })).toBeVisible();
  await expect(page.getByText('No tasks match. Try another search or filter.')).toBeVisible();
  await page.getByRole('checkbox', { name: 'In progress' }).check();
  await expect(page.getByText('1 matching task', { exact: true })).toBeVisible();
  await expect(page.getByText('Review designs', { exact: true })).toBeVisible();
});
