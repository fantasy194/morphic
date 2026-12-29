import { expect, test, type Locator } from '@playwright/test';

function paint(target: Locator, layer: '::before' | '::after' | null = '::before') {
  return target.evaluate((element, pseudo) => {
    const style = getComputedStyle(element, pseudo);
    return {
      drawn: style.content !== 'none' && style.display !== 'none',
      width: parseFloat(style.width),
      height: parseFloat(style.height),
      opacity: Number(style.opacity),
      clip: style.clipPath,
      y: new DOMMatrixReadOnly(style.transform).d,
    };
  }, layer);
}

async function focusWithKeyboard(target: Locator) {
  // Links do not participate in the default Tab order on all platforms.
  await target.focus();
  await target.press('a');
  await expect(target).toBeFocused();
  expect(await target.evaluate((node) => node.matches(':focus-visible'))).toBe(true);
}

test('the masthead keeps a single route line when hover and keyboard focus coincide', async ({ page }) => {
  await page.goto('/');
  const nav = page.locator('.mast .mp-navigation');
  const active = nav.getByRole('link', { name: 'Playground' });
  const label = active.locator('.mp-navigation__label');
  const line = active.locator('.mp-navigation__indicator');
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 820 });
    await page.emulateMedia({ colorScheme: width === 320 ? 'dark' : 'light' });
    await page.mouse.move(0, 0);
    await expect(active).toHaveCSS(
      'color',
      await page.locator('body').evaluate((el) => getComputedStyle(el).color),
    );
    await active.hover();
    const box = await active.boundingBox();
    await expect.poll(async () => (await paint(label)).opacity).toBeGreaterThan(0);
    await focusWithKeyboard(active);
    expect(await active.evaluate((node) => node.matches(':hover'))).toBe(true);
    expect((await paint(active)).drawn).toBe(false);
    expect((await paint(label, '::after')).drawn).toBe(false);
    const surface = await paint(label);
    expect(surface.height).toBeLessThan(box!.height - 8);
    expect(surface.width).toBeGreaterThan(box!.width);
    expect(surface.opacity).toBe(1);
    expect(
      await label.evaluate((node) => {
        const sample = document.createElement('span');
        sample.style.color = 'var(--mp-accent-ink)';
        node.append(sample);
        const matches = getComputedStyle(node).color === getComputedStyle(sample).color;
        sample.remove();
        return matches;
      }),
    ).toBe(true);
    await expect(line).toBeVisible();
    await focusWithKeyboard(nav.getByRole('link', { name: 'Components' }));
    await expect(active).toHaveAttribute('aria-current', 'page');
    expect(await active.boundingBox()).toEqual(box);
    await expect(nav.locator('.mp-navigation__indicator')).toHaveCount(1);
    expect((await line.boundingBox())!.width).toBeCloseTo(box!.width, 0);
  }
});

