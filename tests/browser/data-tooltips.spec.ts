import { expect, test } from '@playwright/test';

test('cell actions use Morphic tooltips without changing editing or focus', async ({ page }) => {
  await page.goto('/checks/cell05.html');
  await expect(page.locator('.mp-tooltip-popup')).toHaveCount(0);

  const edit = page.getByRole('button', { name: 'Edit Task title' });
  await expect(edit).not.toHaveAttribute('title');
  await edit.hover();
  const editTip = page.getByRole('tooltip').filter({ hasText: 'Edit Task title' });
  await expect(editTip).toBeVisible();
  await expect(edit).toHaveAttribute('aria-describedby', (await editTip.getAttribute('id'))!);

  await edit.click();
  const input = page.getByRole('textbox', { name: 'Task title' });
  await expect(input).toBeFocused();
  await input.fill('Reviewed project');
  const save = page.getByRole('button', { name: 'Save Task title' });
  await expect(save).not.toHaveAttribute('title');
  await input.press('Tab');
  await expect(save).toBeFocused();
  const saveTip = page.getByRole('tooltip').filter({ hasText: 'Save Task title' });
  await expect(saveTip).toBeVisible();
  // The cancel button slides under the stationary mouse in WebKit. Check
  // after the layout change and the hover delay, not only on the first frame.
  await page.waitForTimeout(900);
  await expect(saveTip).toBeVisible();
  await expect(page.getByRole('tooltip')).toHaveCount(1);
  await save.press('Escape');
  await expect(saveTip).toHaveCount(0);
  await expect(save).toBeFocused();
  const cancel = page.getByRole('button', { name: 'Cancel editing Task title' });
  await cancel.hover({ position: { x: 5, y: 5 } });
  await expect(page.getByRole('tooltip').filter({ hasText: 'Cancel editing Task title' })).toBeVisible();
  await expect(save).toBeFocused();
  await save.press('Enter');
  await expect(page.getByTestId('title')).toHaveText('Reviewed project');
  await expect(page.getByRole('button', { name: 'Edit Task title' })).toBeFocused();
});

test('column tooltip retains drag instructions and keyboard focus', async ({ page }) => {
  await page.goto('/checks/columns05.html');
  const table = page.getByRole('region', { name: 'Task table', exact: true });
  const grip = table.getByRole('button', { name: 'Move Status column' });
  const instructions = await grip.getAttribute('aria-describedby');
  expect(instructions).toBeTruthy();
  await expect(grip).not.toHaveAttribute('title');
  await grip.focus();
  const tip = page.getByRole('tooltip').filter({ hasText: 'Drag or click to move Status' });
  await expect(tip).toBeVisible();
  const describedBy = (await grip.getAttribute('aria-describedby'))?.split(' ') ?? [];
  expect(describedBy).toContain(instructions);
  expect(describedBy).toContain(await tip.getAttribute('id'));
  await grip.press('Enter');
  const choice = table.getByRole('combobox', { name: 'Column to move' });
  await expect(choice).toBeFocused();

  const earlier = table.getByRole('button', { name: 'Move column earlier' });
  await expect(earlier).not.toHaveAttribute('title');
  await earlier.focus();
  await expect(page.getByRole('tooltip').filter({ hasText: 'Move column earlier' })).toBeVisible();
  await earlier.press('Enter');
  await expect(table.getByTestId('order')).toHaveText('status,task,owner,estimate');
  await expect(earlier).toBeDisabled();
  await expect(choice).toBeFocused();
  await choice.press('Escape');
  await expect(table.getByRole('button', { name: 'Move Status column' })).toBeFocused();
});

test('clearing selected rows closes the tooltip and restores focus', async ({ page }) => {
  await page.goto('/checks/table-selection05.html');
  const source = page.getByRole('checkbox', { name: 'Select Alpha' });
  const dock = page.getByRole('group', { name: 'Batch actions' });
  const clear = dock.getByRole('button', { name: 'Clear selection' });
  await expect(clear).not.toHaveAttribute('title');
  await source.focus();
  await clear.focus();
  const tip = page.getByRole('tooltip').filter({ hasText: 'Clear selection' });
  await expect(tip).toBeVisible();
  await clear.press('Enter');
  await expect(page.getByTestId('selection')).toHaveText('');
  await expect(source).toBeFocused();
  await expect(dock).toBeHidden();
  await expect(tip).toHaveCount(0);
});
