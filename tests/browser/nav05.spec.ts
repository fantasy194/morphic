import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const now = new Date('2026-01-01T00:00:00Z');

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: now });
  const response = await page.goto('/checks/nav05.html');
  expect(response?.ok()).toBe(true);
  await page.clock.pauseAt(new Date(+now + 60_000));
});

test('the horizontal indicator travels while links and text remain fixed', async ({ page }) => {
  const section = page.getByTestId('horizontal');
  const nav = section.getByRole('navigation', { name: 'Project' });
  const source = nav.getByRole('link', { name: 'Overview' });
  const next = nav.getByRole('link', { name: 'Activity and updates' });
  const first = await source.locator('.mp-navigation__indicator').boundingBox();
  const targetBox = await next.boundingBox();
  const textBox = await next.locator('.mp-navigation__label').boundingBox();
  expect(await nav.locator('a[aria-current="page"]').count()).toBe(1);
  await next.click();
  await expect(next).toHaveAttribute('aria-current', 'page');
  await expect(section.getByTestId('current')).toHaveText('activity');
  const indicator = next.locator('.mp-navigation__indicator');
  await expect(indicator).toHaveAttribute('data-mp-phase', /expand|travel|contract/);
  const initial = await indicator.boundingBox();
  expect(initial && first && Math.abs(initial.x - first.x)).toBeLessThan(1);
  await page.clock.runFor(160);
  expect(await next.boundingBox()).toEqual(targetBox);
  expect(await next.locator('.mp-navigation__label').boundingBox()).toEqual(textBox);
  const expansion = await indicator.boundingBox();
  expect(expansion && initial && expansion.width).toBeGreaterThan(initial!.width);
  await page.clock.runFor(360);
  const inFlight = await indicator.boundingBox();
  expect(inFlight && initial && inFlight.x + inFlight.width / 2).toBeGreaterThan(
    initial!.x + initial!.width / 2,
  );

  const last = nav.getByRole('link', { name: 'Settings' });
  await last.click();
  const newIndicator = last.locator('.mp-navigation__indicator');
  const redirected = await newIndicator.boundingBox();
  expect(redirected && inFlight && Math.abs(redirected.x - inFlight.x)).toBeLessThan(1);
  await page.clock.runFor(4_000);
  await expect(newIndicator).not.toHaveAttribute('data-mp-phase');
  const rest = await newIndicator.boundingBox();
  const finalLink = await last.boundingBox();
  expect(rest && finalLink && Math.abs(rest.x - finalLink.x)).toBeLessThan(0.2);
  expect(rest && finalLink && Math.abs(rest.width - finalLink.width)).toBeLessThan(0.2);
  await expect(last).toHaveAttribute('aria-current', 'page');
  await expect(source).not.toHaveAttribute('aria-current');
});

test('the vertical material moves as a single highlight and a refused value stays put', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'Sections' });
  const first = nav.getByRole('link', { name: 'Overview' });
  const next = nav.getByRole('link', { name: 'Settings' });
  const firstBox = await first.locator('.mp-navigation__indicator').boundingBox();
  await next.click();
  await expect(next).toHaveAttribute('aria-current', 'page');
  const surface = next.locator('.mp-navigation__indicator');
  const initial = await surface.boundingBox();
  expect(initial && firstBox && Math.abs(initial.y - firstBox.y)).toBeLessThan(1);
  await page.clock.runFor(4_000);
  const final = await surface.boundingBox();
  const target = await next.boundingBox();
  expect(final && target && Math.abs(final.y - target.y)).toBeLessThan(0.3);
  expect(final && target && Math.abs(final.height - target.height)).toBeLessThan(0.3);
  await expect(nav).toHaveCSS('--mp-corner-scale', '0.5');

  const refused = page.getByRole('navigation', { name: 'Refused project' });
  await refused.getByRole('link', { name: 'Settings' }).click();
  await expect(refused.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
  await expect(refused.getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current');
  await expect(refused.locator('.mp-navigation__indicator')).toHaveCount(1);
});

