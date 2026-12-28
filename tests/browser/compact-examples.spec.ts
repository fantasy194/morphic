import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

for (const width of [320, 1280]) {
  test.describe('compact public examples at ' + width + 'px', () => {
    test.use({ viewport: { width, height: 850 } });

    test('search and masked text keep their values through density and visibility changes', async ({
      page,
    }) => {
      await page.goto('/#/components/Input/compact');
      const demo = page.locator('.preview .demo');
      const density = demo.getByRole('switch', { name: 'Compact layout' });
      const search = demo.getByRole('searchbox', { name: 'Search' });
      const password = demo.getByLabel('Masked text', { exact: true });
      await expect(demo).toHaveAttribute('data-example', 'InputCompact');
      await expect(search).toHaveAttribute('size', '18');
      await search.fill('Retained');
      await password.fill('Sample');
      await expect(password).toHaveAttribute('type', 'password');
      const native = await password.elementHandle();
      for (const [index, height] of [32, 48, 32].entries()) {
        if (index > 0) await density.press('Space');
        await expect(search).toHaveCSS('height', height + 'px');
        await expect(password).toHaveCSS('height', height + 'px');
        await expect(search).toHaveValue('Retained');
        await expect(password).toHaveValue('Sample');
        await expect(search).toHaveAttribute('size', '18');
        expect(await password.evaluate((field, previous) => field === previous, native)).toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        if (height === 48) await demo.getByRole('button', { name: 'Show text' }).click();
      }
      await expect(password).toHaveAttribute('type', 'text');
      await demo.getByRole('button', { name: 'Hide text' }).click();
      await expect(password).toHaveAttribute('type', 'password');
      await demo.getByRole('button', { name: 'Clear sample text' }).press('Enter');
      await expect(password).toHaveValue('');
      await expect(password).toBeFocused();
      await demo.getByRole('button', { name: 'Clear search' }).click();
      await expect(search).toBeFocused();
      await expect(search).toHaveValue('');
    });

    test('switches change the code block without scrolling the page horizontally', async ({ page }) => {
      await page.goto('/#/components/Switch/compact');
      const demo = page.locator('.preview .demo');
      const code = demo.locator('pre code');
      const lineNumbers = demo.getByRole('switch', { name: 'Line numbers' });
      const wrap = demo.getByRole('switch', { name: 'Wrap lines' });
      await expect(demo).toHaveAttribute('data-example', 'SwitchCompact');
      await expect(code).toHaveAttribute('data-mp-code-lines', '');
      await expect(demo.locator('pre')).toHaveAttribute('data-mp-code-wrap', '');
      await lineNumbers.press('Space');
      await expect(lineNumbers).toBeFocused();
      await expect(code).not.toHaveAttribute('data-mp-code-lines');
      await wrap.click();
      await expect(demo.locator('pre')).not.toHaveAttribute('data-mp-code-wrap');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await lineNumbers.press('Space');
      await wrap.press('Space');
      await expect(code).toHaveAttribute('data-mp-code-lines', '');
      await expect(demo.locator('pre')).toHaveAttribute('data-mp-code-wrap', '');
    });

    test('compact radio buttons and segments share the selected item and keyboard behavior', async ({
      page,
    }) => {
      await page.goto('/#/components/RadioGroup/compact');
      const demo = page.locator('.preview .demo');
      const presentation = demo.getByRole('switch', { name: 'Show as segments' });
      const group = demo.getByRole('radiogroup', { name: 'Layout' });
      const list = group.getByRole('radio', { name: 'List' });
      await expect(demo).toHaveAttribute('data-example', 'RadioGroupCompact');
      await expect(group).toHaveCSS('height', '32px');
      await group.getByRole('radio', { name: 'Grid' }).press('ArrowRight');
      await expect(list).toHaveAttribute('aria-checked', 'true');
      const original = await list.elementHandle();
      await presentation.press('Space');
      await expect(list).toHaveCSS('height', '32px');
      await expect(list).toHaveAttribute('aria-checked', 'true');
      expect(await list.evaluate((node, previous) => node === previous, original)).toBe(true);
      await list.press('ArrowRight');
      await presentation.press('Space');
      await expect(group).toHaveCSS('height', '32px');
      await expect(group.getByRole('radio', { name: 'Stack' })).toHaveAttribute('aria-checked', 'true');
      await expect(group.locator('.mp-selection-surface')).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  });
}
