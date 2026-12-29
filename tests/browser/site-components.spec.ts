import { expect, test } from '@playwright/test';

for (const [language, theme, width] of [
  ['en', 'light', 1366],
  ['zh', 'dark', 320],
] as const) {
  test(`FieldLabel preview and copyable example use the same controls in ${language} ${theme}`, async ({
    page,
  }) => {
    const zh = language === 'zh';
    await page.setViewportSize({ width, height: 820 });
    await page.emulateMedia({ reducedMotion: zh ? 'reduce' : 'no-preference' });
    await page.addInitScript(
      ({ language, theme }) => {
        localStorage.setItem('morphic-lang', language);
        localStorage.setItem('morphic-theme', theme);
        localStorage.setItem('morphic-palette', 'cyan');
      },
      { language, theme },
    );
    await page.goto('/#/components/FieldLabel');
    const example = page.locator('.preview [data-example="FieldLabel"]');
    const project = example.getByRole('textbox', { name: zh ? '项目名称' : 'Project name', exact: true });
    await expect(project).toHaveClass(/mp-input/);
    await expect(project).toHaveAttribute('required', '');
    await example.locator('label.mp-field-label').click();
    await expect(project).toBeFocused();
    await project.fill('Orbit');
    await page.keyboard.press('Tab');
    const group = example.getByRole('group', { name: zh ? '项目功能' : 'Project features' });
    const search = group.getByRole('checkbox', { name: zh ? '搜索' : 'Search' });
    const notes = group.getByRole('checkbox', { name: zh ? '笔记' : 'Notes' });
    await expect(group.locator('.mp-checkbox__root')).toHaveCount(2);
    await expect(search).toBeFocused();
    await expect(search).toBeChecked();
    await expect(notes).not.toBeChecked();
    await page.keyboard.press('Space');
    await expect(search).not.toBeChecked();
    await group.getByText(zh ? '笔记' : 'Notes', { exact: true }).click();
    await expect(notes).toBeChecked();
    await page.getByRole('button', { name: zh ? '重置示例' : 'Reset example', exact: true }).click();
    await expect(project).toHaveValue('');
    await expect(search).toBeChecked();
    await expect(notes).not.toBeChecked();
    const source = page.locator('.detail > .mp-code-block pre code');
    await expect(source).toContainText('<Input');
    await expect(source).toContainText('<Checkbox');
    await expect(source).not.toContainText('<input');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
      0,
    );
  });
}
