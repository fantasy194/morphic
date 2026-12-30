import { expect, test, type Locator } from '@playwright/test';

// Compare logical content edges, so different text weights and glyph shapes do
// not affect the measurement. Inputs and display values use the same origin.
async function inlineStart(locator: Locator, content = true) {
  return locator.evaluate((node, includePadding) => {
    const rect = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    const rtl = style.direction === 'rtl';
    const inset = includePadding
      ? parseFloat(rtl ? style.paddingRight : style.paddingLeft) +
        parseFloat(rtl ? style.borderRightWidth : style.borderLeftWidth)
      : 0;
    return rtl ? rect.right - inset : rect.left + inset;
  }, content);
}

test.describe('touch at a narrow width', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 800 } });

  test('editing and accepting a long value keeps both columns aligned', async ({ page }) => {
    await page.goto('/#/components/MorphicCell');
    const table = page.getByRole('table', { name: 'Project tasks' });
    const header = table.getByRole('columnheader', { name: 'Task', exact: true });
    const ownerHeader = table.getByRole('columnheader', { name: 'Owner', exact: true });
    const owner = table.locator('tbody td').nth(1);
    const display = table.locator('[data-slot="table-cell-value"]');
    const edit = table.getByRole('button', { name: 'Edit Task title' });
    const target = (await edit.boundingBox())!;
    expect(target.width).toBeGreaterThanOrEqual(32);
    expect(target.height).toBeGreaterThanOrEqual(34);
    await edit.tap();
    const input = table.getByRole('textbox', { name: 'Task title' });
    await expect(input).toBeFocused();
    await aligned(header, input);
    const next = 'Prepare the complete project brief with a detailed timeline';
    await input.fill(next);
    await table.getByRole('button', { name: 'Save Task title' }).tap();
    await expect(display).toHaveText(next);
    await aligned(header, display);
    await aligned(ownerHeader, owner);
    await expect(owner).toHaveText('Halo');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});

async function aligned(first: Locator, second: Locator, firstContent = true) {
  expect(Math.abs((await inlineStart(first, firstContent)) - (await inlineStart(second)))).toBeLessThan(0.75);
}

for (const direction of ['ltr', 'rtl'] as const) {
  test(`standalone example aligns both column headers with values and editing (${direction})`, async ({
    page,
  }) => {
    if (direction === 'rtl') await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.goto('/#/components/MorphicCell');
    if (direction === 'rtl') await page.evaluate(() => (document.documentElement.dataset.mpTheme = 'dark'));
    const table = page.getByRole('table', { name: 'Project tasks' });
    await expect(table).toBeVisible();
    await table.evaluate((node, dir) => node.setAttribute('dir', dir), direction);
    const taskHeader = table.getByRole('columnheader', { name: 'Task', exact: true });
    const ownerHeader = table.getByRole('columnheader', { name: 'Owner', exact: true });
    const owner = table.locator('tbody td').nth(1);
    const display = table.locator('[data-slot="table-cell-value"]');
    const edit = table.getByRole('button', { name: 'Edit Task title' });
    await aligned(taskHeader, display);
    await aligned(ownerHeader, owner);

    await edit.click();
    const input = table.getByRole('textbox', { name: 'Task title' });
    await expect(input).toBeFocused();
    await aligned(taskHeader, input);
    await input.fill('');
    await input.press('Enter');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await aligned(taskHeader, input);
    await input.fill('A long title that remains editable when the available width is narrow');
    await page.setViewportSize({ width: 320, height: 800 });
    await aligned(taskHeader, input);
    expect((await input.boundingBox())!.width).toBeGreaterThan(0);
    await input.press('Escape');
    await expect(edit).toBeFocused();
    await expect(display).toHaveText('Prepare the project brief');
    await aligned(taskHeader, display);
    await aligned(ownerHeader, owner);
  });

  test(`MorphicTable aligns editable rows after selection and sorting (${direction})`, async ({ page }) => {
    if (direction === 'rtl') await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.goto('/#/components/data');
    if (direction === 'rtl') await page.evaluate(() => (document.documentElement.dataset.mpTheme = 'dark'));
    const table = page.getByRole('table', { name: 'Project tasks' });
    await expect(table).toBeVisible();
    await table.evaluate((node, dir) => node.setAttribute('dir', dir), direction);
    const titleHeader = table.locator('[data-mp-column-id="title"] .mp-data-sort > span');
    const row = table.locator('tr[data-row-id="MT-141"]');
    const display = row.locator('[data-column="title"] [data-slot="table-cell-value"]');
    const teamHeader = table.locator('[data-mp-column-id="team"] .mp-data-sort > span');
    const team = row.locator('[data-column="team"]');
    await expect(row).toHaveAttribute('data-selected', 'true');
    await aligned(titleHeader, display, false);
    await aligned(teamHeader, team, false);
    // The host can change the spacing scale; both sides use the same inset.
    await table.evaluate((node) => node.style.setProperty('--mp-spacing', '3px'));
    await aligned(titleHeader, display, false);
    await aligned(teamHeader, team, false);
    await table.locator('tr[data-row-id="MT-142"] input[type="checkbox"]').check();
    await expect(table.locator('tr[data-row-id="MT-142"]')).toHaveAttribute('data-selected', 'true');
    await table.locator('[data-mp-column-id="title"] .mp-data-sort').click();
    await expect(table.locator('[data-mp-column-id="title"]')).toHaveAttribute('aria-sort', 'ascending');
    await aligned(
      titleHeader,
      table.locator('tr[data-row-id] [data-column="title"] [data-slot="table-cell-value"]').first(),
      false,
    );
    // Sorting can put the selected row on another page. Search brings it back
    // without changing the accepted selection or sort.
    await page
      .locator('[data-slot="table-container"][aria-label="Project tasks"] input[type="search"]')
      .fill('MT-141');
    await expect(row).toHaveAttribute('data-selected', 'true');
    await aligned(titleHeader, display, false);

    await row.getByRole('button', { name: 'Edit Task · MT-141' }).click();
    const input = row.getByRole('textbox', { name: 'Task · MT-141' });
    await expect(input).toBeFocused();
    await aligned(titleHeader, input, false);
    await input.fill('');
    await input.press('Enter');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await aligned(titleHeader, input, false);
    await input.press('Escape');
    await aligned(titleHeader, display, false);
    await aligned(teamHeader, team, false);
  });
}
