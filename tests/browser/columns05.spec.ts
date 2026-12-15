import { expect, test, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const fixture = (page: Page) => page.getByRole('region', { name: 'Task table', exact: true });

async function center(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Missing drag target');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
}

async function begin(page: Page, name: string) {
  const grip = await center(fixture(page).getByRole('button', { name: `Move ${name} column` }));
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  return grip;
}

async function choose(page: Page, region: Locator, name: string, option: string) {
  const field = region.getByRole('combobox', { name });
  await field.click();
  await page.getByRole('option', { name: option, exact: true }).click();
  await expect(field).toHaveAttribute('aria-expanded', 'false');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/checks/columns05.html');
});

test('keyboard controls reorder and group while preserving parent-owned semantics', async ({ page }) => {
  const region = fixture(page);
  await region.getByRole('button', { name: 'Move Owner column' }).click();
  const selected = region.getByRole('combobox', { name: 'Column to move' });
  await expect(selected).toBeFocused();
  await expect(selected).toContainText('Owner');
  await region.getByRole('button', { name: 'Move column earlier' }).click();
  await expect(region.getByTestId('order')).toHaveText('task,owner,status,estimate');
  await expect(region.locator('[aria-live="polite"]')).toContainText('Task, Owner, Status, Estimate');
  await choose(page, region, 'Group by column', 'Status');
  await expect(region.getByTestId('group')).toHaveText('status');
  await expect(region.locator('[aria-live="polite"]')).toContainText('Grouped by Status');
  await choose(page, region, 'Group by column', 'No grouping');
  await expect(region.locator('[aria-live="polite"]')).toContainText('Grouping cleared');
  await selected.press('Escape');
  await expect(selected).toBeHidden();
  await expect(region.getByRole('button', { name: 'Move Owner column' })).toBeFocused();
  await expect(region.locator('th[data-mp-column-id="task"]')).toHaveAttribute('aria-sort', 'ascending');
  await region.getByRole('button', { name: 'Sort Status' }).click();
  await expect(region.locator('th[data-mp-column-id="status"]')).toHaveAttribute('aria-sort', 'ascending');
});

test('feedback affects only the material and honors both global strength and reduced motion', async ({
  page,
}) => {
  const region = fixture(page);
  const grip = region.getByRole('button', { name: 'Move Status column' });
  const bounds = await grip.boundingBox();
  await grip.hover();
  await expect
    .poll(() => grip.evaluate((node) => getComputedStyle(node, '::before').transform))
    .not.toBe('matrix(1, 0, 0, 1, 0, 0)');
  const after = await grip.boundingBox();
  expect(after).toEqual(bounds);
  await page.locator('main').evaluate((node) => node.style.setProperty('--mp-feedback', '0'));
  await expect
    .poll(() => grip.evaluate((node) => getComputedStyle(node, '::before').transform))
    .toBe('matrix(1, 0, 0, 1, 0, 0)');
  await page.locator('main').evaluate((node) => node.style.setProperty('--mp-feedback', '1.5'));
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await grip.hover();
  const feedback = await grip.evaluate((node) =>
    getComputedStyle(node.closest('th')!).getPropertyValue('--mp-feedback-effective').trim(),
  );
  expect(feedback).toBe('0');
  expect(await grip.evaluate((node) => getComputedStyle(node, '::before').transitionDuration)).toBe('0s');
});

test('dragging near the scroll edge reveals off-screen columns and stops after cancellation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  const region = fixture(page);
  const scroll = region.locator('.fixture-scroll');
  const start = await begin(page, 'Task');
  const box = await scroll.boundingBox();
  if (!box) throw new Error('Missing scroll viewport');
  await page.mouse.move(box.x + box.width - 3, start.y, { steps: 8 });
  await expect.poll(() => scroll.evaluate((element) => element.scrollLeft)).toBeGreaterThan(30);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  const settled = await scroll.evaluate((element) => element.scrollLeft);
  await page.waitForTimeout(200);
  expect(await scroll.evaluate((element) => element.scrollLeft)).toBe(settled);
  await expect(region.getByTestId('order')).toHaveText('task,status,owner,estimate');
});

