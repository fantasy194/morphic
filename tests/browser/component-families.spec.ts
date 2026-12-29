import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('the directory resolves names, props and translated tasks to a single component', async ({ page }) => {
  await page.goto('/#/components');
  const directory = page.locator('.directory');
  const search = directory.getByRole('searchbox');
  await expect(directory.getByRole('link', { name: 'Input', exact: true })).toContainText('9 examples');
  await expect(directory.getByRole('link', { name: 'Calendar', exact: true })).toContainText('7 examples');
  await expect(directory.locator('a[href^="#/components/Input"]')).toHaveCount(1);
  for (const [term, path] of [
    ['Liquid Input', 'Input/clearable'],
    ['Input endAction', 'Input/endAction'],
    ['Input loading', 'Input/loading'],
    ['Input compact', 'Input/compact'],
    ['InputGroup', 'Input/group'],
    ['ButtonVariants', 'Button/variants'],
    ['Switch compact', 'Switch/compact'],
    ['RadioGroup compact', 'RadioGroup/compact'],
    ['Calendar multiple', 'Calendar/multiple'],
    ['日期范围', 'Calendar/range'],
    ['搜索筛选', 'Input/filters'],
    ['Button magnetic', 'Button/magnetic'],
    ['Composer suggestions', 'Composer/suggestions'],
    ['Segmented Control', 'RadioGroup/segmented'],
    ['MorphicContextMenu', 'Menu/contextual'],
  ]) {
    await search.fill(term);
    await expect(directory.locator('.nav-section a')).toHaveCount(1);
    await expect(directory.locator('.nav-section a')).toHaveAttribute('href', '#/components/' + path);
  }
  await search.press('Enter');
  await expect(page.locator('.preview .demo')).toHaveAttribute('data-example', 'MorphicContextMenu');
  await expect(page.locator('.sidebar [aria-current]')).toHaveAttribute('href', '#/components/Menu');
});

test('switching examples with the keyboard preserves the component, history and active control', async ({
  page,
}) => {
  await page.goto('/#/components/LiquidInput');
  const group = page.getByRole('radiogroup', { name: 'Choose an example' });
  const first = group.getByRole('radio', { name: 'Clear', exact: true });
  const action = group.getByRole('radio', { name: 'Action', exact: true });
  const preview = page.locator('.preview .demo');
  await expect(page.locator('h1')).toHaveText('Input');
  await expect(first).toHaveAttribute('aria-checked', 'true');
  await expect(preview).toHaveAttribute('data-example', 'LiquidInput');
  await first.press('ArrowRight');
  await expect(action).toBeFocused();
  await expect(page).toHaveURL(/#\/components\/Input\/endAction$/);
  await expect(preview).toHaveAttribute('data-example', 'InputActions');
  await expect(page.locator('.detail pre code')).toContainText('endAction=');
  await expect(page.getByRole('link', { name: 'Markdown' })).toHaveAttribute(
    'href',
    './docs/components/Input.md',
  );
  await page.goBack();
  await expect(first).toHaveAttribute('aria-checked', 'true');
  await expect(preview).toHaveAttribute('data-example', 'LiquidInput');
  await page.goForward();
  await expect(action).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.sidebar [aria-current]')).toHaveAttribute('href', '#/components/Input');
  await expect(preview).toHaveCount(1);
});

for (const width of [320, 1280]) {
  test(`Input capabilities compose without changing the draft, selection or form at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/#/components/Input/endAction');
    const demo = page.locator('.preview');
    const input = demo.getByRole('textbox', { name: 'New task' });
    const add = demo.getByRole('button', { name: 'Add task' });
    const clear = demo.getByRole('button', { name: 'Clear name' });
    await input.fill('One more task');
    const original = await input.elementHandle();
    await input.evaluate((el: HTMLInputElement) => el.setSelectionRange(1, 4));
    for (const option of ['endAction', 'clearable', 'endAction', 'clearable']) {
      await demo.getByRole('switch', { name: option }).click();
      await expect(input).toHaveValue('One more task');
      expect(
        await input.evaluate(
          (el: HTMLInputElement, node) => [el === node, el.selectionStart, el.selectionEnd],
          original,
        ),
      ).toEqual([true, 1, 4]);
    }
    for (const button of [add, clear]) {
      await expect(button).toBeVisible();
      await expect
        .poll(() =>
          button.evaluate((el) => {
            const rect = el.getBoundingClientRect();
            const icon = el.querySelector('svg')!.getBoundingClientRect();
            return Math.max(
              Math.abs(icon.x + icon.width / 2 - rect.x - rect.width / 2),
              Math.abs(icon.y + icon.height / 2 - rect.y - rect.height / 2),
            );
          }),
        )
        .toBeLessThan(0.6);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await clear.click();
    await expect(input).toBeFocused();
    await expect(add).toBeDisabled();
    await input.fill('Review');
    await input.press('Enter');
    await expect(demo.locator('output')).toContainText('Review');
    await expect(input).toHaveValue('');
    await input.fill('Ship');
    await add.click();
    await expect(demo.locator('output')).toContainText('Ship');
    await expect(input).toBeFocused();
  });
}

test('collection navigation keeps a single feedback surface on the arrow in Chinese', async ({ page }) => {
  await page.goto('/#/components/inputs');
  await page.getByRole('button', { name: '简体中文' }).click();
  const back = page.locator('.collection-back');
  await expect(back).toHaveAccessibleName('组件');
  await expect(page.locator('.inputs-grid .pattern-api')).toContainText([
    'Input clearable',
    'Input filters',
    'Input status',
  ]);
  for (const slug of ['inputs', 'data']) {
    await page.goto('/#/components/' + slug);
    await expect(back).toHaveAttribute('href', '#/components');
    await back.hover();
    await expect(back).toHaveCSS('text-decoration-line', 'none');
    expect(await back.evaluate((el) => getComputedStyle(el, '::before').content)).toBe('none');
    // WebKit may skip links in the platform Tab order. Exercise the same
    // keyboard indication and activation without changing native tabindex.
    await page.keyboard.press('Tab');
    await back.focus();
    await expect(back).toBeFocused();
    expect(await back.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
    await expect(back).toHaveCSS('text-decoration-line', 'none');
    await expect
      .poll(() =>
        back.evaluate((el) =>
          Number(getComputedStyle(el.querySelector('.mp-link__icon')!, '::before').opacity),
        ),
      )
      .toBe(1);
    await back.press('Enter');
    await expect(page.locator('.directory')).toBeVisible();
  }
});
