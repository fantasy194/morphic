import { expect, test, type Locator } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const fixture = '/checks/parts05.html';
const accepted = (page: import('@playwright/test').Page) =>
  page.getByRole('region', { name: 'Accepted pages' }).getByRole('navigation', { name: 'Pagination' });
const progressScale = (locator: Locator) =>
  locator.evaluate((node) => new DOMMatrixReadOnly(getComputedStyle(node).transform).a);
const pseudoScale = (locator: Locator) =>
  locator.evaluate((node) => new DOMMatrixReadOnly(getComputedStyle(node, '::before').transform).a);

test('pagination follows accepted state, keeps a bounded page window and handles an empty result', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(fixture);
  const nav = accepted(page);
  const refused = page.getByRole('region', { name: 'Refused pages' }).getByRole('navigation');
  await expect(nav.getByRole('button', { name: 'Page 1', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(nav.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  await nav.getByRole('button', { name: 'Page 3', exact: true }).click();
  await expect(nav.getByRole('button', { name: 'Page 3', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await refused.getByRole('button', { name: 'Page 2', exact: true }).click();
  await expect(refused.getByRole('button', { name: 'Page 1', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByRole('button', { name: 'Many pages' }).click();
  await expect(nav.getByRole('button', { name: 'Page 10000', exact: true })).toBeVisible();
  expect(await nav.getByRole('button').count()).toBeLessThanOrEqual(7);
  const horizontal = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(horizontal.document).toBe(horizontal.viewport);
  await page.getByRole('button', { name: 'Empty pages' }).click();
  await expect(nav.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  await expect(nav.getByRole('button', { name: 'Next page' })).toBeDisabled();
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(0);
});

test('the highlight travels on accepted page changes and reduced motion snaps it into place', async ({
  page,
}) => {
  await page.goto(fixture);
  const nav = accepted(page);
  await nav.getByRole('button', { name: 'Page 3', exact: true }).click();
  const highlight = nav.locator('.mp-data-page-indicator');
  await expect(highlight).toHaveAttribute('data-mp-phase', /expand|travel|contract/);
  await nav.getByRole('button', { name: 'Page 2', exact: true }).click();
  await expect(nav.getByRole('button', { name: 'Page 2', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(highlight).not.toHaveAttribute('data-mp-phase', /./, { timeout: 5000 });
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await nav.getByRole('button', { name: 'Page 3', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(nav.getByRole('button', { name: 'Page 3', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(highlight).not.toHaveAttribute('data-mp-phase', /./);
  await expect(nav.getByRole('button', { name: 'Page 3', exact: true })).toBeFocused();
});

test('progress exposes the accepted value immediately and settles its material and rolling number', async ({
  page,
}) => {
  await page.goto(fixture);
  const bar = page.getByRole('progressbar', { name: 'Task progress' });
  const fill = bar.locator('.mp-data-progress-fill');
  await expect(bar).toHaveAttribute('aria-valuenow', '28');
  await expect(page.getByRole('progressbar', { name: 'Unbounded progress' })).toHaveAttribute(
    'aria-valuenow',
    '100',
  );
  await expect(page.getByRole('progressbar', { name: 'Invalid progress' })).not.toHaveAttribute(
    'aria-valuenow',
  );
  await expect(page.getByRole('progressbar', { name: 'Invalid progress' })).toHaveAttribute(
    'data-indeterminate',
    'true',
  );
  await page.getByRole('button', { name: 'Progress 83' }).click();
  await expect(bar).toHaveAttribute('aria-valuenow', '83');
  await expect.poll(() => progressScale(fill)).toBeGreaterThan(0.3);
  await expect.poll(() => progressScale(fill), { timeout: 5000 }).toBeGreaterThan(0.829);
  await expect(bar.locator('.mp-rolling-sr')).toHaveText('83%');
  await page.getByRole('button', { name: 'Complete', exact: true }).click();
  await expect(bar).toHaveAttribute('data-status', 'complete');
  await expect(bar).toHaveAttribute('aria-valuetext', '100%, complete');
  await page.getByRole('button', { name: 'Block', exact: true }).click();
  await expect(bar).toHaveAttribute('data-status', 'blocked');
  await expect(bar).toHaveAttribute('aria-valuenow', '45');
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await expect.poll(() => progressScale(fill)).toBeCloseTo(0.45, 3);
});

test('a row menu uses a portal, returns focus and does not activate disabled actions', async ({ page }) => {
  await page.goto(fixture);
  const trigger = page.getByRole('button', { name: 'Actions for M-001' });
  await trigger.click();
  const menu = page.getByRole('menu', { name: 'Actions for M-001' });
  await expect(menu).toBeVisible();
  expect(
    await page
      .getByTestId('table')
      .evaluate((table) => table.contains(document.querySelector('[role="menu"]'))),
  ).toBe(false);
  await expect(menu).toHaveAttribute('data-mp-theme', 'light');
  await expect(menu.getByRole('menuitem', { name: 'Unavailable action' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.press('ArrowDown');
  await expect(menu).toBeVisible();
  await menu.getByRole('menuitem', { name: 'Copy task ID' }).click();
  await expect(page.getByTestId('action')).toHaveText('copy');
  await expect(menu).toBeHidden();
  await trigger.click();
  await page.getByTestId('outside').focus();
  await page.getByTestId('outside').click();
  await expect(menu).toBeHidden();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.activeElement === document.body ||
          document.activeElement?.getAttribute('data-testid') === 'outside',
      ),
    )
    .toBe(true);
});

test('the source-connected menu flips above a row when it reaches the viewport edge', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 430 });
  await page.goto(fixture);
  const trigger = page.getByRole('button', { name: 'Actions for M-001' });
  await trigger.evaluate((element) => element.scrollIntoView({ block: 'end', inline: 'nearest' }));
  await trigger.click();
  const menu = page.getByRole('menu', { name: 'Actions for M-001' });
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute('data-side', 'top');
  const source = await trigger.boundingBox();
  const surface = await menu.boundingBox();
  expect(source && surface && surface.y + surface.height <= source.y + 1).toBe(true);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('right-click and Shift+F10 open the owning row while input context menus remain native', async ({
  page,
}) => {
  await page.goto(fixture);
  const row = page.getByTestId('row');
  const trigger = page.getByRole('button', { name: 'Actions for M-001' });
  const menu = page.getByRole('menu', { name: 'Actions for M-001' });
  await row.locator('td').first().click({ button: 'right' });
  await expect(menu).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await row.focus();
  await page.keyboard.press('Shift+F10');
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(row).toBeFocused();
  await page.keyboard.press('Shift+F10');
  await page.getByTestId('outside').focus();
  await page.getByTestId('outside').click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.activeElement === document.body ||
          document.activeElement?.getAttribute('data-testid') === 'outside',
      ),
    )
    .toBe(true);
  await page.getByRole('textbox', { name: 'Row draft' }).click({ button: 'right' });
  await expect(menu).toBeHidden();
});

test('row context opens from a visible cell and closes if the source leaves the scroll area', async ({
  page,
}) => {
  await page.goto(fixture);
  const scrollArea = page.getByTestId('table').locator('..');
  const row = page.getByTestId('row');
  const trigger = page.getByRole('button', { name: 'Actions for M-001' });
  const menu = page.getByRole('menu', { name: 'Actions for M-001' });
  await scrollArea.evaluate((element) => (element.scrollLeft = 0));
  await row.locator('td').first().click({ button: 'right' });
  await expect(menu).toBeVisible();
  expect(await scrollArea.evaluate((element) => element.scrollLeft)).toBe(0);
  await page.keyboard.press('Escape');
  await trigger.click();
  await expect(menu).toBeVisible();
  await scrollArea.evaluate((element) => (element.scrollLeft = 0));
  await expect(menu).toBeHidden();
  expect(await scrollArea.evaluate((element) => element.scrollLeft)).toBe(0);
});

test('theme and configurable press feedback affect paint without moving the targets', async ({ page }) => {
  await page.goto(fixture);
  const trigger = page.getByRole('button', { name: 'Actions for M-001' });
  await trigger.hover();
  await expect.poll(() => pseudoScale(trigger)).toBeGreaterThan(1.02);
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-mp-theme]')!.style.setProperty('--mp-feedback', '20');
  });
  await expect.poll(() => pseudoScale(trigger)).toBeGreaterThan(1.055);
  await expect.poll(() => pseudoScale(trigger)).toBeLessThan(1.07);
  const before = await trigger.boundingBox();
  await page.mouse.down();
  await expect.poll(() => pseudoScale(trigger)).toBeLessThan(0.96);
  expect(await trigger.boundingBox()).toEqual(before);
  await page.mouse.up();
  const menu = page.getByRole('menu', { name: 'Actions for M-001' });
  await expect(menu).toBeVisible();
  await page.evaluate(() => {
    const scope = document.querySelector<HTMLElement>('[data-mp-theme]')!;
    scope.dataset.mpTheme = 'dark';
    scope.style.setProperty('--mp-feedback', '0');
    scope.style.setProperty('--mp-feedback-duration', '80ms');
  });
  await expect(menu).toHaveAttribute('data-mp-theme', 'dark');
  await expect(menu).toHaveCSS('--mp-feedback', '0');
  await expect(menu).toHaveCSS('--mp-feedback-duration', '80ms');
  await page.keyboard.press('Escape');
  await trigger.hover();
  await expect.poll(() => pseudoScale(trigger)).toBeCloseTo(1, 3);
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-mp-theme]')!.style.setProperty('--mp-feedback', '1');
  });
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await trigger.hover();
  expect(await pseudoScale(trigger)).toBe(1);
});

test('keyboard activation holds and releases the menu material without moving the trigger', async ({
  page,
}) => {
  await page.goto(fixture);
  const trigger = page.getByRole('button', { name: 'Actions for M-001' });
  await trigger.focus();
  const before = await trigger.boundingBox();
  await page.keyboard.down('Space');
  await expect(trigger).toHaveAttribute('data-mp-pressed', 'true');
  await expect.poll(() => pseudoScale(trigger)).toBeLessThan(0.97);
  expect(await trigger.boundingBox()).toEqual(before);
  await page.keyboard.up('Space');
  await expect(trigger).not.toHaveAttribute('data-mp-pressed');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('a destructive action remains still but stays available with clear focus and color', async ({
  page,
}) => {
  await page.goto(fixture);
  await page.getByRole('button', { name: 'Actions for M-001' }).click();
  const item = page.getByRole('menuitem', { name: 'Remove task' });
  await expect(item).toHaveAttribute('data-destructive', 'true');
  await item.hover();
  await expect.poll(() => pseudoScale(item)).toBe(1);
  await page.mouse.down();
  expect(await pseudoScale(item)).toBe(1);
  await page.mouse.up();
  await expect(page.getByTestId('action')).toHaveText('remove');
});

test('the public examples work in English and Chinese at narrow widths', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const locale of ['en', 'zh']) {
    const zh = locale === 'zh';
    await page.goto(fixture + '?examples=' + locale);
    const pagination = page.getByRole('region', { name: 'Pagination example' });
    await pagination.getByRole('button', { name: zh ? '下一页' : 'Next page' }).click();
    await expect(pagination).toContainText(zh ? '实现表单' : 'Build the form');
    const progress = page.getByRole('region', { name: 'Progress example' });
    await progress.getByRole('button', { name: zh ? '推进 20%' : 'Advance 20%' }).click();
    await expect(progress.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '60');
    const rows = page.getByRole('region', { name: 'Row menu example' });
    await rows.getByRole('button', { name: zh ? 'TASK-01 的操作' : 'Actions for TASK-01' }).click();
    await page.getByRole('menuitem', { name: zh ? '标记完成' : 'Mark as done' }).click();
    await expect(rows).toContainText(zh ? 'TASK-01 已标记完成' : 'TASK-01 marked done');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
});

test('the public examples and open menu pass automated accessibility checks in both themes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const theme of ['light', 'dark']) {
    await page.goto(fixture + '?examples=en');
    await page.evaluate((value) => (document.documentElement.dataset.mpTheme = value), theme);
    const examples = await new AxeBuilder({ page }).include('#root').analyze();
    expect(examples.violations).toEqual([]);
    await page.getByRole('button', { name: 'Actions for TASK-01' }).click();
    const menu = await new AxeBuilder({ page }).include('[role="menu"]').analyze();
    expect(menu.violations).toEqual([]);
  }
});
