import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.goto('/checks/actions-production.html');
});

test('busy controls block repeated operations and keep the accepted value', async ({ page }) => {
  const action = page.getByRole('button', { name: 'Run action' });
  const original = await action.boundingBox();
  await action.click();
  await expect(action).toBeDisabled();
  await expect(action).toHaveAttribute('aria-busy', 'true');
  await expect(page.getByTestId('actions')).toHaveText('1');
  expect((await action.boundingBox())!.width).toBeCloseTo(original!.width, 0);
  await action.evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByTestId('actions')).toHaveText('1');
  await page.getByRole('button', { name: 'Finish action' }).click();
  await expect(action).toBeEnabled();
  await expect(action).not.toHaveAttribute('aria-busy', 'true');

  const toggle = page.getByRole('switch', { name: 'Sync setting' });
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(toggle).toHaveAttribute('aria-busy', 'true');
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect(toggle).toBeDisabled();
  await page.getByRole('button', { name: 'Reject change' }).click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await page.getByRole('button', { name: 'Accept change' }).click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(toggle).toBeEnabled();
  for (const name of ['Quiet action', 'Quiet switch']) {
    const control = page.getByRole(name === 'Quiet action' ? 'button' : 'switch', { name });
    await expect(control.locator('.mp-loading')).toHaveCSS('animation-name', 'none');
  }
});

test('controlled triggerless dialog traps focus, honors dismissal policy and reports completed close', async ({
  page,
}) => {
  const opener = page.getByRole('button', { name: 'Open externally' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Controlled details' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('background-color', 'rgb(40, 60, 80)');
  await expect(dialog).toHaveAttribute('data-mp-theme', 'dark');
  await expect(dialog.getByRole('button', { name: 'Done' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Done' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Reopen during exit' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Done' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('closed')).toHaveText('1');
  await expect(opener).toBeFocused();

  const ordinary = page.getByRole('button', { name: 'Open ordinary' });
  await ordinary.click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Ordinary dialog' })).toHaveCount(0);
  await expect(page.getByTestId('closed')).toHaveText('2');
  await expect(ordinary).toBeFocused();
  await ordinary.click();
  await page.mouse.click(2, 2);
  await expect(page.getByRole('dialog', { name: 'Ordinary dialog' })).toHaveCount(0);
  await expect(page.getByTestId('closed')).toHaveText('3');
});

test('a controlled dialog can return focus to an explicit external target or the prior focus', async ({
  page,
}) => {
  const previous = page.getByRole('button', { name: 'Previous focus' });
  const opener = page.getByRole('button', { name: 'Open externally' });
  await previous.focus();
  // A programmatic open preserves the previous focus in every browser, so the
  // explicit target must win even when the trigger did not receive focus.
  await opener.evaluate((button: HTMLButtonElement) => button.click());
  let dialog = page.getByRole('dialog', { name: 'Controlled details' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();

  await previous.focus();
  await page
    .getByRole('button', { name: 'Open without return ref' })
    .evaluate((button: HTMLButtonElement) => button.click());
  dialog = page.getByRole('dialog', { name: 'Default return' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(previous).toBeFocused();
});

test('an external dialog opener restores keyboard focus after activation', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Open externally' });
  await opener.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Controlled details' });
  await expect(dialog.getByRole('button', { name: 'Done' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test('the controlled example restores focus after keyboard dismissal and pointer confirmation', async ({
  page,
}) => {
  const section = page.getByRole('region', { name: 'Controlled example' });
  const opener = section.getByRole('button', { name: 'Review preferences' });
  await opener.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Confirm preferences' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await opener.click();
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(section.getByRole('status')).toHaveText('Confirmed');
  await expect(opener).toBeFocused();
});

test('reopening interrupts close without a stale completion and reduced motion still completes', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Open externally' }).click();
  const dialog = page.getByRole('dialog', { name: 'Controlled details' });
  await expect(dialog).toHaveCSS('opacity', '1');
  await dialog.getByRole('button', { name: 'Reopen during exit' }).click();
  await expect(dialog).toHaveAttribute('data-open', '');
  await page.waitForTimeout(300);
  await expect(page.getByTestId('closed')).toHaveText('0');
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('closed')).toHaveText('1');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Open externally' }).click();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('closed')).toHaveText('2');
});

test('tooltip describes the original target, supports hover/focus/Escape and preserves a local palette', async ({
  page,
}) => {
  const target = page.getByRole('button', { name: 'Hint target' });
  await target.focus();
  const tip = page.getByRole('tooltip');
  await expect(tip).toHaveText('Extra explanation');
  const ids = (await target.getAttribute('aria-describedby'))!.split(/\s+/);
  expect(ids).toContain('existing-description');
  expect(ids).toContain(await tip.getAttribute('id'));
  await expect(tip).toHaveCSS('background-color', 'rgb(49, 65, 89)');
  await expect(tip).toHaveAttribute('data-mp-theme', 'dark');
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
  await expect(target).toBeFocused();
  await target.blur();
  await target.hover();
  await expect(tip).toBeVisible();
  await tip.hover();
  await expect(tip).toBeVisible();
});

test('overflow hints remeasure content and placement stays within a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 240, height: 568 });
  const target = page.getByTestId('overflow-target');
  await target.focus();
  const tip = page.getByRole('tooltip');
  await expect(tip).toHaveText('Full overflowing text');
  const bounds = await tip.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(240);
  await page
    .getByRole('button', { name: 'Change label' })
    .evaluate((element: HTMLButtonElement) => element.click());
  await expect(tip).toHaveCount(0);
  await target.blur();
  await target.focus();
  await expect(tip).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Change label' })
    .evaluate((element: HTMLButtonElement) => element.click());
  await target.blur();
  await target.focus();
  await expect(tip).toBeVisible();
  await page
    .getByRole('button', { name: 'Change width' })
    .evaluate((element: HTMLButtonElement) => element.click());
  await expect(tip).toHaveCount(0);
});

test('one accordion item remains an operable disclosure', async ({ page }) => {
  const trigger = page.getByRole('button', { name: 'Details' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Extra information')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('the tooltip and controlled dialog expose valid accessibility relationships', async ({ page }) => {
  await page.getByRole('button', { name: 'Hint target' }).focus();
  const tooltip = page.getByRole('tooltip');
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveCSS('opacity', '1');
  const tooltipAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(tooltipAudit.violations).toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Open externally' }).click();
  const dialog = page.getByRole('dialog', { name: 'Controlled details' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('opacity', '1');
  const dialogAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(dialogAudit.violations).toEqual([]);
});
