import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('table icons stay decorative and inherit their stroke without filling the grip', async ({ page }) => {
  await page.goto('/#/components/data');
  const table = page.getByRole('region', { name: 'Project tasks', exact: true });
  const grip = table.getByRole('button', { name: 'Move Task column' }).locator('svg');
  const edit = table.getByRole('button', { name: 'Edit Task · MT-142' }).locator('svg');
  const sort = table.getByRole('button', { name: 'Task', exact: true }).locator('svg');
  const clear = table.getByRole('button', { name: 'Clear selection' }).locator('svg');
  for (const icon of [grip, edit, sort, clear]) {
    await expect(icon).toHaveCount(1);
    await expect(icon).toHaveAttribute('aria-hidden', 'true');
    await expect(icon).toHaveCSS('fill', 'none');
    expect(await icon.evaluate((element) => getComputedStyle(element).stroke)).not.toBe('none');
  }
  const priorities = table.locator('.task-priority svg');
  expect(await priorities.count()).toBeGreaterThan(2);
  expect(new Set(await priorities.evaluateAll((nodes) => nodes.map((node) => node.innerHTML))).size).toBe(3);
});

test('accepted task status changes keep the current accessible text under reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/components/data');
  const table = page.getByRole('region', { name: 'Project tasks', exact: true });
  const row = table.locator('[data-row-id="MT-142"]');
  const state = row.locator('.task-state');
  await expect(state).toHaveClass(/\bmp-badge--accent\b/);
  await expect(state.locator('.mp-badge__icon svg')).toHaveAttribute('aria-hidden', 'true');
  await expect(state).toHaveAttribute('data-state', 'active');
  await expect(state.getByText('In progress')).toBeVisible();
  await row.getByRole('button', { name: 'Actions for MT-142' }).click();
  await page.getByRole('menuitem', { name: 'Complete', exact: true }).click();
  await expect(state).toHaveAttribute('data-state', 'done');
  await expect(state).toHaveClass(/\bmp-badge--success\b/);
  await expect(state.getByText('Done', { exact: true })).toBeVisible();
  await expect(state.locator('.mp-text-transition')).toHaveCount(1);
});
