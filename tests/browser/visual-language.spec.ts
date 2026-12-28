import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

for (const locale of ['en', 'zh']) {
  test(`the ${locale} directory separates example counts from names across breakpoints`, async ({ page }) => {
    await page.addInitScript((lang) => localStorage.setItem('morphic-lang', lang), locale);
    await page.goto('/#/components');
    const entries = page.locator('.directory-index .index-entry:has(.example-count)');
    await expect(entries.first()).toBeVisible();
    await expect(entries.first().locator('.example-count')).toContainText(
      locale === 'zh' ? '个示例' : 'examples',
    );
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440, 1001, 784, 481, 320]) {
      await page.setViewportSize({ width, height: 850 });
      const crowded = await entries.evaluateAll((nodes) =>
        nodes.flatMap((node) => {
          const [name, count] = node.children;
          const title = name.getBoundingClientRect();
          const note = count.getBoundingClientRect();
          const split = note.top >= title.bottom + 2;
          const spaced = note.left - title.right >= 11;
          const secondary =
            parseFloat(getComputedStyle(count).fontSize) < parseFloat(getComputedStyle(name).fontSize);
          const fits =
            note.right <= node.getBoundingClientRect().right + 1 && count.getClientRects().length === 1;
          return (split || spaced) && secondary && fits ? [] : [node.textContent];
        }),
      );
      expect(crowded, `${width}px`).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
}

test('Aqua and Cyan carry their brand colors from the palette picker to a saved primary button', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('/#/components/Button');
  for (const [name, color] of [
    ['Aqua', 'rgb(0, 224, 225)'],
    ['Cyan', 'rgb(19, 169, 189)'],
  ]) {
    await page.getByRole('button', { name: 'Color theme', exact: true }).click();
    const choice = page.locator('.appearance-swatches').getByRole('button', { name, exact: true });
    await choice.click();
    await expect(choice.locator('.appearance-swatch')).toHaveCSS('background-color', color);
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-mp-palette', name.toLowerCase());
    const button = page.locator('.preview').getByRole('button', { name: 'Bookmark', exact: true });
    await expect(button).toHaveCSS('color', 'rgb(0, 19, 28)');
    await expect(button.locator('.mp-button__surface')).toHaveCSS('background-color', color);
    await page.getByRole('button', { name: 'Dark mode' }).click();
    await expect(button.locator('.mp-button__surface')).toHaveCSS(
      'background-color',
      name === 'Aqua' ? color : 'rgb(66, 186, 202)',
    );
    await page.getByRole('button', { name: 'Light mode' }).click();
  }
});

test('one Source Toast family and one content family keep old example links usable', async ({ page }) => {
  await page.goto('/#/components');
  await expect(page.locator('.directory-index a[href="#/components/SourceToast"]')).toHaveAccessibleName(
    'Source Toast',
  );
  await expect(page.locator('.directory-index a[href*="/Toast"]')).toHaveCount(0);
  for (const [slug, example] of [
    ['SourceToast', 'SourceToast'],
    ['SourceToast/single', 'SourceToastSingle'],
    ['Toast', 'Toast'],
    ['ToastViewport', 'Toast'],
    ['ToastViewport/store', 'ToastStore'],
    ['ToastStore', 'ToastStore'],
    ['SourceToast/viewport', 'Toast'],
    ['SourceToast/store', 'ToastStore'],
    ['TextTransition', 'TextTransition'],
    ['ContentTransition/text', 'TextTransition'],
  ]) {
    await page.goto(`/#/components/${slug}`);
    await expect(page.locator('.preview .demo')).toHaveAttribute('data-example', example);
    await expect(page.locator('.detail h1')).toHaveText(
      example === 'TextTransition' ? 'Content Transition' : 'Source Toast',
    );
  }
});

test('tab and bookmark icons let their controls provide the name and state', async ({ page }) => {
  const preview = page.locator('.preview');
  await page.goto('/#/components/GooeyTabs/vertical');
  for (const name of ['Summary', 'History', 'Settings']) {
    const tab = preview.getByRole('tab', { name, exact: true });
    await expect(tab.locator('.mp-tabs-icon .mp-icon[aria-hidden=true]')).toHaveCount(1);
  }
  await preview.getByRole('tab', { name: 'Summary' }).press('ArrowDown');
  const history = preview.getByRole('tab', { name: 'History' });
  await expect(history).toBeFocused();
  await history.press('Enter');
  await expect(history).toHaveAttribute('aria-selected', 'true');

  await page.goto('/#/components/Tooltip');
  const bookmark = preview.getByRole('button', { name: 'Bookmark', exact: true });
  const symbol = bookmark.locator('.lucide-bookmark[aria-hidden=true]');
  await expect(symbol).toHaveAttribute('fill', 'none');
  await bookmark.press('Space');
  await expect(bookmark).toHaveAttribute('aria-pressed', 'true');
  await expect(symbol).toHaveAttribute('fill', 'currentColor');
  await bookmark.press('Space');
  await expect(bookmark).toHaveAttribute('aria-pressed', 'false');
  expect(await page.pageErrors()).toEqual([]);
});

test('the Lucide picker has one tab stop, keyboard selection and a copyable snippet', async ({
  page,
  browserName,
  context,
}) => {
  await page.goto('/#/components/Icon');
  const preview = page.locator('.preview');
  const group = preview.getByRole('radiogroup', { name: 'Choose an icon' });
  const selected = group.getByRole('radio', { name: 'circle-check', exact: true });
  await expect(selected).toBeChecked();
  await expect(group.locator('[tabindex="0"]')).toHaveCount(1);
  await selected.press('ArrowRight');
  await expect(group.getByRole('radio', { name: 'circle-x', exact: true })).toBeFocused();
  await preview.getByRole('searchbox').fill('refresh cw');
  await expect(group.getByRole('radio')).toHaveCount(1);
  await group.getByRole('radio', { name: 'refresh-cw' }).press('Space');
  const expected = '<Icon name="refresh-cw" size={18} />';
  await expect(preview.locator('code')).toHaveText(expected);
  await expect(preview.locator('svg.lucide-refresh-cw[aria-hidden=true]')).toHaveCount(2);
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await preview.getByRole('button', { name: /Copy/ }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
  }
});
