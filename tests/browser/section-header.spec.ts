import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

for (const [width, theme, language, direction] of [
  [320, 'light', 'en', 'ltr'],
  [320, 'dark', 'zh', 'rtl'],
  [1280, 'light', 'zh', 'ltr'],
] as const) {
  test(`header wraps and preserves focus at ${width}px in ${theme} ${language} ${direction}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/checks/section-header.html' + (language === 'zh' ? '?zh' : ''));
    await page.evaluate(
      ({ theme, language, direction }) => {
        document.documentElement.dataset.mpTheme = theme;
        document.documentElement.lang = language;
        document.documentElement.dir = direction;
      },
      { theme, language, direction },
    );
    const header = page.getByTestId('header');
    const title = header.getByRole('heading', { level: 1 });
    const navigation = header.getByRole('navigation', {
      name: language === 'zh' ? '工作区导航' : 'Workspace navigation',
    });
    const link = navigation.getByRole('link');
    const clear = header.getByRole('button', { name: language === 'zh' ? '清除' : 'Clear' });
    const add = header.getByRole('button', {
      name:
        language === 'zh'
          ? '查看所有尚未完成并需要进一步讨论的草稿'
          : 'ReviewEveryDraftThatStillNeedsAConversationWithTheWholeTeam',
    });
    await expect(title).toBeVisible();
    await expect(header.locator('.mp-section-header__description')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(clear).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(add).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(header.locator('.mp-section-header__context')).toHaveText(
      language === 'zh' ? '当前 1 项' : '1 current items',
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const overflow = await header.evaluate((root) =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          '.mp-section-header__title, .mp-section-header__description, .mp-section-header__navigation, .mp-section-header__context, .mp-section-header__actions, button, .mp-button__content',
        ),
      )
        .filter((node) => node.scrollWidth > node.clientWidth + 1)
        .map((node) => `${node.tagName}.${node.className}: ${node.scrollWidth}/${node.clientWidth}`),
    );
    expect(overflow).toEqual([]);
    const result = await new AxeBuilder({ page }).include('[data-testid="header"]').analyze();
    expect(result.violations).toEqual([]);
  });
}
