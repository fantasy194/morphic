import { expect, test } from '@playwright/test';

const example = (name: 'states' | 'manual' | 'pageSize') =>
  process.env.TABLE_FIXTURE
    ? `/table-fixture.html?example=${name}`
    : `/#/components/${name === 'pageSize' ? 'MorphicPagination' : 'MorphicTable'}/${name}`;

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('row activation, nested controls, density and asynchronous states stay independent', async ({
  page,
}) => {
  await page.goto(example('states'));
  const table = page.getByRole('region', { name: 'State example', exact: true });
  const row = table.locator('[data-row-id="A-01"]');
  const output = page.locator('output[aria-label="Last action"]');
  await row.getByRole('button', { name: 'Add note' }).click();
  await expect(output).toHaveText('Note: A-01');
  await row.evaluate((element) => {
    const link = document.createElement('span');
    link.setAttribute('role', 'link');
    link.tabIndex = 0;
    element.querySelector('td[data-column="title"]')!.appendChild(link);
    link.click();
    link.remove();
  });
  await expect(output).toHaveText('Note: A-01');
  await row.evaluate((element) => {
    element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, button: 0 }));
    element.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, isPrimary: true, button: 0 }));
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));
  });
  await expect(output).toHaveText('Note: A-01');
  await row.getByText('Sketch the welcome screen').click();
  await expect(output).toHaveText('Activated: A-01');
  // Enter the row using the browser's keyboard path. Programmatic focus after
  // a pointer click does not necessarily match :focus-visible (notably Firefox).
  await table.locator('thead button').last().focus();
  await page.keyboard.press('Tab');
  await expect(row).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(row).toBeFocused();
  await expect(output).toHaveText('Activated: A-01');
  await expect(row.locator('.mp-data-row-focus')).toBeVisible();

  const regular = (await row.boundingBox())!.height;
  await page.getByRole('button', { name: 'Compact rows' }).click();
  expect((await row.boundingBox())!.height).toBeLessThan(regular);
  await page.getByRole('button', { name: 'Refreshing' }).click();
  await expect(table.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  await expect(row).toBeVisible();
  await expect(table.getByRole('button', { name: 'Next page' })).toBeDisabled();
  await page.getByRole('button', { name: 'Error', exact: true }).click();
  await expect(table.getByRole('alert')).toContainText('Could not load');
  await table.getByRole('button', { name: 'Retry' }).click();
  await expect(row).toBeVisible();
  await page.getByRole('button', { name: 'Loading', exact: true }).click();
  await expect(table.getByText('Loading rows…')).toBeVisible();
  await expect(row).toHaveCount(0);
  await page.getByRole('button', { name: 'Empty', exact: true }).click();
  await expect(table.getByText('There are no tasks yet.')).toBeVisible();
});

test('manual paging keeps IDs across pages and requires cached rows for batch actions', async ({ page }) => {
  await page.goto(example('manual'));
  const table = page.getByRole('region', { name: 'Remote tasks', exact: true });
  await expect(table.locator('[data-row-id]')).toHaveCount(3);
  await table.getByRole('checkbox', { name: 'Select P-01' }).check();
  await table.getByRole('button', { name: 'Next page' }).click();
  await expect(table.locator('[data-row-id="P-04"]')).toBeVisible();
  await table.getByRole('checkbox', { name: 'Select P-04' }).check();
  const action = table.getByRole('button', { name: 'Review selected' });
  await expect(action).toBeDisabled();
  await expect(table.getByText('Selected rows must be available for batch actions.')).toBeVisible();
  await page.getByRole('button', { name: 'Provide selected-row cache' }).click();
  await expect(action).toBeEnabled();
  await action.click();
  await expect(page.locator('output[aria-label="Selected records"]')).toHaveText('P-01, P-04');
  await page.getByRole('button', { name: 'Refuse page size changes' }).click();
  await table.getByRole('combobox', { name: 'Rows per page' }).click();
  await page.getByRole('option', { name: '5 / page' }).click();
  await expect(table.getByRole('button', { name: 'Page 2', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(table.getByRole('combobox', { name: 'Rows per page' })).toContainText('3 / page');
  await page.getByRole('button', { name: 'Refuse page size changes' }).click();
  await table.getByRole('combobox', { name: 'Rows per page' }).click();
  await page.getByRole('option', { name: '5 / page' }).click();
  await expect(table.getByRole('button', { name: 'Page 1', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(table.locator('[data-row-id]')).toHaveCount(5);
  await table.getByRole('searchbox', { name: 'Search Remote tasks' }).fill('Build');
  await expect(table.locator('[data-row-id]')).toHaveCount(1);
  await expect(table.locator('[data-row-id="P-05"]')).toBeVisible();
  await expect(table.getByRole('button', { name: 'Page 1', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('standalone page size remains controlled when changes are refused or disabled', async ({ page }) => {
  await page.goto(example('pageSize'));
  const pagination = page.getByRole('navigation', { name: 'Pagination' });
  await pagination.getByRole('button', { name: 'Next page' }).click();
  await expect(pagination.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Refuse changes' }).click();
  await expect(page.getByRole('button', { name: 'Refuse changes' })).toHaveAttribute('aria-pressed', 'true');
  await pagination.getByRole('button', { name: 'Page 3' }).click();
  await expect(pagination.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  await pagination.getByRole('combobox', { name: 'Rows per page' }).click();
  await page.getByRole('option', { name: '10 / page' }).click();
  await expect(pagination.getByRole('combobox', { name: 'Rows per page' })).toContainText('5 / page');
  await expect(page.locator('output[aria-label="Change requests"]')).toHaveText('3');
  await page.getByRole('button', { name: 'Disable pagination' }).click();
  await expect(pagination.getByRole('button', { name: 'Next page' })).toBeDisabled();
  await expect(pagination.getByRole('combobox', { name: 'Rows per page' })).toBeDisabled();
});

test('standalone native table sorting exposes the accepted header state', async ({ page }) => {
  await page.goto('/#/components/MorphicSortButton');
  const table = page.getByRole('table', { name: 'Collections' });
  const header = table.getByRole('columnheader', { name: 'Name' });
  const button = header.getByRole('button', { name: 'Name' });
  await button.click();
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await expect(button).toHaveAttribute('data-direction', 'asc');
  await expect(table.locator('tbody tr').first()).toContainText('Drafts');
  await button.focus();
  await page.keyboard.press('Space');
  await expect(header).toHaveAttribute('aria-sort', 'descending');
  await expect(table.locator('tbody tr').first()).toContainText('Sketches');
  await page.getByRole('button', { name: 'Refuse sort changes' }).click();
  await expect(page.getByRole('button', { name: 'Refuse sort changes' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await button.click();
  await expect(header).toHaveAttribute('aria-sort', 'descending');
  await expect(button).toHaveAttribute('data-direction', 'desc');
  await expect(page.locator('output[aria-label="Sort requests"]')).toHaveText('3');
});

test('compact table remains usable in both themes and reduced motion on a narrow viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(example('states'));
  const table = page.getByRole('region', { name: 'State example', exact: true });
  for (const theme of ['light', 'dark']) {
    await page
      .locator('html')
      .evaluate((element, value) => element.setAttribute('data-mp-theme', value), theme);
    await expect(table.locator('[data-row-id="A-01"]')).toBeVisible();
    const bounds = (await table.boundingBox())!;
    expect(bounds.width).toBeLessThanOrEqual(320);
    await table.getByRole('button', { name: 'Next page' }).click();
    await expect(table.locator('[data-row-id="A-03"]')).toBeVisible();
    await table.getByRole('button', { name: 'Previous page' }).click();
  }
});
