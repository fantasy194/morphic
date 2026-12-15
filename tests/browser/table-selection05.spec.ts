import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.use({ reducedMotion: 'no-preference' });

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('mixed and controlled checkboxes keep native semantics while neighboring selected rows join', async ({
  page,
}) => {
  await page.goto('/checks/table-selection05.html');
  const header = page.getByRole('checkbox', { name: 'Select all', exact: true });
  const alpha = page.getByRole('checkbox', { name: 'Select Alpha' });
  const bravo = page.getByRole('checkbox', { name: 'Select Bravo' });
  const charlie = page.getByRole('checkbox', { name: 'Select Charlie' });
  const mixed = page.getByRole('checkbox', { name: 'Rejected mixed state' });
  const refused = page.getByRole('checkbox', { name: 'Rejected unchecked state' });
  const disabled = page.getByRole('checkbox', { name: 'Disabled checkbox' });
  const row = (id: string) => page.locator(`.mp-data-row[data-row="${id}"]`);

  await expect(header).toHaveAttribute('aria-checked', 'mixed');
  expect(await header.evaluate((node: HTMLInputElement) => node.indeterminate)).toBe(true);
  await expect(row('alpha')).toHaveAttribute('data-join-next', '');
  await expect(row('bravo')).toHaveAttribute('data-join-prev', '');
  await expect(row('bravo')).not.toHaveAttribute('data-join-next');
  await expect(row('delta')).not.toHaveAttribute('data-join-prev');
  await expect(disabled).toBeDisabled();

  await mixed.click();
  await expect(page.getByTestId('rejected')).toHaveText('1');
  await expect(mixed).toHaveAttribute('aria-checked', 'mixed');
  await expect.poll(() => mixed.evaluate((node: HTMLInputElement) => node.indeterminate)).toBe(true);
  await mixed.focus();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('rejected')).toHaveText('2');
  await expect.poll(() => mixed.evaluate((node: HTMLInputElement) => node.indeterminate)).toBe(true);
  await refused.click();
  await expect(refused).not.toBeChecked();
  await expect(page.getByTestId('rejected')).toHaveText('3');
  await disabled.evaluate((node: HTMLInputElement) => node.click());
  await expect(page.getByTestId('rejected')).toHaveText('3');

  await charlie.focus();
  await page.keyboard.press('Space');
  await expect(charlie).toBeFocused();
  await expect(charlie).toBeChecked();
  await expect(header).toBeChecked();
  await expect(row('bravo')).toHaveAttribute('data-join-next', '');
  await expect(row('charlie')).toHaveAttribute('data-join-prev', '');
  await expect(row('charlie')).toHaveAttribute('data-join-next', '');
  await bravo.click();
  await expect(bravo).not.toBeChecked();
  await expect(row('alpha')).not.toHaveAttribute('data-join-next');
  await expect(row('charlie')).not.toHaveAttribute('data-join-prev');
  await expect(row('charlie')).toHaveAttribute('data-join-next', '');
  await expect(alpha).toBeChecked();
  await header.click();
  await expect(header).toBeChecked();
  await header.click();
  await expect(header).not.toBeChecked();
  expect(await header.evaluate((node: HTMLInputElement) => node.indeterminate)).toBe(false);
});