test('an uncooperative host retains its column order and grouping', async ({ page }) => {
  const region = page.getByRole('region', { name: 'Host refuses changes' });
  await region.getByRole('button', { name: 'Move Owner column' }).click();
  await region.getByRole('button', { name: 'Move column earlier' }).click();
  await expect(region.getByTestId('reject-order')).toHaveText('task,status,owner,estimate');
  await choose(page, region, 'Group by column', 'Status');
  await expect(region.getByRole('combobox', { name: 'Group by column' })).toContainText('No grouping');
  await expect(region.getByTestId('reject-group')).toHaveText('none');
  await expect(region.locator('[aria-live="polite"]')).toBeEmpty();
});

test('keyboard moves preserve focus at both boundaries and a refused move keeps its focus', async ({
  page,
}) => {
  const region = fixture(page);
  await region.getByRole('button', { name: 'Move Status column' }).focus();
  await page.keyboard.press('Enter');
  const choice = region.getByRole('combobox', { name: 'Column to move' });
  await expect(choice).toContainText('Status');
  const earlier = region.getByRole('button', { name: 'Move column earlier' });
  const later = region.getByRole('button', { name: 'Move column later' });
  await earlier.focus();
  await page.keyboard.press('Enter');
  await expect(region.getByTestId('order')).toHaveText('status,task,owner,estimate');
  await expect(earlier).toBeDisabled();
  await expect(choice).toBeFocused();
  await later.focus();
  for (let count = 0; count < 3; count++) await page.keyboard.press('Enter');
  await expect(region.getByTestId('order')).toHaveText('task,owner,estimate,status');
  await expect(later).toBeDisabled();
  await expect(choice).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(region.getByTestId('order')).toHaveText('task,owner,estimate,status');
  await expect(page.getByRole('option', { name: 'Status', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(choice).toBeFocused();
  await expect(page.getByRole('option')).toHaveCount(0);
  await expect(choice).toBeVisible();
  await choice.press('Escape');
  await expect(choice).toBeHidden();

  const refused = page.getByRole('region', { name: 'Host refuses changes' });
  await refused.getByRole('button', { name: 'Move Status column' }).click();
  const unchanged = refused.getByRole('button', { name: 'Move column earlier' });
  await unchanged.focus();
  await page.keyboard.press('Enter');
  await expect(refused.getByTestId('reject-order')).toHaveText('task,status,owner,estimate');
  await expect(unchanged).toBeFocused();
  await expect(unchanged).toBeEnabled();
});

test('pressing an outside input closes the compact select without stealing its focus', async ({ page }) => {
  const group = fixture(page).getByRole('combobox', { name: 'Group by column' });
  await group.click();
  await expect(page.getByRole('option', { name: 'No grouping', exact: true })).toBeFocused();
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.setAttribute('aria-label', 'Outside target');
    document.querySelector('.settings')!.append(input);
  });
  const outside = page.getByRole('textbox', { name: 'Outside target' });
  await outside.click();
  await expect(group).toHaveAttribute('aria-expanded', 'false');
  await expect(outside).toBeFocused();
  await expect(page.getByRole('option')).toHaveCount(0);
});

test('compact selects keep the shared geometry and support empty and single-column tables', async ({
  page,
}) => {
  const region = fixture(page);
  const group = region.getByRole('combobox', { name: 'Group by column' });
  await expect(group).toHaveCSS('height', '36px');
  const material = region.locator('.mp-table-group-select .mp-select-field-surface');
  const source = await material.evaluate((node: SVGSVGElement) => {
    const bounds = node.getBBox();
    return { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
  });
  expect(source.y).toBeGreaterThanOrEqual(-1);
  expect(source.y + source.height).toBeLessThanOrEqual(37);
  await group.click();
  const popup = page.locator('.mp-select-popup[data-mp-select-size="compact"]');
  await expect(popup.locator('.mp-select-sheet')).toBeVisible();
  await expect(popup.locator('path[d*="NaN"],path[d*="Infinity"]')).toHaveCount(0);
  await expect(page.getByRole('option', { name: 'Status', exact: true })).toHaveCSS('filter', 'none');
  await page.getByRole('option', { name: 'No grouping', exact: true }).click();

  await page.getByText('Additional column states').click();
  const single = page.getByRole('region', { name: 'One column' });
  await expect(single.getByRole('button', { name: 'Reorder columns' })).toBeDisabled();
  await expect(single.getByRole('combobox', { name: 'Group by column' })).toBeEnabled();
  await single.getByRole('button', { name: 'Move Status column' }).click();
  await page.getByRole('option', { name: 'Status', exact: true }).click();
  await expect(single.getByTestId('group')).toHaveText('status');

  const locked = page.getByRole('region', { name: 'One non-groupable column' });
  await expect(locked.getByRole('button', { name: 'Move Task column' })).toBeDisabled();
  await expect(locked.getByRole('combobox', { name: 'Group by column' })).toBeDisabled();
  await expect(locked.getByRole('button', { name: 'Reorder columns' })).toBeDisabled();

  const none = page.getByRole('region', { name: 'No groupable columns' });
  await expect(none.getByRole('combobox', { name: 'Group by column' })).toBeDisabled();
  await expect(none.getByRole('button', { name: 'Reorder columns' })).toBeEnabled();
  await expect(none.getByText('No columns to group')).toBeVisible();
  const empty = page.getByRole('region', { name: 'No columns' });
  await expect(empty.getByRole('combobox', { name: 'Group by column' })).toBeDisabled();
  await expect(empty.getByRole('button', { name: 'Reorder columns' })).toBeDisabled();
});

test('a drag previews a column boundary and only reorders when released', async ({ page }) => {
  const region = fixture(page);
  const source = await begin(page, 'Status');
  const target = await center(region.locator('th[data-mp-column-id="task"]'));
  await page.mouse.move(target.box.x + 10, source.y, { steps: 8 });
  await expect(region.getByTestId('order')).toHaveText('task,status,owner,estimate');
  await expect(region.locator('th[data-mp-column-id="task"] .mp-table-column-marker')).toHaveAttribute(
    'data-side',
    'left',
  );
  await expect(page.locator('.mp-table-drag-label')).toHaveText('Status');
  await page.mouse.up();
  await expect(region.getByTestId('order')).toHaveText('status,task,owner,estimate');
  await expect(page.locator('.mp-table-drag-label')).toHaveCount(0);
  const moved = region.getByRole('button', { name: 'Move Status column' });
  await moved.focus();
  await moved.press('Enter');
  await expect(region.getByRole('combobox', { name: 'Column to move' })).toContainText('Status');
});

test('a groupable header connects while approaching and groups only on release', async ({ page }) => {
  const region = fixture(page);
  const source = await begin(page, 'Status');
  const zone = await center(region.locator('.mp-table-group-zone'));
  await page.mouse.move(source.x + 20, zone.box.y + zone.box.height + 25, { steps: 6 });
  await expect(page.locator('.mp-table-drag-bridge path[data-mp-bridge]')).toBeAttached();
  await expect(page.locator('.mp-table-drag-bridge [filter]:not(path[data-mp-bridge])')).toHaveCount(0);
  await expect(region.getByTestId('group')).toHaveText('none');
  await page.mouse.move(source.x, zone.y, { steps: 6 });
  await expect(region.locator('.mp-table-group-zone')).toHaveAttribute('data-mp-group-preview', '');
  await expect(region.getByTestId('group')).toHaveText('none');
  await page.mouse.up();
  await expect(region.getByTestId('group')).toHaveText('status');
  await expect(region.getByRole('combobox', { name: 'Group by column' })).toContainText('Status');
});

test('zero attraction removes the approaching bridge while an explicit drop still groups', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Toggle attraction' }).click();
  const region = fixture(page);
  const source = await begin(page, 'Status');
  const zone = await center(region.locator('.mp-table-group-zone'));
  await page.mouse.move(source.x + 20, zone.box.y + zone.box.height + 25, { steps: 6 });
  await expect(page.locator('.mp-table-drag-label')).toHaveText('Status');
  await expect(page.locator('.mp-table-drag-bridge')).toHaveCount(0);
  await page.mouse.move(source.x, zone.y, { steps: 6 });
  await page.mouse.up();
  await expect(region.getByTestId('group')).toHaveText('status');
});

test('bridge stays finite through its range and keeps text outside the blur filter', async ({ page }) => {
  const region = fixture(page);
  const source = await begin(page, 'Status');
  const zone = await center(region.locator('.mp-table-group-zone'));
  for (const gap of [1, 5, 10, 15, 20, 25]) {
    await page.mouse.move(source.x + 20, zone.box.y + zone.box.height + 18 + gap, { steps: 4 });
    const bridge = page.locator('.mp-table-drag-bridge path[data-mp-bridge]');
    await expect(bridge).toBeAttached();
    await expect(bridge).toHaveAttribute('filter', /url/);
    await expect(bridge).not.toHaveAttribute('d', /NaN|Infinity/);
    await expect(page.locator('.mp-table-drag-label')).toHaveCSS('filter', 'none');
  }
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.getByRole('button', { name: 'Toggle fusion blur' }).click();
  const second = await begin(page, 'Status');
  await page.mouse.move(second.x + 20, zone.box.y + zone.box.height + 25, { steps: 4 });
  await expect(page.locator('.mp-table-drag-bridge path[data-mp-bridge]')).not.toHaveAttribute(
    'filter',
    /url/,
  );
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.getByRole('button', { name: 'Toggle fusion blur' }).click();
  const third = await begin(page, 'Status');
  await page.mouse.move(third.x + 20, zone.box.y + zone.box.height + 25, { steps: 4 });
  await expect(page.locator('.mp-table-drag-bridge path[data-mp-bridge]')).toHaveAttribute('filter', /url/);
  await expect(page.locator('.mp-table-drag-label')).toHaveCSS('filter', 'none');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(region.getByTestId('group')).toHaveText('none');
});

test('Escape, pointer cancellation and a non-groupable column never commit', async ({ page }) => {
  const region = fixture(page);
  await page.evaluate(() => {
    document.addEventListener(
      'pointerdown',
      (event) => document.documentElement.setAttribute('data-test-pointer', String(event.pointerId)),
      true,
    );
  });
  const source = await begin(page, 'Owner');
  const target = await center(region.locator('th[data-mp-column-id="task"]'));
  await page.mouse.move(target.box.x + 10, source.y, { steps: 6 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(region.getByTestId('order')).toHaveText('task,status,owner,estimate');
  await expect(page.locator('.mp-table-drag-label')).toHaveCount(0);
  const next = await begin(page, 'Owner');
  await page.mouse.move(target.box.x + 10, next.y, { steps: 6 });
  await expect(page.locator('.mp-table-drag-label')).toHaveText('Owner');
  const pointerId = Number(await page.locator('html').getAttribute('data-test-pointer'));
  await region
    .getByRole('button', { name: 'Move Owner column' })
    .dispatchEvent('pointercancel', { pointerId });
  await expect(page.locator('.mp-table-drag-label')).toHaveCount(0);
  await page.mouse.up();
  await expect(region.getByTestId('order')).toHaveText('task,status,owner,estimate');
  const task = await begin(page, 'Task');
  const zone = await center(region.locator('.mp-table-group-zone'));
  await page.mouse.move(task.x, zone.y, { steps: 6 });
  await expect(region.locator('.mp-table-group-zone')).not.toHaveAttribute('data-mp-group-preview');
  await page.mouse.up();
  await expect(region.getByTestId('group')).toHaveText('none');
});

test('touch and keyboard alternatives fit a narrow dark viewport with reduced motion', async ({
  browser,
  browserName,
}) => {
  const context = await browser.newContext({
    viewport: { width: 320, height: 780 },
    hasTouch: true,
    isMobile: browserName !== 'firefox',
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    await page.goto('/checks/columns05.html');
    await page.getByRole('button', { name: 'Toggle theme' }).tap();
    await page.getByRole('button', { name: 'Change shape' }).tap();
    const region = fixture(page);
    await region.getByRole('button', { name: 'Reorder columns' }).tap();
    await expect(region.locator('.mp-table-group-short').first()).toBeVisible();
    const compactField = await region.getByRole('combobox', { name: 'Group by column' }).boundingBox();
    const compactButton = await region.getByRole('button', { name: 'Reorder columns' }).boundingBox();
    if (!compactField || !compactButton) throw new Error('Missing compact controls');
    expect(Math.abs(compactField.y - compactButton.y)).toBeLessThan(1);
    await choose(page, region, 'Column to move', 'Status');
    await region.getByRole('button', { name: 'Move column earlier' }).tap();
    await expect(region.getByTestId('order')).toHaveText('status,task,owner,estimate');
    await choose(page, region, 'Group by column', 'Owner');
    await expect(region.getByTestId('group')).toHaveText('owner');
    const sizes = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(sizes[0]).toBe(sizes[1]);
    await expect(region.locator('.mp-table-group-zone')).toHaveCSS('--mp-corner-scale', '0.4');
  } finally {
    await context.close();
  }
});

test('column controls pass automated accessibility checks in both themes', async ({ page }) => {
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Toggle theme' }).click();
    const region = fixture(page);
    if (theme === 'light') await region.getByRole('button', { name: 'Reorder columns' }).click();
    const result = await new AxeBuilder({ page }).include('main').analyze();
    expect(result.violations.map((violation) => violation.id)).toEqual([]);
  }
});
