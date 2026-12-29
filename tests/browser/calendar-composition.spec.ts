import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('an unavailable quick choice explains its disabled state without applying a value', async ({ page }) => {
  await page.goto('/checks/calendar.html?case=manual&still');
  const trigger = page.locator('.mp-cal-trigger');
  await trigger.press('Enter');
  const popup = page.locator('.mp-cal-popup');
  const unavailable = popup.getByRole('button', { name: 'Last 7 days', exact: true });
  await expect(unavailable).toBeDisabled();
  await expect(unavailable).toHaveClass(/mp-button/);
  await expect(unavailable).not.toHaveAttribute('title');
  await unavailable.focus();
  await expect(unavailable).toBeFocused();
  const explanation = page.getByRole('tooltip');
  await expect(explanation).toHaveText('Choose a value within the allowed range.');
  await expect(unavailable).toHaveAttribute('aria-describedby', await explanation.getAttribute('id'));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('calls')).toHaveText('[]');
  await expect(popup).toBeVisible();
  await unavailable.dispatchEvent('click');
  await expect(page.getByTestId('calls')).toHaveText('[]');
});

test('the relative range shows complete endpoints in the Morphic tooltip and still opens the editor', async ({
  page,
}) => {
  await page.goto('/checks/calendar.html?case=menu&still');
  const trigger = page.locator('.mp-cal-trigger');
  await trigger.press('Enter');
  await page.getByRole('button', { name: 'Last 15 min', exact: true }).click();
  await expect(trigger).toContainText('Last 15 min');
  await expect(trigger).not.toHaveAttribute('title');
  await page.getByRole('button', { name: 'Toggle disabled' }).focus();
  await page.keyboard.press('Tab');
  await expect(trigger).toBeFocused();
  await expect(page.getByRole('tooltip')).toContainText('11:30:07');
  await expect(page.getByRole('tooltip')).toContainText('11:45:07');
  await trigger.press('Enter');
  await expect(page.locator('.mp-cal-popup')).toBeVisible();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
});

test('year labels and selected-date removal keep their keyboard semantics', async ({ page }) => {
  await page.goto('/checks/calendar.html?case=multiple&empty&inline&still');
  await page.locator('.mp-cal-title').press('Enter');
  const month = page.locator('[data-month="2024-02"]');
  await expect(month).toHaveAccessibleName('Feb 2024');
  await expect(month).not.toHaveAttribute('title');
  await expect(month).toBeFocused();
  await month.press('Enter');
  await page.locator('[data-date="2024-02-28"]').click();
  await page.locator('[data-date="2024-02-29"]').click();
  const first = page.getByRole('button', { name: 'Remove Feb 28, 2024' });
  const second = page.getByRole('button', { name: 'Remove Feb 29, 2024' });
  await expect(first).toHaveClass(/mp-button/);
  await first.press('Enter');
  await expect(first).toHaveCount(0);
  await expect(second).toBeFocused();
});

test('the calendar trigger retains the form error description', async ({ page }) => {
  await page.goto('/checks/calendar.html?case=required&still');
  const trigger = page.locator('.mp-cal-trigger');
  await page.getByRole('button', { name: 'Submit form' }).click();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-invalid', 'true');
  await expect(trigger).toHaveAccessibleDescription('Choose a value for Appointment.');
  await trigger.press('Enter');
  await expect(page.getByRole('grid')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAccessibleDescription('Choose a value for Appointment.');
});
