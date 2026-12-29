import { expect, test } from '@playwright/test';

async function loadFixture(page: import('@playwright/test').Page) {
  const filename = `${process.cwd().replace(/\\/g, '/')}/tests/browser/navigation-production.fixture.html`;
  await page.goto(`/@fs/${filename}`);
  await expect(page.getByRole('navigation', { name: 'Workspace' })).toBeVisible();
}

test('compact links keep names, current page, and text-only fallback', async ({ page }) => {
  await loadFixture(page);
  const navigation = page.getByRole('navigation', { name: 'Workspace' });
  await page.getByRole('button', { name: 'Toggle compact' }).click();
  await expect(navigation.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  const settings = navigation.getByRole('link', { name: 'Settings' });
  await expect(settings).not.toHaveAttribute('title');
  await expect(navigation.getByText('Text only')).toBeVisible();
  // Switch back to keyboard input after the pointer click. Programmatic
  // focus alone does not activate a keyboard tooltip in pointer modality.
  await page.keyboard.press('Shift+Tab');
  await settings.focus();
  await expect(page.getByRole('tooltip')).toHaveText('Settings');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await expect(settings).toBeFocused();
  // Simulate a host responding to available width without moving keyboard focus.
  const mode = page.getByRole('button', { name: 'Toggle compact' });
  await mode.evaluate((button: HTMLButtonElement) => button.click());
  await expect(navigation).not.toHaveClass(/mp-navigation--compact/);
  await expect(settings).toBeFocused();
  await expect(settings).not.toHaveAttribute('data-mp-tooltip-trigger');
  await mode.evaluate((button: HTMLButtonElement) => button.click());
  await expect(navigation).toHaveClass(/mp-navigation--compact/);
  await expect(settings).toBeFocused();
});

test('step requests wait for acceptance and completion remains independent', async ({ page }) => {
  await loadFixture(page);
  const steps = page.getByRole('list', { name: 'Steps' });
  await steps.getByRole('button', { name: 'Details' }).click();
  await expect(steps.getByRole('button', { name: 'Review' })).toHaveAttribute('aria-current', 'step');
  await expect(steps.getByRole('button', { name: 'Publish' })).toBeDisabled();
  await expect(steps.getByRole('listitem').nth(2)).toContainText('Completed');
  await page.getByLabel('Accept step requests').check();
  await steps.getByRole('button', { name: 'Details' }).focus();
  await page.keyboard.press('Enter');
  await expect(steps.getByRole('button', { name: 'Details' })).toHaveAttribute('aria-current', 'step');
  await expect(steps.getByRole('listitem').nth(2)).toContainText('Completed');
  await expect(steps.getByRole('listitem').nth(1)).not.toContainText('Completed');
  const marker = await page.locator('.mp-liquid-transition-art > circle').nth(2).boundingBox();
  expect(marker).not.toBeNull();
  await page.mouse.click(marker!.x + marker!.width / 2, marker!.y + marker!.height / 2);
  await expect(steps.getByRole('button', { name: 'Assets' })).toHaveAttribute('aria-current', 'step');
});

test('vertical tabs use manual keyboard activation and retain panels', async ({ page }) => {
  await loadFixture(page);
  const tabs = page.getByRole('tablist', { name: 'Views' });
  await expect(tabs).toHaveAttribute('aria-orientation', 'vertical');
  const summary = tabs.getByRole('tab', { name: 'Summary' });
  const history = tabs.getByRole('tab', { name: 'History' });
  await page.getByRole('textbox', { name: 'Draft' }).fill('Changed');
  await summary.focus();
  await page.keyboard.press('ArrowDown');
  await expect(tabs.getByRole('tab', { name: 'Disabled' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(summary).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(history).toBeFocused();
  await expect(summary).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(history).toHaveAttribute('aria-selected', 'true');
  await expect
    .poll(async () => {
      const selected = await history.boundingBox();
      const material = await tabs.locator('.mp-tabs-vertical-material').boundingBox();
      return selected && material ? Math.abs(selected.y - material.y) : Infinity;
    })
    .toBeLessThan(1);
  await summary.click();
  await expect(page.getByRole('textbox', { name: 'Draft' })).toHaveValue('Changed');
});

test('event expansion and focus survive insertion; layout works across themes and motion settings', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await loadFixture(page);
  const event = page.getByRole('button', { name: 'Review complete' });
  const insert = page.getByRole('button', { name: 'Insert event' });
  // Pointer activation does not necessarily focus a button in WebKit. Move
  // backward to the event with the keyboard so there is real focus to retain.
  await insert.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(event).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(event).toBeFocused();
  await expect(event).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Confirmed details')).toBeVisible();
  await insert.evaluate((button: HTMLButtonElement) => button.click());
  await expect(event).toBeFocused();
  await expect(event).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('New event')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('.mp-tabs-vertical-material')).toHaveCSS('transition-duration', '0s');
});
