import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

const xml = `<?xml version="1.0"?>\n<garden name="A &amp; B">\n  <!-- first\n       second -->\n  <note><![CDATA[<img src=x onerror="window.xmlInjected=true">]]></note>\n  <long>${'wide'.repeat(100)}</long>\n</garden>\n`;
const large = '<item key="x">sample &amp; data</item>\n'.repeat(3000);

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('XML remains inert and selectable; line numbers never enter the source or copy', async ({ page }) => {
  await page.goto('/checks/code-xml.html');
  const region = page.getByRole('region', { name: 'XML source' });
  const code = region.locator('code');
  const pre = region.locator('pre');
  await expect(code).toHaveText(xml);
  await expect(code.locator('img, garden, note')).toHaveCount(0);
  expect(await page.evaluate(() => window.xmlInjected)).toBeUndefined();
  for (const kind of ['name', 'property', 'string', 'comment']) {
    expect(await code.locator(`.mp-code-${kind}`).count()).toBeGreaterThan(0);
  }
  const numbers = code.locator('[data-line]');
  await expect(numbers).toHaveCount(xml.split('\n').length);
  await expect(numbers.first()).toHaveAttribute('aria-hidden', 'true');
  await expect
    .poll(() => numbers.first().evaluate((node) => getComputedStyle(node, '::before').content))
    .toBe('"1"');
  const selected = await code.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    return selection.toString();
  });
  // Native selection may expose Windows CRLF even for LF source.
  expect(selected.replace(/\r\n/g, '\n')).toBe(xml);
  await pre.focus();
  await expect(pre).toBeFocused();
  await expect(pre).toHaveCSS('box-shadow', /inset/);
  await region.getByRole('button', { name: 'Copy', exact: true }).focus();
  await region.getByRole('button', { name: 'Copy', exact: true }).press('Enter');
  await expect(region.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => window.xmlClipboard[0])).toBe(xml);
});

test('wrapping, line numbers and sizing are independent and retain original JSON and plain text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/checks/code-xml.html');
  const region = page.getByRole('region', { name: 'XML source' });
  const pre = region.locator('pre');
  const code = region.locator('code');
  await expect(code).toHaveCSS('font-size', '18px');
  expect(parseFloat(await code.evaluate((node) => getComputedStyle(node).lineHeight))).toBeCloseTo(25.2, 2);
  expect(await pre.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
  const longLine = code.locator('.mp-code-line').nth(5);
  const offsets = await longLine.evaluate((line) => {
    const number = line.querySelector('[data-line="6"]')!;
    const token = line.querySelector('.mp-code-name')!;
    // The gutter box includes line leading, while an inline token's box depends on
    // the platform font. An empty inline block's bottom edge marks its baseline.
    const baseline = (node: Element) => {
      const probe = document.createElement('span');
      probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;overflow:hidden';
      node.prepend(probe);
      const y = probe.getBoundingClientRect().bottom;
      probe.remove();
      return y;
    };
    const offset = () => Math.abs(baseline(number) - baseline(token));
    const normal = offset();
    line.style.lineHeight = '2';
    const spacious = offset();
    line.style.removeProperty('line-height');
    return [normal, spacious];
  });
  for (const offset of offsets) expect(offset).toBeLessThan(0.5);
  await page.getByRole('button', { name: 'Toggle wrap' }).click();
  expect(await pre.evaluate((node) => node.scrollWidth)).toBeGreaterThan(
    await pre.evaluate((node) => node.clientWidth),
  );
  await page.getByRole('button', { name: 'Toggle numbers' }).click();
  await expect(code.locator('[data-line]')).toHaveCount(0);
  await expect(code).toHaveText(xml);
  const json = page.getByRole('region', { name: 'JSON source' }).locator('code');
  await expect(json.locator('[data-line]')).toHaveCount(4);
  await expect(json.locator('.mp-code-property')).toHaveCount(2);
  const text = page.getByRole('region', { name: 'Text source' }).locator('code');
  await expect(text.locator('[data-line]')).toHaveCount(4);
  await expect(text).toHaveText('first\n\nthird\n');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const result = await new AxeBuilder({ page }).include('[aria-label="XML source"]').analyze();
  expect(result.violations).toEqual([]);
});

test('a token-dense source remains complete and selectable with bounded highlight markup', async ({
  page,
}) => {
  await page.goto('/checks/code-xml.html');
  await page.getByRole('button', { name: 'Toggle large source' }).click();
  const code = page.getByRole('region', { name: 'XML source' }).locator('code');
  await expect(code).toHaveText(large);
  await expect(code.locator('[data-line]')).toHaveCount(3001);
  await expect(code.locator('.mp-code-name, .mp-code-property, .mp-code-string')).toHaveCount(0);
  const selected = await code.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    return selection.toString();
  });
  expect(selected.replace(/\r\n/g, '\n') === large).toBe(true);
});

test('copy preserves mixed CRLF, CR and LF characters', async ({ page }) => {
  await page.goto('/checks/code-xml.html');
  const source = '<root>\r\nfirst\rsecond\n</root>\r\n';
  const region = page.getByRole('region', { name: 'Mixed line endings' });
  const code = region.locator('code');
  expect(await code.textContent()).toBe(source);
  await expect(code.locator('[data-line]')).toHaveCount(5);
  await region.getByRole('button', { name: 'Copy', exact: true }).click();
  expect(await page.evaluate(() => window.xmlClipboard[0])).toBe(source);
});

test('server-rendered line numbers hydrate with the original source', async ({ page }) => {
  await page.goto('/checks/code-xml.html?hydrate');
  await expect(page.locator('#root')).toHaveAttribute('data-hydration-errors', '0');
  const region = page.getByRole('region', { name: 'Mixed line endings' });
  await region.getByRole('button', { name: 'Copy', exact: true }).click();
  expect(await page.evaluate(() => window.xmlClipboard[0])).toBe('<root>\r\nfirst\rsecond\n</root>\r\n');
  await expect(page.locator('#root')).toHaveAttribute('data-hydration-errors', '0');
});

test('the selected source copies through the browser clipboard', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Clipboard permissions differ between browser engines');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/checks/code-xml.html?real');
  const code = page.getByRole('region', { name: 'XML source' }).locator('code');
  await code.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await page.keyboard.press('Control+C');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replace(/\r\n/g, '\n')).toBe(xml);
});
