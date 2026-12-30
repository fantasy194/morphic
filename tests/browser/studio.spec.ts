import { expect, test, type Locator } from '@playwright/test';

async function resolvedColors(node: Locator) {
  return node.evaluate((element) => {
    const probe = document.createElement('span');
    element.appendChild(probe);
    const colors = ['--mp-text', '--mp-floating', '--mp-accent', '--mp-floating-outline'].map((token) => {
      probe.style.color = 'var(' + token + ')';
      return getComputedStyle(probe).color;
    });
    probe.remove();
    return [...colors, getComputedStyle(element).colorScheme];
  });
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('the shadcn guide uses this origin, with keyboard navigation and a distinct palette sample', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto('/#/docs/cdn');
  await page.getByRole('radio', { name: 'jsDelivr' }).press('ArrowRight');
  await expect(page).toHaveURL(/#\/docs\/registry$/);
  const registry = page.getByRole('radio', { name: 'shadcn' });
  await expect(registry).toBeFocused();
  await page.reload();
  await expect(registry).toBeChecked();
  const config = await page.getByLabel('components.json code').textContent();
  expect(JSON.parse(config!).registries['@morphic']).toBe(new URL('./r/', page.url()).href + '{name}.json');
  await expect(page.getByLabel('Terminal code')).toContainText('add @morphic/provider');
  await expect(page.getByLabel('Example.tsx code')).toContainText('palette="shadcn"');
  await expect(page.getByLabel('CSS code', { exact: true })).toContainText('--mp-accent-pair');
  await expect(page.locator('link[rel=alternate]')).toHaveAttribute('href', './docs/registry.md');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: 'Try host colors' }).click();
  await expect(page.locator('[data-example=HostTheme]')).toBeVisible();
});

test('scoped theme, motion and density update in place, including the select portal', async ({ page }) => {
  await page.goto('/#/showcase/studio');
  const scope = page.getByRole('region', { name: 'Live preview' });
  const inspector = page.getByRole('complementary', { name: 'Preview settings' });
  const form = scope.locator('.studio-playlist');
  const input = form.getByRole('textbox', { name: 'Playlist name' });
  await expect(input).toHaveCSS('height', '48px');
  const original = await input.elementHandle();
  await input.fill('Orbit');
  await expect(form.locator('strong')).toHaveText('Orbit');
  const shellColors = await resolvedColors(inspector);
  await inspector.getByRole('radio', { name: 'Compact' }).click();
  await inspector.getByRole('radio', { name: 'Dark' }).click();
  await inspector.getByRole('button', { name: 'Aqua' }).click();
  await expect(scope).toHaveAttribute('data-mp-palette', 'aqua');
  await expect(scope).toHaveCSS('color-scheme', 'dark');
  await expect(input).toHaveCSS('height', '32px');
  await expect(input).toHaveValue('Orbit');
  expect(await input.evaluate((node, first) => node === first, original)).toBe(true);
  await expect(form.locator('.mp-switch')).toHaveClass(/mp-switch--compact/);
  expect(await resolvedColors(inspector)).toEqual(shellColors);
  await inspector.getByRole('switch', { name: 'Reduce motion' }).click();
  await expect(scope).toHaveAttribute('data-mp-feedback-reduced', '');
  const trigger = form.locator('[data-slot=select-trigger]');
  await trigger.focus();
  await page.keyboard.press('Enter');
  const popup = page.locator('[data-slot=select-popup]');
  await expect(popup).toBeVisible();
  await expect.poll(() => resolvedColors(popup)).toEqual(await resolvedColors(scope));
  await page.getByRole('option', { name: 'Only me' }).click();
  await expect(form.getByRole('switch')).toBeDisabled();
  await expect(form.getByRole('switch')).not.toBeChecked();
  await expect(page.locator('.studio pre').first()).toContainText('density="compact"');
  await inspector.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(input).toHaveCSS('height', '48px');
  await expect(input).toHaveValue('Orbit');
  await expect(scope).toHaveAttribute('data-mp-palette', 'teal');
  await scope.getByRole('button', { name: 'Reset example' }).click();
  await expect(input).toHaveValue('Midnight radio');
});

test('narrow studio keeps the host dark theme and operating-system motion preference', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('morphic-lang', 'zh'));
  await page.goto('/#/showcase/studio');
  const scope = page.locator('.studio-stage');
  await expect(scope).toHaveAttribute('data-mp-feedback-reduced', '');
  await expect(page.locator('.studio-inspector').getByRole('switch')).toBeEnabled();
  await expect(page.locator('.studio-inspector').getByRole('switch')).not.toBeChecked();
  await page.locator('.studio-inspector').getByRole('radio', { name: '跟随系统' }).click();
  await expect(scope).toHaveCSS('color-scheme', 'dark');
  const cover = scope.locator('.studio-playlist .mp-surface--transparent > svg');
  await expect(cover).toBeVisible();
  await expect(cover).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await scope.locator('.studio-toolbar [data-slot=select-trigger]').click();
  const search = page.locator('[data-slot=select-search] input, input[data-slot=select-search]').first();
  await search.fill('InputGroup');
  await page.getByRole('option').filter({ hasText: 'Input' }).first().click();
  await expect(scope.locator('[data-example=InputGroup]')).toBeVisible();
  await page.getByRole('radio', { name: '安装', exact: true }).click();
  await expect(page.locator('.studio pre').first()).toContainText('/r/input-group.json');
  await expect(page.locator('.studio pre').last()).toContainText('@/components/ui/morphic/input-group');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('install instructions follow the selected example and can recover after a failed request', async ({
  page,
}) => {
  await page.route('**/r/examples.json', (route) => route.fulfill({ status: 503, body: 'offline' }), {
    times: 1,
  });
  await page.goto('/#/components/Input/group');
  await page.getByRole('radio', { name: 'Install', exact: true }).click();
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  const install = page.getByRole('region', { name: 'Install source' });
  const command = install.locator('pre').first();
  await expect(command).toContainText('npx shadcn@');
  await expect(command).toContainText(new URL('./r/input-group.json', page.url()).href);
  await expect(command).toContainText('/r/switch.json');
  await expect(install.locator('pre').last()).not.toContainText('@fantasy194/morphic');
  await expect(page.locator('.preview')).toHaveCount(1);
});

test('a malformed install manifest cannot replace the interactive example', async ({ page }) => {
  await page.route(
    '**/r/examples.json',
    (route) =>
      route.fulfill({
        json: { HostTheme: { items: 'provider', source: {} } },
      }),
    { times: 1 },
  );
  await page.goto('/#/components/MorphicProvider/shadcn');
  await page.getByRole('radio', { name: 'Install', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('unavailable');
  await page.getByRole('button', { name: 'Use dark mode' }).click();
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Install source' })).toContainText(
    '/r/morphic-provider.json',
  );
  await expect(page.getByRole('button', { name: 'Use light mode' })).toBeVisible();
});
