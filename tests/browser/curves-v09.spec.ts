import { expect, test, type Locator } from '@playwright/test';

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

type Shape = { supported: boolean; shape: string; radius: number; exponent: number };

async function shape(locator: Locator, pseudo?: string): Promise<Shape> {
  return locator.evaluate((element, pseudo) => {
    const style = getComputedStyle(element, pseudo);
    return {
      supported: CSS.supports('corner-shape', 'superellipse(1)'),
      shape: style.getPropertyValue('corner-shape'),
      radius: parseFloat(style.borderTopLeftRadius),
      exponent: parseFloat(style.getPropertyValue('--mp-corner-k')),
    };
  }, pseudo);
}

async function expectShape(locator: Locator, exponent: number, radius: number, pseudo?: string) {
  const result = await shape(locator, pseudo);
  expect(result.exponent).toBeCloseTo(Math.log2(exponent), 4);
  if (result.supported) {
    expect(result.radius).toBeCloseTo(radius, 1);
    const profile = result.shape.match(/superellipse\(([-\d.]+)\)/);
    expect(profile).not.toBeNull();
    expect(Number(profile![1])).toBeCloseTo(Math.log2(exponent), 4);
  } else {
    expect(result.radius).toBeCloseTo((radius * 2) / exponent, 1);
  }
}

test('search and actions in a portaled multiple Select use the chosen profile', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('morphic-superellipse', '5'));
  await page.goto('/#/components/Select/multiple');
  const field = page.getByRole('combobox', { name: 'Topics of interest' });
  await expect
    .poll(() =>
      field.evaluate((element) => Number(getComputedStyle(element).getPropertyValue('--mp-corner-k'))),
    )
    .toBeCloseTo(Math.log2(5), 4);
  await field.click();
  const popup = page.locator('.mp-select-popup:visible');
  const search = popup.getByRole('searchbox');
  const more = popup.getByRole('button', { name: 'Load more' });
  const cancel = popup.getByRole('button', { name: 'Cancel' });
  const apply = popup.getByRole('button', { name: 'Apply' });
  await expect(more).toBeVisible();
  await expectShape(search, 5, 12);
  for (const button of [more, cancel, apply]) await expectShape(button, 5, 10);
  await popup.getByRole('option', { name: 'Research' }).click();
  await apply.click();
  await expect(field).toContainText('Research');
});

test('vertical tab rail, material and focus face follow the profile while keyboard selection works', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('morphic-superellipse', '5'));
  await page.goto('/#/components/GooeyTabs/vertical');
  const rail = page.locator('.mp-tabs--vertical .mp-tab-list');
  const summary = rail.getByRole('tab', { name: 'Summary' });
  const history = rail.getByRole('tab', { name: 'History' });
  await expect(summary).toBeVisible();
  await expectShape(rail, 5, 16);
  await expectShape(rail.locator('.mp-tabs-vertical-material'), 5, 12);
  await expectShape(summary, 5, 12);
  await expectShape(summary, 5, 12, '::before');
  await summary.focus();
  await summary.press('ArrowDown');
  await expect(history).toBeFocused();
  await history.press('Enter');
  await expect(history).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', { name: 'History' })).toContainText('Review recent updates.');
});

test('remote Select retry uses the same profile in a dark portal', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/select-production.html?theme=dark');
  await page.getByRole('combobox', { name: 'Remote choice' }).click();
  const popup = page.locator('.mp-select-popup:visible');
  const search = popup.getByRole('searchbox');
  await search.fill('retry');
  const retry = popup.getByRole('button', { name: 'Retry' });
  await expect(retry).toBeVisible();
  await expect(popup).toHaveAttribute('data-mp-theme', 'dark');
  await expectShape(retry, 3, 10);
  await retry.click();
  await expect(popup.getByRole('option', { name: 'Retried result' })).toBeVisible();
});

test('a paged Select stays within a small viewport as the results arrive', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 375, height: 360 });
  await page.goto('/#/components/Select/multiple');
  const field = page.getByRole('combobox', { name: 'Topics of interest' });
  await field.click();
  const popup = page.locator('.mp-select-popup:visible');
  await expect(popup.getByRole('button', { name: 'Load more' })).toBeVisible();
  const positioner = page.locator('.mp-select-positioner:visible');
  await expect
    .poll(async () => {
      const box = await positioner.boundingBox();
      return !!box && box.y >= 7 && box.y + box.height <= 353;
    })
    .toBe(true);
  await popup.getByRole('option', { name: 'Research' }).click();
  await popup.getByRole('button', { name: 'Apply' }).click();
  await expect(field).toContainText('Research');
});

test('FluidSearch portal tracks a local provider and theme while open', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/fields05.html');
  await page.getByRole('button', { name: 'Task filters, 0 active' }).click();
  const popup = page.locator('.mp-fluid-search__popup:visible');
  const close = popup.getByRole('button', { name: 'Close filters' });
  await expectShape(close, 3, 10);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Exponent five' }).click();
  await page.getByRole('button', { name: 'Task filters, 0 active' }).click();
  await expectShape(close, 5, 10);
  await page.evaluate(() => {
    document.documentElement.dataset.mpTheme = 'dark';
  });
  await expect(popup).toHaveAttribute('data-mp-theme', 'dark');
  await expectShape(close, 5, 10);
  await popup.getByLabel('In progress').check();
  await close.click();
  await expect(page.getByRole('button', { name: 'Task filters, 1 active' })).toBeFocused();
});
