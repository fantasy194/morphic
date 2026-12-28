import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

const json = `{\n  "quoted": "A \\\"quote\\\" and <img src=x onerror=alert(1)>",\n  "amount": -12.5e+2,\n  "ready": true,\n  "none": null\n}`;
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><circle cx="10" cy="10" r="8" fill="purple"/></svg>';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('fallback follows the current identity across pending, stale and failed images', async ({ page }) => {
  let releaseA!: () => void;
  let releaseB!: () => void;
  const waitA = new Promise<void>((resolve) => {
    releaseA = resolve;
  });
  const waitB = new Promise<void>((resolve) => {
    releaseB = resolve;
  });
  let startedA = false;
  let startedB = false;
  await page.route('**/identity-a.svg', async (route) => {
    startedA = true;
    await waitA;
    await route.fulfill({ contentType: 'image/svg+xml', body: svg }).catch(() => {});
  });
  await page.route('**/identity-b.svg', async (route) => {
    startedB = true;
    await waitB;
    await route.fulfill({ contentType: 'image/svg+xml', body: svg }).catch(() => {});
  });
  await page.route('**/identity-broken.svg', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/checks/identity-production.html');
  const identity = page.getByRole('region', { name: 'Identity' });
  const current = identity.locator('[data-current-avatar]');
  const image = current.locator('.mp-avatar__image');
  await expect(identity.getByRole('img', { name: 'Sky' })).toHaveText('S');
  await expect(current.getByRole('button', { name: 'Details' })).toBeVisible();
  await current.getByRole('button', { name: 'Details' }).focus();
  await expect(current.getByRole('button', { name: 'Details' })).toBeFocused();
  await page.getByRole('button', { name: 'Use A' }).click();
  await expect.poll(() => startedA).toBe(true);
  await expect(image).toHaveAttribute('data-state', 'loading');
  await expect(image).toHaveText('A');
  await page.getByRole('button', { name: 'Use B', exact: true }).click();
  await expect.poll(() => startedB).toBe(true);
  await expect(image).toHaveAttribute('data-state', 'loading');
  await expect(image).toHaveText('B');
  await page.evaluate(() => window.oldIdentityImage?.dispatchEvent(new Event('load')));
  releaseA();
  await expect(image).toHaveAttribute('data-state', 'loading');
  releaseB();
  await expect(image).toHaveAttribute('data-state', 'loaded');
  await expect(current).toContainText('Birch');
  await page.getByRole('button', { name: 'Use broken' }).click();
  await expect(image).toHaveAttribute('data-state', 'error');
  await expect(image).toHaveText('C');
  await page.getByRole('button', { name: 'Remove image' }).click();
  await expect(image).toHaveAttribute('data-state', 'fallback');
  await expect(image).toHaveText('D');
  await expect(image.locator('img')).toHaveCount(0);
});

test('JSON highlighting is inert and copy preserves the original, while text mode is plain', async ({
  page,
}) => {
  await page.goto('/checks/identity-production.html');
  const source = page.getByRole('region', { name: 'JSON source' });
  const code = source.locator('code');
  await expect(code).toHaveText(json);
  for (const kind of ['property', 'string', 'number', 'keyword']) {
    expect(await code.locator(`.mp-code-${kind}`).count()).toBeGreaterThan(0);
  }
  await expect(code.locator('img')).toHaveCount(0);
  const plain = page.getByRole('region', { name: 'Plain text' }).locator('code');
  await expect(plain).toHaveText(json);
  await expect(plain.locator('span')).toHaveCount(0);
  await source.locator('pre').focus();
  await expect(source.locator('pre')).toBeFocused();
  await source.getByRole('button', { name: 'Copy', exact: true }).focus();
  await source.getByRole('button', { name: 'Copy', exact: true }).press('Enter');
  await expect(source.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => window.identityCopied[0])).toBe(json);
});

test('currency examples localize missing values and keep the amount current', async ({ page }) => {
  await page.goto('/checks/identity-production.html');
  const english = page.getByRole('region', { name: 'Currency example' });
  const chinese = page.getByRole('region', { name: '货币示例' });
  await expect(english.getByText('Amount unavailable')).toBeVisible();
  await expect(chinese.getByText('暂无金额')).toBeVisible();
  await english.getByRole('button', { name: 'Add 25' }).click();
  await chinese.getByRole('button', { name: '增加 25' }).click();
  for (const [region, locale] of [
    [english, 'en-US'],
    [chinese, 'zh-CN'],
  ] as const) {
    const expected = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
      currencyDisplay: 'code',
    }).format(1305.5);
    await expect(region.locator('.mp-rolling-sr')).toHaveText(expected);
  }
});

for (const theme of ['light', 'dark']) {
  test(`currency and keyboard preview work at 320px with ${theme} theme and reduced motion`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/checks/identity-production.html');
    await page.evaluate((value) => {
      document.documentElement.dataset.mpTheme = value;
    }, theme);
    const currency = page.getByRole('region', { name: 'Currency', exact: true });
    const value = currency.locator('.mp-rolling-sr');
    const expected = (amount: number) =>
      new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', currencyDisplay: 'code' }).format(
        amount,
      );
    await expect(value).toHaveText(expected(1280.5));
    await currency.getByRole('button', { name: 'Increase' }).click();
    await expect(value).toHaveText(expected(1305.5));
    const trigger = page.getByRole('button', { name: 'Preview image' });
    await trigger.focus();
    await trigger.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Image preview' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('img', { name: 'Cloud Hill Studio' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const result = await new AxeBuilder({ page }).include('main').analyze();
    expect(result.violations).toEqual([]);
  });
}