test('the vertical route receives pressure through its moving material', async ({ page }) => {
  await page.goto('/checks/nav05.html');
  const nav = page.getByRole('navigation', { name: 'Sections' });
  const active = nav.locator('[aria-current]');
  const indicator = active.locator('.mp-navigation__indicator');
  await active.hover();
  expect((await paint(active)).drawn).toBe(false);
  const before = await active.boundingBox();
  await page.mouse.down();
  await expect.poll(async () => (await paint(indicator)).y).toBeLessThan(0.97);
  expect(await active.boundingBox()).toEqual(before);
  await page.mouse.up();
  // Leave pointer modality before restoring focus on Firefox. Safari can
  // skip anchors in its Tab order, so explicitly focus the intended link.
  await page.keyboard.press('Tab');
  await focusWithKeyboard(nav.getByRole('link', { name: 'Settings' }));
  const focused = nav.locator(':focus-visible');
  expect((await paint(focused, '::after')).drawn).toBe(false);
  expect((await paint(focused)).opacity).toBe(1);
  await expect(focused.locator('.mp-navigation__label')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(active).toHaveText('Overview');
});

test('a card link keeps the whole row clickable and paints only its trailing glyph', async ({ page }) => {
  for (const [path, heading] of [
    ['/', 'h3'],
    ['/#/components/inputs', 'h2'],
  ]) {
    await page.goto(path);
    const link = page.locator('.examples-grid ' + heading + ' a').first();
    const icon = link.locator('.mp-link__icon');
    await link.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await link.hover();
    await expect(icon).toHaveAttribute('aria-hidden', 'true');
    await expect.poll(async () => (await paint(icon)).opacity).toBeGreaterThan(0);
    expect((await paint(link)).drawn).toBe(false);
    const box = await link.boundingBox();
    const glyph = await icon.boundingBox();
    expect((await paint(icon)).width).toBeLessThan(box!.width / 4);
    await focusWithKeyboard(link);
    expect((await paint(icon)).opacity).toBe(1);
    await page.mouse.down();
    await expect.poll(async () => (await paint(icon)).y).toBeLessThan(0.97);
    expect(await icon.boundingBox()).toEqual(glyph);
    expect(await link.boundingBox()).toEqual(box);
    const href = await link.getAttribute('href');
    await page.mouse.up();
    await expect.poll(() => new URL(page.url()).hash).toBe(href);
  }
});

test('tabs and segments compress the face together with their selected material', async ({ page }) => {
  await page.goto('/checks/selection.html');
  for (const selected of [
    page.getByRole('tab', { name: 'Edit' }),
    page.getByRole('radiogroup', { name: 'Controlled' }).getByRole('radio', { name: 'Day' }),
  ]) {
    const body = selected.locator('..').locator('.mp-selection-body');
    const label = selected.locator('.mp-selection-label');
    await selected.hover();
    await focusWithKeyboard(selected);
    await expect.poll(async () => (await paint(selected)).opacity).toBeGreaterThan(0.1);
    expect((await paint(selected)).clip).toMatch(/^path\(/);
    expect((await paint(selected, '::after')).drawn).toBe(false);
    const before = await label.boundingBox();
    const hit = await selected.boundingBox();
    await page.mouse.down();
    await expect.poll(async () => (await paint(body, null)).y).toBeLessThan(0.97);
    await expect.poll(async () => (await paint(selected)).y).toBeLessThan(0.97);
    expect(await selected.boundingBox()).toEqual(hit);
    expect(await label.boundingBox()).toEqual(before);
    await page.mouse.up();
    await expect.poll(async () => (await paint(body, null)).y).toBeCloseTo(1, 3);
  }
});

test('manual tab focus is distinct from the active surface, including reduced motion and forced colors', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/selection.html');
  const tabs = page.getByRole('tablist', { name: 'Editor' });
  const first = tabs.getByRole('tab', { name: 'Edit' });
  const next = tabs.getByRole('tab', { name: 'Preview' });
  const body = tabs.locator('.mp-selection-body');
  await first.hover();
  await page.mouse.down();
  expect((await paint(body, null)).y).toBeCloseTo(1, 3);
  await page.mouse.up();
  const initial = await body.boundingBox();
  await first.press('ArrowRight');
  // The disabled tab may be focusable, but must not become selected.
  if (
    await tabs.getByRole('tab', { name: 'Unavailable' }).evaluate((node) => node === document.activeElement)
  )
    await page.keyboard.press('ArrowRight');
  await expect(next).toBeFocused();
  await expect(first).toHaveAttribute('aria-selected', 'true');
  expect(await body.boundingBox()).toEqual(initial);
  expect((await paint(next, '::after')).drawn).toBe(false);
  expect((await paint(next)).opacity).toBeGreaterThan(0.1);
  await next.press('Enter');
  await expect(next).toHaveAttribute('aria-selected', 'true');
  await page.emulateMedia({ forcedColors: 'active' });
  if (!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches))) return;
  await expect(next).toHaveCSS('outline-style', 'solid');
  expect((await paint(next, '::after')).drawn).toBe(false);
});
