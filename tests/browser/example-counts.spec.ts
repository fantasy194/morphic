import { expect, test, type Locator } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

const accessibleCount = (demo: Locator) => demo.locator('[data-slot=rolling-number-accessible]');

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('Surface compositions and legacy SectionHeader links open the same examples', async ({ page }) => {
  for (const [path, example] of [
    ['SectionHeader', 'SectionHeader'],
    ['Surface/heading', 'SectionHeader'],
    ['SectionHeader/workspace', 'SectionHeaderWorkspace'],
    ['Surface/workspace', 'SectionHeaderWorkspace'],
  ]) {
    await page.goto('/#/components/' + path);
    await expect(page.getByRole('heading', { name: 'Surface', level: 1 })).toBeVisible();
    await expect(page.locator(`[data-example=${example}]`)).toBeVisible();
    await expect(page.locator(`[data-example=${example}] [data-slot=surface]`)).toHaveCount(1);
  }
});

test('adding a note updates its list and rolls the announced count', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: 0 });
  await page.goto('/#/components/SectionHeader');
  const demo = page.locator('[data-example=SectionHeader]');
  await expect(demo.getByRole('region', { name: 'Notes list' })).toHaveAttribute('data-slot', 'surface');
  const notes = demo.getByRole('list');
  await expect(notes.getByRole('listitem')).toHaveCount(2);
  await expect(accessibleCount(demo)).toHaveText('2');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  const add = demo.getByRole('button', { name: 'Add note' });
  await add.focus();
  await add.press('Enter');
  await expect(add).toBeFocused();
  await expect(notes.getByRole('listitem')).toHaveCount(3);
  await expect(notes.getByText('Untitled note 3')).toBeVisible();
  await expect(accessibleCount(demo)).toHaveText('3');
  await expect(demo.locator('[data-slot=rolling-number-visual]')).toHaveAttribute('aria-hidden', 'true');
  await expect(demo.locator('[aria-live=polite]')).toHaveAttribute('aria-atomic', 'true');

  const track = demo.locator('[data-slot=rolling-number-track]');
  const frames: string[] = [];
  for (let i = 0; i < 12; i++) {
    await page.clock.runFor(16);
    frames.push(await track.evaluate((node: HTMLElement) => node.style.transform));
  }
  expect(frames.some((frame) => frame !== 'translateY(-1em)')).toBe(true);
  await page.clock.runFor(2000);
  expect(await track.evaluate((node: HTMLElement) => node.style.transform)).toBe('translateY(-1em)');
});

test('cleared drafts can be restored without losing new or repeatedly cleared drafts', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/components/SectionHeader/workspace');
  const demo = page.locator('[data-example=SectionHeaderWorkspace]');
  await expect(demo.getByRole('region', { name: 'Creative workspace' })).toHaveAttribute(
    'data-slot',
    'surface',
  );
  await expect(demo.getByRole('heading', { name: 'Creative workspace', level: 2 })).toBeVisible();
  await expect(demo.getByRole('listitem')).toHaveCount(1);
  await expect(accessibleCount(demo)).toHaveText('1');
  await demo.getByRole('button', { name: 'Add draft' }).click();
  await expect(demo.getByRole('listitem')).toHaveCount(2);
  await expect(demo.getByText('Untitled draft 2')).toBeVisible();
  await expect(accessibleCount(demo)).toHaveText('2');
  const clear = demo.getByRole('button', { name: 'Clear drafts' });
  await expect(clear).toHaveAttribute('data-destructive', '');
  await expect(clear).toHaveAttribute('data-mp-feedback', 'off');
  await clear.focus();
  await clear.press('Enter');
  await expect(demo.getByText('No drafts yet.')).toBeVisible();
  await expect(clear).toBeDisabled();
  await expect(accessibleCount(demo)).toHaveText('0');
  const undo = demo.getByRole('button', { name: 'Undo clear' });
  const add = demo.getByRole('button', { name: 'Add draft' });
  await expect(undo).toBeFocused();
  expect(
    await undo.evaluate((node) => ({
      focusVisible: node.matches(':focus-visible'),
      mark: getComputedStyle(node, '::after').display,
    })),
  ).toEqual({ focusVisible: true, mark: 'block' });
  await expect(demo.getByRole('status')).toHaveText('Cleared 2 drafts. Undo available.');
  expect(
    (await new AxeBuilder({ page }).include('[data-example=SectionHeaderWorkspace]').analyze()).violations,
  ).toEqual([]);
  await add.click();
  await expect(demo.getByText('Untitled draft 3')).toBeVisible();
  await expect(accessibleCount(demo)).toHaveText('1');
  await clear.click();
  await expect(undo).toBeFocused();
  await expect(demo.getByRole('status')).toHaveText('Cleared 3 drafts. Undo available.');
  await add.click();
  await expect(demo.getByText('Untitled draft 4')).toBeVisible();
  await undo.focus();
  await undo.press('Enter');
  await expect(add).toBeFocused();
  await expect(undo).toHaveCount(0);
  await expect(demo.getByRole('status')).toHaveText('Restored 3 drafts.');
  await expect(accessibleCount(demo)).toHaveText('4');
  await expect(demo.getByRole('listitem')).toHaveText([
    'Untitled draft 4',
    'Untitled draft 3',
    'Untitled draft 2',
    'Outline the next project',
  ]);
  await expect(demo.locator('[data-slot=rolling-number-track]')).toHaveCSS('filter', 'none');
  const heading = (await demo.locator('[data-slot=section-header-title]').boundingBox())!;
  const actions = (await demo.locator('[data-slot=section-header-actions]').boundingBox())!;
  expect(actions.y).toBeLessThan(heading.y + heading.height);
});