test('native link props, ref, event handlers and browser hash navigation work together', async ({ page }) => {
  const section = page.getByTestId('links');
  const link = section.getByTestId('native-link');
  await expect(link).toHaveAttribute('href', '#native-target');
  await expect(link).toHaveAttribute('target', '_self');
  await expect(link).toHaveClass(/custom-link/);
  await section.getByRole('button', { name: 'Focus native link' }).click();
  await expect(link).toBeFocused();
  await link.press('Enter');
  await expect(page).toHaveURL(/#native-target$/);
  await expect(section.getByTestId('link-clicks')).toHaveText('1');
  await expect(section.getByTestId('link-events')).toHaveText('["keydown","capture"]');
  const plain = section.getByTestId('plain-link');
  await expect(plain).toHaveCSS('text-decoration-line', 'none');
  await expect(link).toHaveCSS('text-decoration-line', 'underline');
});

test('RTL, reduced motion and wrapped links retain native navigation semantics', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const rtl = page.getByRole('navigation', { name: 'RTL project' });
  const first = await rtl.getByRole('link', { name: 'Overview' }).boundingBox();
  const middle = await rtl.getByRole('link', { name: 'Activity and updates' }).boundingBox();
  expect(first && middle && first.x).toBeGreaterThan(middle!.x);
  await rtl.getByRole('link', { name: 'Settings' }).click();
  await expect(rtl.getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page');
  await page.clock.runFor(2_000);
  await expect(rtl.locator('.mp-navigation__indicator')).toHaveCount(1);
  const reduced = page.getByRole('navigation', { name: 'Reduced project' });
  await reduced.getByRole('link', { name: 'Settings' }).click();
  const selected = reduced.getByRole('link', { name: 'Settings' });
  await expect(selected).toHaveAttribute('aria-current', 'page');
  await expect(selected.locator('.mp-navigation__indicator')).not.toHaveAttribute('data-mp-phase');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('link feedback moves only material, respects feedback intensity, and shows focus', async ({ page }) => {
  await page.clock.resume();
  const link = page.getByTestId('native-link');
  const scale = () =>
    link.evaluate((element) => {
      const transform = getComputedStyle(element, '::before').transform;
      return transform === 'none' ? 1 : new DOMMatrixReadOnly(transform).a;
    });
  await link.hover();
  const box = await link.boundingBox();
  await expect
    .poll(() => link.evaluate((element) => Number(getComputedStyle(element, '::before').opacity)))
    .toBeGreaterThan(0);
  await page.mouse.down();
  await expect.poll(scale).toBeLessThan(0.995);
  expect(await link.boundingBox()).toEqual(box);
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await page.getByTestId('links').evaluate((element) => element.style.setProperty('--mp-feedback', '0'));
  await link.hover();
  await page.mouse.down();
  await expect.poll(scale).toBeCloseTo(1, 2);
  await page.mouse.move(1, 1);
  await page.mouse.up();
  // WebKit may leave a pointer-clicked anchor unfocused and skip implicit
  // links in the platform's default Tab order. Explicit tabindex is a native
  // opt-in, while the standard anchor retains its platform behavior.
  const keyboardLink = page.getByTestId('keyboard-link');
  await keyboardLink.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(keyboardLink).toBeFocused();
  expect(await keyboardLink.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
  expect(await keyboardLink.evaluate((element) => getComputedStyle(element).textDecorationLine)).toBe(
    'underline',
  );
  await expect(keyboardLink).toHaveCSS('text-decoration-thickness', '2px');
});

test('light and dark navigation have no accessibility violations at small widths', async ({ page }) => {
  test.setTimeout(60_000);
  await page.clock.resume();
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => (document.documentElement.dataset.mpTheme = value), theme);
    await page.setViewportSize({ width: 320, height: 800 });
    const result = await new AxeBuilder({ page }).include('main').analyze();
    expect(result.violations).toEqual([]);
  }
});
