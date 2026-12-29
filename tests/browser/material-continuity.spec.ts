import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('a change of language preserves the active draft and the actual permission', async ({ page }) => {
  await page.goto('/#/showcase/studio');
  const demo = page.locator('.studio-playlist');
  const title = demo.getByRole('textbox');
  await title.fill('First mix');
  const original = await title.elementHandle();
  const toggle = demo.getByRole('switch');
  const visibility = demo.locator('[data-slot=select-trigger]');
  await expect(toggle).toBeChecked();
  await visibility.click();
  await page.getByRole('option', { name: 'Only me' }).click();
  await expect(toggle).toBeDisabled();
  await expect(toggle).not.toBeChecked();
  await visibility.click();
  await page.getByRole('option', { name: 'Anyone with the link' }).click();
  await expect(toggle).toBeEnabled();
  await expect(toggle).not.toBeChecked();
  const mark = demo.getByRole('button', { name: 'Bookmark playlist' });
  await mark.click();
  await expect(mark).toHaveAttribute('aria-pressed', 'true');
  await title.fill('Unpublished mix');
  await page.getByRole('button', { name: '简体中文' }).click();
  await expect(title).toHaveAccessibleName('歌单名称');
  expect(await title.evaluate((node, first) => node === first, original)).toBe(true);
  await expect(title).toHaveValue('Unpublished mix');
  await expect(visibility).toContainText('持有链接的人');
  await expect(toggle).not.toBeChecked();
  await expect(demo.getByRole('button', { name: '收藏歌单' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.studio-stage').getByRole('button', { name: '重置示例' }).click();
  await expect(title).toHaveValue('午夜电台');
});

test('the list reacts to remove and restore without replacing the action target', async ({ page }) => {
  await page.goto('/#/components/Button/variants');
  const list = page.getByRole('region', { name: 'Reading list' });
  const guide = list.getByRole('link', { name: 'Motion guide' });
  const button = list.getByRole('button');
  await expect(guide).toBeVisible();
  await button.press('Enter');
  await expect(guide).toHaveCount(0);
  await expect(list.getByText('Your list is empty')).toBeVisible();
  await expect(button).toBeFocused();
  await expect(button).toHaveAccessibleName('Restore guide');
  await button.press('Space');
  await expect(guide).toBeVisible();
  await expect(button).toBeFocused();
  await expect(button).toHaveAccessibleName('Remove from list');
  await expect(button).not.toHaveAttribute('aria-pressed');
});

test('task identity owns each draft and the split ratio survives interruption', async ({ page }) => {
  await page.goto('/#/components/SplitPane');
  const demo = page.locator('[data-example=SplitPane]');
  const draft = demo.getByRole('textbox');
  const separator = demo.getByRole('separator');
  await draft.fill('Spacing');
  await separator.press('ArrowRight');
  await expect(separator).toHaveAttribute('aria-valuenow', '51');
  await demo.getByRole('radio', { name: 'Layout' }).press('ArrowDown');
  await expect(demo.getByRole('radio', { name: 'Colors' })).toBeChecked();
  await expect(draft).toHaveValue('');
  await draft.fill('Contrast');
  const disclosure = demo.getByRole('button', { name: /detail/i });
  await disclosure.press('Enter');
  await expect(demo.getByRole('textbox')).toHaveCount(0);
  await disclosure.press('Enter');
  await expect(draft).toHaveValue('Contrast');
  await expect(separator).toHaveAttribute('aria-valuenow', '51');
  await page.getByRole('button', { name: '简体中文' }).click();
  await expect(draft).toHaveValue('Contrast');
  await demo.getByRole('radio', { name: '布局' }).click();
  await expect(draft).toHaveValue('Spacing');
});

test('a shared field weight reaches the portalled selector without changing keyboard focus width', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/components/MorphicProvider');
  const demo = page.locator('[data-example=MorphicProvider]');
  const surface = demo.locator('[data-slot=surface]').first();
  await surface.evaluate((element: HTMLElement) => element.style.setProperty('--mp-stroke-width', '1.5px'));
  await demo.getByRole('button', { name: 'Clear input' }).click();
  await expect(demo.getByRole('textbox')).toHaveValue('');
  await expect(demo.locator('[data-mp-progress="0.000"] [data-mp-body]').first()).toHaveCSS(
    'stroke-width',
    '1.5px',
  );
  const trigger = demo.locator('[data-slot=select-trigger]');
  await trigger.press('Enter');
  const popup = page.locator('[data-slot=select-popup]');
  await expect(popup).toBeVisible();
  await expect
    .poll(() => popup.evaluate((node) => getComputedStyle(node).getPropertyValue('--mp-stroke-width').trim()))
    .toBe('1.5px');
  await expect
    .poll(() => popup.evaluate((node) => getComputedStyle(node).getPropertyValue('--mp-focus-width').trim()))
    .toBe('2px');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});