test('clearing uses a static destructive control and snaps the count to the committed result', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: 0 });
  await page.goto('/#/components/Surface/workspace');
  const demo = page.locator('[data-example=SectionHeaderWorkspace]');
  const clear = demo.getByRole('button', { name: 'Clear drafts' });
  await expect(clear).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  const material = clear.locator('[data-slot=button-surface]');
  await clear.focus();
  const matrix = () =>
    material.evaluate((node) => {
      const { a, b, c, d, e, f } = new DOMMatrixReadOnly(getComputedStyle(node).transform);
      return [a, b, c, d, e, f];
    });
  const before = await matrix();
  await page.keyboard.down('Space');
  expect(before).toEqual([1, 0, 0, 1, 0, 0]);
  expect(await matrix()).toEqual(before);
  await page.keyboard.up('Space');
  await expect(demo.getByRole('button', { name: 'Undo clear' })).toBeFocused();
  await expect(accessibleCount(demo)).toHaveText('0');
  const wheel = demo.locator('[data-slot=rolling-number-track]');
  for (let frame = 0; frame < 8; frame++) {
    await page.clock.runFor(16);
    expect(await wheel.evaluate((node: HTMLElement) => [node.style.transform, node.style.filter])).toEqual([
      'translateY(-1em)',
      '',
    ]);
  }
});

test('new notes and drafts stay at the visible top while existing rows keep their identity', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [route, example, name, original, newest] of [
    ['Surface/heading', 'SectionHeader', 'Add note', 'Plan the next steps', 'Untitled note 14'],
    [
      'Surface/workspace',
      'SectionHeaderWorkspace',
      'Add draft',
      'Outline the next project',
      'Untitled draft 13',
    ],
  ]) {
    await page.goto('/#/components/' + route);
    const demo = page.locator(`[data-example=${example}]`);
    const add = demo.getByRole('button', { name });
    const originalRow = demo.getByRole('listitem').filter({ hasText: original });
    const originalElement = await originalRow.elementHandle();
    for (let i = 0; i < 12; i++) await add.click();
    const first = demo.getByRole('listitem').first();
    await expect(first).toHaveText(newest);
    await expect(first).toBeInViewport();
    expect(await originalRow.evaluate((node, before) => node === before, originalElement)).toBe(true);
    const triggerBox = (await add.boundingBox())!;
    const firstBox = (await first.boundingBox())!;
    expect(firstBox.y - (triggerBox.y + triggerBox.height)).toBeLessThan(100);
  }
});

test('task and label counts follow their actual items', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/components/RefreshControl');
  let demo = page.locator('[data-example=RefreshControl]');
  await expect(accessibleCount(demo)).toHaveText('3');
  await demo.getByRole('button', { name: 'New task' }).click();
  await expect(demo.getByRole('listitem')).toHaveCount(4);
  await expect(demo.getByText('Untitled task')).toBeVisible();
  await expect(accessibleCount(demo)).toHaveText('4');

  await page.goto('/#/components/LiquidTokens');
  demo = page.locator('[data-example=LiquidTokens]');
  await expect(accessibleCount(demo)).toHaveText('2');
  const input = demo.getByRole('combobox', { name: 'Task labels' });
  await input.fill('Operations');
  await input.press('Enter');
  await expect(accessibleCount(demo)).toHaveText('3');
  await demo.getByRole('button', { name: 'Remove Operations' }).click();
  await expect(accessibleCount(demo)).toHaveText('2');
});

