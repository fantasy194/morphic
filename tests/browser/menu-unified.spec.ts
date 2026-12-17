import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/checks/menu-unified.html');
});

test('one quick menu dispatches the accepted value and keeps disabled actions inert', async ({ page }) => {
  const trigger = page.getByRole('button', { name: 'Quick actions' });
  await trigger.click();
  const popup = page.getByRole('menu', { name: 'Quick actions' });
  await expect(popup).toBeVisible();
  await expect(popup.getByRole('menuitem', { name: 'Image' })).toHaveAttribute('aria-disabled', 'true');
  await page
    .getByRole('button', { name: 'Enable image' })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(popup.getByRole('menuitem', { name: 'Image' })).not.toHaveAttribute('aria-disabled', 'true');
  await popup.getByRole('menuitem', { name: 'Note' }).click();
  await expect(page.getByTestId('events')).toHaveText('note');
  await expect(popup).toBeHidden();
  await trigger.click();
  await popup.getByRole('menuitem', { name: 'Image' }).click();
  await expect(page.getByTestId('events')).toHaveText('note,image');
});

test('destructive choices use a stable list with visible danger color and disabled feedback', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Project actions' }).click();
  const popup = page.getByRole('menu', { name: 'Project actions' });
  await expect(popup).toHaveClass(/mp-menu-popup/);
  const destructive = popup.getByRole('menuitem', { name: 'Remove' });
  await expect(destructive).toHaveAttribute('data-destructive', 'true');
  await expect(destructive).toHaveAttribute('data-mp-feedback', 'off');
  await expect(popup.getByRole('menuitem', { name: 'Locked' })).toHaveAttribute('aria-disabled', 'true');
  const colors = await destructive.evaluate((node) => [
    getComputedStyle(node).color,
    getComputedStyle(node).getPropertyValue('--mp-danger').trim(),
  ]);
  expect(colors[0]).toBeTruthy();
  expect(colors[1]).toBeTruthy();
  await destructive.click();
  await expect(page.getByTestId('events')).toHaveText('remove');
});

test('a generic contextual target opens with Shift+F10 and restores its focus on Escape', async ({
  page,
}) => {
  const target = page.getByTestId('region');
  await target.focus();
  await target.press('Shift+F10');
  const popup = page.getByRole('menu', { name: 'Region actions' });
  await expect(popup).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(target).toBeFocused();
  await expect(page.getByTestId('events')).toBeEmpty();
  await target.click({ button: 'right' });
  await expect(popup).toBeVisible();
  const copy = popup.getByRole('menuitem', { name: 'Copy', exact: true });
  await expect(copy.locator('.mp-menu-item-icon')).toHaveAttribute('aria-hidden', 'true');
  await copy.click();
  await expect(page.getByTestId('events')).toHaveText('region-copy');
});

for (const [id, label] of [
  ['region', 'Region actions'],
  ['row', 'Row actions'],
]) {
  test(`the ${id} handles Shift+F10 on its first render`, async ({ page }) => {
    // A regular Playwright press can arrive after passive effects. Dispatch as
    // soon as React has committed the target and attached the ancestor ref.
    await page.addInitScript((id) => {
      const observer = new MutationObserver(() => {
        const target = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
        if (!target) return;
        observer.disconnect();
        queueMicrotask(() => {
          target.focus();
          const event = new KeyboardEvent('keydown', {
            key: 'F10',
            shiftKey: true,
            bubbles: true,
            cancelable: true,
          });
          target.dispatchEvent(event);
          target.dataset.handled = String(event.defaultPrevented);
        });
      });
      observer.observe(document, { childList: true, subtree: true });
    }, id);
    await page.reload();
    const target = page.getByTestId(id);
    await expect(target).toHaveAttribute('data-handled', 'true');
    const popup = page.getByRole('menu', { name: label });
    await expect(popup).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
    await expect(target).toBeFocused();
    await expect(page.getByTestId('events')).toBeEmpty();
  });
}

test('the contextual presentation automatically binds to its table row', async ({ page }) => {
  const row = page.getByTestId('row');
  await row.focus();
  await row.press('Shift+F10');
  const popup = page.getByRole('menu', { name: 'Row actions' });
  await expect(popup).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(row).toBeFocused();
  await row.click({ button: 'right' });
  await popup.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(page.getByTestId('events')).toHaveText('row-edit');
});

test('existing menu entry points keep their action identities', async ({ page }) => {
  await page.getByRole('button', { name: 'Old quick' }).click();
  await page.getByRole('menu', { name: 'Old quick' }).getByRole('menuitem', { name: 'Legacy' }).click();
  await expect(page.getByTestId('events')).toHaveText('legacy');
  await page.getByRole('button', { name: 'Old row' }).click();
  await page.getByRole('menu', { name: 'Old row' }).getByRole('menuitem', { name: 'Old row action' }).click();
  await expect(page.getByTestId('events')).toHaveText('legacy,old-row');
});