test('the dock recomputes its soft connection when direction changes without a resize', async ({ page }) => {
  await page.goto('/checks/table-selection05.html');
  const dock = page.getByRole('group', { name: 'Batch actions' });
  const path = dock.locator('path[data-mp-bridge]');
  await expect(path).toHaveCount(1);
  const leftToRight = await path.getAttribute('d');
  await page.locator('main').evaluate((node) => node.setAttribute('dir', 'rtl'));
  await expect
    .poll(async () => {
      const count = await dock.locator('.mp-data-dock__count').boundingBox();
      const actions = await dock.locator('.mp-data-dock__actions').boundingBox();
      return !!count && !!actions && count.x > actions.x;
    })
    .toBe(true);
  await expect.poll(() => path.getAttribute('d')).not.toBe(leftToRight);
  await expect(path).toHaveAttribute('filter', /^url\(#mp-joint-/);
  await expect(dock.getByRole('button', { name: 'Mark complete' })).toBeVisible();
});

test('copyable example controls the actual tasks in English and Chinese', async ({ page }) => {
  await page.goto('/checks/table-selection05.html');
  await page.getByRole('button', { name: 'Show public examples' }).click();
  const english = page.getByRole('group', { name: 'Choose tasks' });
  const all = english.getByRole('checkbox', { name: 'Select all tasks' });
  await expect(all).toHaveAttribute('aria-checked', 'mixed');
  await english.getByText('Review the design').click();
  await expect(english.getByRole('checkbox', { name: 'Review the design' })).toBeChecked();
  await expect(english.getByRole('status')).toHaveText('2 of 3 selected');
  await all.click();
  await expect(all).toBeChecked();
  await expect(english.getByRole('checkbox', { name: 'Prepare the release' })).toBeChecked();
  await all.click();
  await expect(english.getByRole('status')).toHaveText('0 of 3 selected');

  const chinese = page.getByRole('group', { name: '选择任务' });
  const allChinese = chinese.getByRole('checkbox', { name: '选择全部任务' });
  await expect(allChinese).toHaveAttribute('aria-checked', 'mixed');
  await chinese.getByText('评审设计').click();
  await expect(chinese.getByRole('status')).toHaveText('已选择 2 / 3 项');
  await allChinese.click();
  await expect(chinese.getByRole('checkbox', { name: '准备发布' })).toBeChecked();
});

test('dock follows the accepted count, keeps its controls sharp and returns focus after clearing', async ({
  page,
}) => {
  await page.goto('/checks/table-selection05.html');
  const dock = page.getByRole('group', { name: 'Batch actions' });
  await expect(dock).toHaveAttribute('data-ready', 'true');
  await expect(dock.getByRole('status')).toContainText('3 selected');
  await expect(dock.locator('path[data-mp-bridge]')).toHaveCount(1);
  await expect(dock.locator('path[data-mp-bridge]')).toHaveAttribute('filter', /^url\(#mp-joint-/);
  await expect(dock.getByRole('button', { name: 'Disabled' })).toBeDisabled();
  const action = dock.getByRole('button', { name: 'Mark complete' });
  const initialBridge = await dock.locator('path[data-mp-bridge]').getAttribute('d');
  const before = await action.boundingBox();
  await action.click();
  await expect(page.getByTestId('action')).toHaveText('complete');
  await expect(page.getByTestId('selection')).toHaveText('alpha,bravo,delta');
  await page.getByRole('checkbox', { name: 'Select Charlie' }).click();
  await expect(dock.getByRole('status')).toContainText('4 selected');
  await expect(dock.locator('.mp-data-dock__paint')).toHaveAttribute('data-mp-pulse', '');
  await expect.poll(() => dock.locator('path[data-mp-bridge]').getAttribute('d')).not.toBe(initialBridge);
  const after = await action.boundingBox();
  expect(after).toEqual(before);
  await expect(action).toHaveCSS('filter', 'none');

  await page.getByRole('button', { name: 'Toggle blur' }).click();
  await expect(dock.locator('path[data-mp-bridge]')).not.toHaveAttribute('filter');
  await page.getByRole('button', { name: 'Toggle blur' }).click();
  await expect(dock.locator('path[data-mp-bridge]')).toHaveAttribute('filter', /^url\(#mp-joint-/);

  const origin = page.getByRole('checkbox', { name: 'Select Alpha' });
  await origin.focus();
  const clear = dock.getByRole('button', { name: 'Clear selection' });
  await clear.focus();
  await clear.press('Enter');
  await expect(page.getByTestId('selection')).toHaveText('');
  await expect(origin).toBeFocused();
  await expect(page.locator('.mp-data-dock')).toBeHidden();
  await origin.click();
  await expect(page.getByRole('group', { name: 'Batch actions' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Batch actions' }).getByRole('status')).toContainText(
    '1 selected',
  );
});

test('destructive actions keep their dangerous color and remain still', async ({ page }) => {
  await page.goto('/checks/table-selection05.html');
  const dock = page.getByRole('group', { name: 'Batch actions' });
  const archive = dock.getByRole('button', { name: 'Archive' });
  await expect(archive).toHaveAttribute('data-destructive', 'true');
  await expect(archive).toHaveCSS('color', 'rgb(175, 38, 69)');
  const bounds = await archive.boundingBox();
  const material = () => archive.evaluate((node) => getComputedStyle(node, '::before').transform);
  await archive.hover();
  expect(await material()).toBe('none');
  await page.mouse.down();
  expect(await material()).toBe('none');
  expect(await archive.boundingBox()).toEqual(bounds);
  await page.mouse.up();
  await expect(page.getByTestId('action')).toHaveText('archive');
  await expect(page.getByTestId('selection')).toHaveText('alpha,bravo,delta');
});

test('feedback changes only painted backgrounds and respects reduced motion', async ({ page }) => {
  await page.goto('/checks/table-selection05.html');
  const target = page.getByRole('checkbox', { name: 'Select Alpha' });
  const box = target.locator('+ .mp-data-checkbox__box');
  const getScale = () =>
    box.evaluate((node) => {
      const transform = getComputedStyle(node, '::before').transform;
      return transform === 'none' ? 1 : new DOMMatrixReadOnly(transform).a;
    });
  await target.hover();
  await expect.poll(getScale).toBeGreaterThan(1.04);
  await page.locator('main').evaluate((node) => node.style.setProperty('--mp-feedback', '5'));
  await expect.poll(getScale).toBeCloseTo(1.12, 2);
  await page.locator('main').evaluate((node) => node.style.setProperty('--mp-feedback', '-2'));
  await expect.poll(getScale).toBe(1);
  await page.locator('main').evaluate((node) => node.style.setProperty('--mp-feedback', '1'));
  await expect.poll(getScale).toBeGreaterThan(1.04);
  const bounds = await target.boundingBox();
  await page.mouse.down();
  await expect.poll(getScale).toBeLessThan(0.95);
  expect(await target.boundingBox()).toEqual(bounds);
  await page.mouse.up();

  const standalone = page.getByRole('checkbox', { name: 'Standalone reduced motion' });
  await standalone.hover();
  await expect(standalone.locator('xpath=..')).toHaveAttribute('data-mp-feedback-reduced', '');
  const standaloneScale = await standalone.locator('+ .mp-data-checkbox__box').evaluate((node) => {
    const transform = getComputedStyle(node, '::before').transform;
    return transform === 'none' ? 1 : new DOMMatrixReadOnly(transform).a;
  });
  expect(standaloneScale).toBe(1);

  await page.getByRole('button', { name: 'Toggle feedback' }).click();
  await target.hover();
  await expect.poll(getScale).toBe(1);
  await page.getByRole('button', { name: 'Toggle feedback' }).click();
  await target.check();
  await page.getByRole('button', { name: 'Toggle reduced motion' }).click();
  await target.hover();
  await expect.poll(getScale).toBe(1);
  const row = target.locator('xpath=ancestor::tr');
  await expect(row.locator('.mp-data-rail')).toHaveAttribute('data-reduced-motion', 'true');
  await target.click();
  await expect(row.locator('.mp-data-rail')).toHaveCSS('opacity', '0');
});

test('selection is usable at a narrow width in both themes and passes automated accessibility checks', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto('/checks/table-selection05.html');
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Toggle theme' }).click();
    const dock = page.getByRole('group', { name: 'Batch actions' });
    await expect(dock.getByRole('button', { name: 'Clear selection' })).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      viewport: innerWidth,
      document: document.documentElement.scrollWidth,
    }));
    expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
    const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(accessibility.violations).toEqual([]);
  }
});