for (const language of ['en', 'zh'] as const) {
  test(`localized examples stay operable at 320px with reduced motion (${language})`, async ({ page }) => {
    const zh = language === 'zh';
    await page.addInitScript((value) => localStorage.setItem('morphic-lang', value), language);
    await page.setViewportSize({ width: 320, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: zh ? 'dark' : 'light' });
    await page.goto('/#/components/SectionHeader');
    let demo = page.locator('[data-example=SectionHeader]');
    const add = demo.getByRole('button', { name: zh ? '新增笔记' : 'Add note' });
    await add.focus();
    await add.press('Enter');
    await expect(accessibleCount(demo)).toHaveText('3');
    await expect(demo.getByRole('listitem')).toHaveCount(3);
    await expect(demo.locator('[data-slot=rolling-number-track]')).toHaveCSS('filter', 'none');
    expect(
      await demo
        .locator('[data-slot=rolling-number-track]')
        .evaluate((node: HTMLElement) => node.style.transform),
    ).toBe('translateY(-1em)');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(
      (await new AxeBuilder({ page }).include('[data-example=SectionHeader]').analyze()).violations,
    ).toEqual([]);

    await page.goto('/#/components/SectionHeader/workspace');
    demo = page.locator('[data-example=SectionHeaderWorkspace]');
    await demo.getByRole('button', { name: zh ? '新增草稿' : 'Add draft' }).press('Enter');
    await expect(accessibleCount(demo)).toHaveText('2');
    await expect(demo.getByRole('listitem')).toHaveCount(2);
    await demo.getByRole('button', { name: zh ? '清空草稿' : 'Clear drafts' }).click();
    await expect(accessibleCount(demo)).toHaveText('0');
    await expect(demo.getByText(zh ? '还没有草稿。' : 'No drafts yet.')).toBeVisible();
    const undo = demo.getByRole('button', { name: zh ? '撤销清空' : 'Undo clear' });
    await expect(undo).toBeFocused();
    await expect(demo.getByRole('status')).toHaveText(
      zh ? '已清空 2 个草稿，可以撤销。' : 'Cleared 2 drafts. Undo available.',
    );
    const addDraft = demo.getByRole('button', { name: zh ? '新增草稿' : 'Add draft' });
    await addDraft.click();
    await undo.focus();
    await undo.press('Enter');
    await expect(addDraft).toBeFocused();
    await expect(accessibleCount(demo)).toHaveText('3');
    await expect(demo.getByRole('listitem')).toHaveCount(3);
    await expect(demo.getByRole('status')).toHaveText(zh ? '已恢复 2 个草稿。' : 'Restored 2 drafts.');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    await page.goto('/#/components/RefreshControl');
    demo = page.locator('[data-example=RefreshControl]');
    await demo.getByRole('button', { name: zh ? '新建任务' : 'New task' }).press('Enter');
    await expect(accessibleCount(demo)).toHaveText('4');
    await expect(demo.getByRole('listitem')).toHaveCount(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    await page.goto('/#/components/LiquidTokens');
    demo = page.locator('[data-example=LiquidTokens]');
    const input = demo.getByRole('combobox', { name: zh ? '任务标签' : 'Task labels' });
    await input.fill('Ops');
    await input.press('Enter');
    await expect(accessibleCount(demo)).toHaveText('3');
    await demo.getByRole('button', { name: zh ? '移除 Ops' : 'Remove Ops' }).click();
    await expect(accessibleCount(demo)).toHaveText('2');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    await page.goto('/#/components/Avatar');
    demo = page.locator('[data-example=Avatar]');
    await expect(demo.getByText(zh ? '星轨' : 'Orbit')).toBeVisible();
    await expect(demo.getByText(zh ? '微光' : 'Halo', { exact: true })).toBeVisible();
    await expect(demo.getByText(zh ? '团队' : 'Team', { exact: true })).toBeVisible();
    await expect(demo.getByText(zh ? '没有图片' : 'No image')).toBeVisible();
    const pictured = demo.locator('[data-slot=avatar-image]').first();
    await expect(pictured).toHaveAttribute('data-state', 'loaded');
    await pictured.locator('img').evaluate((node) => node.setAttribute('src', 'data:image/png;base64,AAAA'));
    await expect(pictured).toHaveAttribute('data-state', 'error');
    await expect(pictured).toHaveText(zh ? '星' : 'O');
    const fallback = demo.locator('[data-slot=avatar-image]').nth(1);
    await expect(fallback).toHaveAttribute('data-state', 'fallback');
    await expect(fallback).toHaveText(zh ? '微' : 'H');
    const preview = demo.getByRole('button', { name: zh ? '预览图像' : 'Preview image' });
    await preview.focus();
    await preview.press('Enter');
    const dialog = page.getByRole('dialog', { name: zh ? '图像预览' : 'Image preview' });
    await expect(dialog.getByRole('img', { name: zh ? '星轨头像' : 'Orbit avatar' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(preview).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
