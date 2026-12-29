import { test, expect } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('an example opens in the studio at its exact variant, even with a narrow keyboard viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/#/components/Input/group');
  const link = page.getByRole('link', { name: 'Open in studio' });
  await expect(link).toHaveAttribute('href', '#/showcase/studio/InputGroup');
  await expect(link.locator('svg')).toBeVisible();
  await link.press('Enter');
  await expect(page.locator('.studio [data-example=InputGroup]')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Component reference' })).toHaveAttribute(
    'href',
    '#/components/Input/group',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.goBack();
  await expect(page.locator('.detail [data-example=InputGroup]')).toBeVisible();
});

test('copying a preview serializes only display settings and restores them in a fresh document', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          document.documentElement.dataset.previewCopy = value;
        },
      },
    });
  });
  await page.goto('/?private=draft#/showcase/studio');
  const form = page.locator('.studio-playlist');
  await form.getByRole('textbox').fill('Do not copy this');
  const inspector = page.locator('.studio-inspector');
  await inspector.getByRole('radio', { name: 'Dark' }).click();
  await inspector.getByRole('radio', { name: 'Compact' }).click();
  await inspector.getByRole('button', { name: 'Aqua' }).click();
  await inspector.getByRole('switch').click();
  await inspector.getByRole('slider').press('ArrowRight');
  await page.getByRole('button', { name: 'Copy preview link' }).press('Enter');
  await expect(page.locator('.studio .page-heading').getByRole('button', { name: 'Copied' })).toBeVisible();
  const copied = await page.locator('html').getAttribute('data-preview-copy');
  expect(copied).toBe(
    new URL(
      '/#/showcase/studio/Playlist?palette=aqua&mode=dark&density=compact&motion=reduce&curve=3.6',
      page.url(),
    ).href,
  );
  await page.goto(copied!);
  await expect(form.getByRole('textbox')).toHaveValue('Midnight radio');
  await expect(form.getByRole('textbox')).toHaveCSS('height', '32px');
  const scope = page.locator('.studio-stage');
  await expect(scope).toHaveAttribute('data-mp-palette', 'aqua');
  await expect(scope).toHaveCSS('color-scheme', 'dark');
  await expect(scope).toHaveAttribute('data-mp-feedback-reduced', '');
  await expect(inspector.getByRole('slider')).toHaveValue('3.6');
  await expect(page.locator('.studio pre').first()).toContainText('superellipse: 3.6');
});

test('invalid presets never select arbitrary paths and clipboard failure has a link-specific hint', async ({
  page,
}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.goto('/#/showcase/studio/__proto__?palette=no&mode=bad&curve=Infinity');
  await expect(page.locator('.studio-playlist')).toBeVisible();
  await expect(page.locator('.studio-stage')).toHaveAttribute('data-mp-palette', 'teal');
  await expect(page.locator('.studio-stage')).toHaveCSS('color-scheme', 'light');
  await expect(page.locator('.studio pre').first()).toContainText('superellipse: 3.5');
  await page.getByRole('button', { name: 'Copy preview link' }).click();
  await expect(page.getByRole('button', { name: 'Could not copy link' })).toBeVisible();
  await page.goto('/#/showcase/studio/ButtonVariants?palette=cyan&mode=dark&curve=9');
  await expect(page.locator('.studio [data-example=ButtonVariants]')).toBeVisible();
  await expect(page.locator('.studio-stage')).toHaveAttribute('data-mp-palette', 'cyan');
  await expect(page.locator('.studio pre').first()).toContainText('superellipse: 3.5');
});
