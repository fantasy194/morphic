import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('native row handles pointer, keyboard, nested controls and a portalled error dialog independently', async ({
  page,
}) => {
  await page.goto('/#/components/MorphicSortButton');
  const table = page.getByRole('table', { name: 'Collections' });
  const row = table.locator('tbody tr').filter({ hasText: 'Notes' });
  const output = page.locator('output[aria-label="Row activations"]');
  await expect(row).toHaveAttribute('tabindex', '0');
  await expect(row).toHaveAttribute('aria-description', 'Press Enter or Space to activate');
  await row.locator('td').first().click();
  await expect(output).toHaveText('Notes (1)');
  await row.focus();
  await page.keyboard.press('Space');
  await expect(output).toHaveText('Notes (2)');

  await row.getByRole('button', { name: 'Inspect Notes' }).click();
  const dialog = page.getByRole('dialog', { name: 'Collection preview' });
  await expect(dialog.getByRole('alert')).toContainText('This is a simulated error in a dialog.');
  await dialog.getByText('This is a simulated error in a dialog.').click();
  await dialog.getByRole('button', { name: 'Retry' }).click();
  await expect(page.locator('output[aria-label="Dialog retry requests"]')).toHaveText('1');
  await expect(output).toHaveText('Notes (2)');
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(dialog).toBeHidden();

  await row.evaluate((element) => {
    const link = document.createElement('span');
    link.setAttribute('role', 'link');
    link.tabIndex = 0;
    element.querySelector('td')!.appendChild(link);
    link.click();
    link.remove();
  });
  await expect(output).toHaveText('Notes (2)');
});

test('cancelled gestures, prevented clicks and selected text do not activate rows across rerenders', async ({
  page,
}) => {
  await page.goto('/#/components/MorphicSortButton');
  const row = page
    .getByRole('table', { name: 'Collections' })
    .locator('tbody tr')
    .filter({ hasText: 'Notes' });
  const output = page.locator('output[aria-label="Row activations"]');
  await row.dispatchEvent('pointerdown', {
    pointerId: 11,
    isPrimary: true,
    button: 0,
    clientX: 10,
    clientY: 10,
  });
  await page.getByRole('button', { name: 'Refuse sort changes' }).click();
  await row.dispatchEvent('pointercancel', { pointerId: 11, isPrimary: true, button: 0 });
  await row.dispatchEvent('click', { button: 0, clientX: 10, clientY: 10, detail: 1 });
  await expect(output).toHaveText('No row activated');

  await row.evaluate((element) => {
    const cell = element.querySelector('td')!;
    cell.addEventListener('click', (event) => event.preventDefault(), { once: true });
    cell.click();
  });
  await expect(output).toHaveText('No row activated');
  await row.evaluate((element) => {
    const cell = element.querySelector('td')!;
    const range = document.createRange();
    range.selectNodeContents(cell);
    const selection = document.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    element.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, button: 0, pointerId: 12 }),
    );
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }));
    selection.removeAllRanges();
  });
  await expect(output).toHaveText('No row activated');
});
