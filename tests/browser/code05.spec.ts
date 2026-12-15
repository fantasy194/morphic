import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

const sample = `const task = 'Review the launch plan';
// A harmless sample, never a live element.
const label = '<img src=x onerror="window.codeInjected=true">';
const longLine = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdefghijklmnopqrstuvwxyz';`;
const terminal = 'npm install @fantasy194/morphic\nnpm run dev';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/code05.html');
  expect(response?.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('source stays exact, highlighted and inert while terminal text stays plain', async ({ page }) => {
  const source = page.getByRole('region', { name: 'Source code' });
  const code = source.locator('code');
  await expect(code).toHaveText(sample);
  expect(await source.locator('.mp-code-keyword').count()).toBeGreaterThan(0);
  expect(await source.locator('.mp-code-string').count()).toBeGreaterThan(0);
  await expect(source.locator('img')).toHaveCount(0);
  expect(await page.evaluate(() => window.codeInjected)).toBeUndefined();
  const terminalBlock = page.getByRole('region', { name: 'Terminal' });
  await expect(terminalBlock.locator('code')).toHaveText(terminal);
  await expect(terminalBlock.locator('code span')).toHaveCount(0);
  const pre = source.locator('pre');
  await pre.focus();
  await expect(pre).toBeFocused();
  await expect(pre).toHaveCSS('outline-style', 'none');
  await expect(pre).toHaveCSS('box-shadow', /inset/);
  await expect(pre).toHaveCSS('box-shadow', /4px/);
});

test('the copy button reports success, restores its label and copies the exact source', async ({ page }) => {
  await page.clock.install();
  const source = page.getByRole('region', { name: 'Source code' });
  const button = source.getByRole('button', { name: 'Copy', exact: true });
  await expect(button).toHaveAttribute('aria-live', 'polite');
  await expect(button).toHaveClass(/mp-button--compact/);
  await button.focus();
  await button.press('Enter');
  await expect(source.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => window.codeClipboard.history[0])).toBe(sample);
  await page.clock.fastForward(2300);
  await expect(source.getByRole('button', { name: 'Copy', exact: true })).toBeFocused();
});

test('a clipboard rejection explains the recovery and the default label returns', async ({ page }) => {
  await page.clock.install();
  await page.evaluate(() => {
    window.codeClipboard.mode = 'failure';
  });
  const source = page.getByRole('region', { name: 'Source code' });
  await source.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(source.getByRole('button', { name: 'Select code to copy' })).toBeVisible();
  await page.clock.fastForward(2300);
  await expect(source.getByRole('button', { name: 'Copy', exact: true })).toBeVisible();
});

test('an unavailable clipboard shows the manual-copy instruction', async ({ page }) => {
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }),
  );
  const source = page.getByRole('region', { name: 'Source code' });
  await source.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(source.getByRole('button', { name: 'Select code to copy' })).toBeVisible();
});

test('pending copy operations do not claim success and the latest result wins', async ({ page }) => {
  await page.evaluate(() => {
    window.codeClipboard.mode = 'pending';
  });
  const standalone = page.getByRole('region', { name: 'Standalone copy' });
  await standalone.getByRole('button', { name: 'Copy task link' }).click();
  await expect(standalone.getByRole('button', { name: 'Copying…' })).toBeVisible();
  await standalone.getByRole('button', { name: 'Copying…' }).click();
  await expect.poll(() => page.evaluate(() => window.codeClipboard.pending.length)).toBe(2);
  await page.evaluate(() => window.codeClipboard.pending[0].resolve());
  await expect(standalone.getByRole('button', { name: 'Copying…' })).toBeVisible();
  await page.evaluate(() => window.codeClipboard.pending[1].reject());
  await expect(standalone.getByRole('button', { name: 'Select code to copy' })).toBeVisible();
});

test('changing text or unmounting ignores the results of older clipboard requests', async ({ page }) => {
  await page.evaluate(() => {
    window.codeClipboard.mode = 'pending';
  });
  const standalone = page.getByRole('region', { name: 'Standalone copy' });
  await standalone.getByRole('button', { name: 'Copy task link' }).click();
  await page.getByRole('button', { name: 'Change text' }).click();
  await expect(standalone.getByRole('button', { name: 'Copy task link' })).toBeVisible();
  await page.evaluate(() => window.codeClipboard.pending[0].resolve());
  await expect(standalone.getByRole('button', { name: 'Copy task link' })).toBeVisible();
  await standalone.getByRole('button', { name: 'Copy task link' }).click();
  expect(await page.evaluate(() => window.codeClipboard.history.at(-1))).toBe('https://example.org/task/99');
  await page.getByRole('button', { name: 'Toggle copy' }).click();
  await page.evaluate(() => window.codeClipboard.pending[1].resolve());
  await expect(standalone.getByRole('button')).toHaveCount(0);
  await page.getByRole('button', { name: 'Toggle copy' }).click();
  await expect(standalone.getByRole('button', { name: 'Copy task link' })).toBeVisible();
});

test('switching a source resets its pending copy and localization covers both controls', async ({ page }) => {
  await page.evaluate(() => {
    window.codeClipboard.mode = 'pending';
  });
  const source = page.getByRole('region', { name: 'Source code' });
  await source.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(source.getByRole('button', { name: 'Copying…' })).toBeVisible();
  await page.getByRole('button', { name: 'Change source' }).click();
  await page.evaluate(() => window.codeClipboard.pending[0].resolve());
  await expect(source.getByRole('button', { name: 'Copy', exact: true })).toBeVisible();
  await expect(source.locator('code')).toHaveText("const task = 'Draft the release notes';");
  await page.getByRole('button', { name: 'Toggle language' }).click();
  await expect(source.getByRole('button', { name: '复制', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '复制链接' })).toBeVisible();
  await expect(source.locator('pre')).toHaveAttribute('aria-label', 'TSX 代码');
});

test('theme, compact layout, feedback and reduced motion preserve hit areas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 320, height: 740 });
  const source = page.getByRole('region', { name: 'Source code' });
  const button = source.getByRole('button', { name: 'Copy', exact: true });
  const surface = button.locator('.mp-button__surface');
  const block = source.locator('.mp-code-block');
  const original = await button.boundingBox();
  await button.hover();
  await page.mouse.down();
  await expect
    .poll(() => surface.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a))
    .toBeLessThan(0.99);
  expect(await button.boundingBox()).toEqual(original);
  await page.mouse.up();
  await page.getByRole('button', { name: 'Exponent 5' }).click();
  await expect(block).toHaveCSS('--mp-corner-scale', '0.4');
  await page.getByRole('button', { name: 'Toggle reduced motion' }).click();
  const currentButton = source.getByRole('button');
  await expect(currentButton).toHaveAttribute('data-mp-feedback-reduced', '');
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await source.evaluate((element) => element.style.setProperty('--mp-code-bg', 'rgb(32, 22, 50)'));
  await expect(block).toHaveCSS('background-color', 'rgb(32, 22, 50)');
  const widths = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  expect(widths[1]).toBeLessThanOrEqual(widths[0]);
  const pre = source.locator('pre');
  expect(await pre.evaluate((element) => element.scrollWidth)).toBeGreaterThan(
    await pre.evaluate((element) => element.clientWidth),
  );
  const result = await new AxeBuilder({ page }).include('[aria-label="Source code"]').analyze();
  expect(result.violations).toEqual([]);
});

test('server markup hydrates without changing code or its actions', async ({ page }) => {
  await page.goto('/checks/code05.html?hydrate');
  await expect(page.locator('#root')).toHaveAttribute('data-hydration-errors', '0');
  const source = page.getByRole('region', { name: 'Source code' });
  await expect(source.locator('code')).toHaveText(sample);
  await source.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(source.getByRole('button', { name: 'Copied' })).toBeVisible();
});

test('copies to the browser clipboard', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Clipboard permissions differ between browser engines');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/checks/code05.html?real');
  const source = page.getByRole('region', { name: 'Source code' });
  await source.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(source.getByRole('button', { name: 'Copied' })).toBeVisible();
  const actual = await page.evaluate(() => navigator.clipboard.readText());
  // The Windows clipboard uses CRLF when it stores plain text.
  expect(actual.replace(/\r\n/g, '\n')).toBe(sample);
});
