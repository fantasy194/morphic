import { expect, test, type Locator, type Page } from '@playwright/test';

async function open(
  page: Page,
  path = 'Surface',
  options: { dark?: boolean; reduced?: boolean; width?: number; height?: number; palette?: string } = {},
) {
  await page.setViewportSize({ width: options.width ?? 1440, height: options.height ?? 850 });
  await page.emulateMedia({
    colorScheme: options.dark ? 'dark' : 'light',
    reducedMotion: options.reduced ? 'reduce' : 'no-preference',
  });
  await page.addInitScript(
    ({ dark, palette }) => {
      localStorage.setItem('morphic-lang', 'en');
      localStorage.setItem('morphic-theme', dark ? 'dark' : 'light');
      localStorage.setItem('morphic-palette', palette);
    },
    { dark: !!options.dark, palette: options.palette ?? 'slate' },
  );
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.goto(`/#/components/${path}`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.sidebar .links')).toBeVisible();
  await page.clock.pauseAt(new Date('2026-01-01T00:00:05Z'));
}

const contrast = (foreground: string, background: string) => {
  const channels = (color: string) => {
    const divisor = color.startsWith('color(srgb ') ? 1 : 255;
    return color
      .match(/[\d.]+/g)!
      .slice(0, 3)
      .map(Number)
      .map((value) => {
        const normalized = value / divisor;
        return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
      });
  };
  const luminance = (color: string) => {
    const [r, g, b] = channels(color);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const first = luminance(foreground),
    second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
};

async function state(link: Locator) {
  return link.evaluate((element) => {
    const scroll = element.closest<HTMLElement>('.links')!;
    const indicator = element.querySelector<HTMLElement>('.mp-navigation__indicator')!;
    const label = element.querySelector<HTMLElement>('.mp-navigation__label')!;
    const focus = getComputedStyle(element, '::before');
    const fill = getComputedStyle(indicator, '::before');
    const clip = scroll.getBoundingClientRect();
    const rect = indicator.getBoundingClientRect();
    return {
      clipLeft: clip.left + scroll.clientLeft,
      clipRight: clip.left + scroll.clientLeft + scroll.clientWidth,
      clipTop: Math.max(0, clip.top + scroll.clientTop),
      clipBottom: Math.min(innerHeight, clip.top + scroll.clientTop + scroll.clientHeight),
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
      scrollHeight: scroll.scrollHeight,
      clientHeight: scroll.clientHeight,
      scrollWidth: scroll.scrollWidth,
      clientWidth: scroll.clientWidth,
      focus: element.matches(':focus-visible'),
      content: focus.content,
      focusOpacity: Number(focus.opacity),
      focusBackground: focus.backgroundColor,
      labelColor: getComputedStyle(label).color,
      indicatorBackground: fill.backgroundColor,
      focusRadius: focus.borderRadius,
      linkRadius: getComputedStyle(element).borderRadius,
      focusShape: focus.getPropertyValue('corner-shape'),
      linkShape: getComputedStyle(element).getPropertyValue('corner-shape'),
      linkIsolation: getComputedStyle(element).isolation,
      navIsolation: getComputedStyle(element.closest('nav')!).isolation,
      phase: indicator.dataset.mpPhase ?? 'rest',
    };
  });
}

function expectUnclipped(reading: Awaited<ReturnType<typeof state>>) {
  expect(reading.left).toBeGreaterThanOrEqual(reading.clipLeft - 0.25);
  expect(reading.right).toBeLessThanOrEqual(reading.clipRight + 0.25);
  expect(reading.scrollWidth).toBe(reading.clientWidth);
}

async function activateNext(page: Page, source: Locator, target: Locator) {
  await source.focus();
  await focusStep(page, target, 'Tab');
  await page.keyboard.press('Enter');
  await expect(target).toHaveAttribute('aria-current', 'page');
  await expect(target).toBeFocused();
}

async function focusStep(page: Page, target: Locator, key: 'Tab' | 'Shift+Tab') {
  await page.keyboard.press(key);
  // Headless WebKit follows its platform preference and skips native links
  // on Tab. Exercise the same focus-visible and Enter behavior explicitly.
  if (test.info().project.name === 'webkit') await target.focus();
  await expect(target).toBeFocused();
}

for (const palette of ['slate', 'violet'])
  for (const dark of [false, true]) {
    test(`selected focus remains legible while the ${palette} material travels in ${dark ? 'dark' : 'light'} mode`, async ({
      page,
    }) => {
      await open(page, 'Surface', { dark, palette });
      const sidebar = page.locator('.sidebar');
      const source = sidebar.getByRole('link', { name: 'Surface', exact: true });
      const target = sidebar.getByRole('link', { name: 'Link', exact: true });
      await activateNext(page, source, target);
      const sourceColor = await source
        .locator('.mp-navigation__label')
        .evaluate((element) => getComputedStyle(element).color);
      let moving = false;
      for (const delta of [0, 40, 40, 80, 160, 500]) {
        if (delta) await page.clock.runFor(delta);
        const reading = await state(target);
        expectUnclipped(reading);
        expect(reading.focus).toBe(true);
        expect(reading.content).not.toBe('none');
        expect(reading.focusOpacity).toBe(1);
        expect(contrast(reading.labelColor, reading.focusBackground)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(sourceColor, reading.indicatorBackground)).toBeGreaterThanOrEqual(4.5);
        expect(reading.focusBackground).not.toBe(reading.indicatorBackground);
        expect(reading.focusRadius).toBe(reading.linkRadius);
        if (reading.linkShape) expect(reading.focusShape).toBe(reading.linkShape);
        expect(reading.linkIsolation).toBe('auto');
        expect(reading.navIsolation).toBe('isolate');
        moving ||= reading.phase !== 'rest';
      }
      expect(moving).toBe(true);
    });
  }

test('rapid reversals retain the focused destination and do not clip the shared material', async ({
  page,
}) => {
  await open(page);
  const sidebar = page.locator('.sidebar');
  const surface = sidebar.getByRole('link', { name: 'Surface', exact: true });
  const link = sidebar.getByRole('link', { name: 'Link', exact: true });
  const code = sidebar.getByRole('link', { name: 'Code Block', exact: true });
  await activateNext(page, surface, link);
  await page.clock.runFor(64);
  await focusStep(page, code, 'Tab');
  await page.keyboard.press('Enter');
  await expect(code).toHaveAttribute('aria-current', 'page');
  await page.clock.runFor(64);
  expectUnclipped(await state(code));
  await focusStep(page, link, 'Shift+Tab');
  await focusStep(page, surface, 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(surface).toHaveAttribute('aria-current', 'page');
  for (const delta of [0, 80, 120, 1200]) {
    if (delta) await page.clock.runFor(delta);
    const reading = await state(surface);
    expectUnclipped(reading);
    expect(contrast(reading.labelColor, reading.focusBackground)).toBeGreaterThanOrEqual(4.5);
  }
  await expect(page.locator('.sidebar [aria-current="page"]')).toHaveCount(1);
  await expect(surface).toBeFocused();
});

for (const dark of [false, true]) {
  test(`pointer selection stays readable during travel in ${dark ? 'dark' : 'light'} mode`, async ({
    page,
  }) => {
    await open(page, 'Surface', { dark });
    const target = page.locator('.sidebar').getByRole('link', { name: 'Link', exact: true });
    const rect = (await target.boundingBox())!;
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await expect(target).toHaveAttribute('aria-current', 'page');
    await page.clock.runFor(80);
    const reading = await state(target);
    expectUnclipped(reading);
    if (reading.focus) {
      expect(contrast(reading.labelColor, reading.focusBackground)).toBeGreaterThanOrEqual(4.5);
    } else {
      const pageBackground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(contrast(reading.labelColor, pageBackground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(reading.labelColor, reading.indicatorBackground)).toBeGreaterThanOrEqual(4.5);
    }
  });
}

test('a focused search result keeps its secondary label readable', async ({ page }) => {
  await open(page, 'Link');
  const sidebar = page.locator('.sidebar');
  const search = sidebar.getByRole('searchbox', { name: 'Search components' });
  await search.fill('copy');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const note = sidebar.locator('.example-note', { hasText: 'Copy' });
  const result = note.locator('xpath=ancestor::a[1]');
  if (test.info().project.name === 'webkit') await result.focus();
  await expect(result).toBeFocused();
  const reading = await result.evaluate((element) => ({
    focus: element.matches(':focus-visible'),
    background: getComputedStyle(element, '::before').backgroundColor,
    label: getComputedStyle(element.querySelector('.mp-navigation__label')!).color,
    note: getComputedStyle(element.querySelector('.example-note')!).color,
  }));
  expect(reading.focus).toBe(true);
  expect(reading.note).toBe(reading.label);
  expect(contrast(reading.note, reading.background)).toBeGreaterThanOrEqual(4.5);
  expect(
    await sidebar.locator('.links').evaluate((element) => element.getBoundingClientRect().bottom),
  ).toBeLessThanOrEqual(850);
});

test('first and last entries remain visible in the scrollable sidebar at a short viewport', async ({
  page,
}) => {
  await open(page, 'Icon', { width: 900, height: 520 });
  const sidebar = page.locator('.sidebar');
  const button = sidebar.getByRole('link', { name: 'Button', exact: true });
  const provider = sidebar.getByRole('link', { name: 'Morphic Provider', exact: true });
  const icon = sidebar.getByRole('link', { name: 'Icon', exact: true });
  await icon.focus();
  await focusStep(page, provider, 'Shift+Tab');
  await focusStep(page, button, 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-current', 'page');
  await page.clock.runFor(100);
  let reading = await state(button);
  expectUnclipped(reading);
  expect(reading.scrollHeight).toBeGreaterThan(reading.clientHeight);
  expect(reading.top).toBeGreaterThanOrEqual(reading.clipTop - 0.5);
  expect(reading.bottom).toBeLessThanOrEqual(reading.clipBottom + 0.5);

  await page.goto('/#/components/MorphicTimeline', { waitUntil: 'domcontentloaded' });
  const previous = sidebar.getByRole('link', { name: 'Morphic Timeline', exact: true });
  const last = sidebar.getByRole('link', { name: 'Morphic Chart', exact: true });
  await expect(previous).toBeVisible();
  await expect(previous).toHaveAttribute('aria-current', 'page');
  await previous.focus();
  await focusStep(page, last, 'Tab');
  const previousTop = (await previous.locator('.mp-navigation__indicator').boundingBox())!.y;
  await page.keyboard.press('Enter');
  await expect(last).toHaveAttribute('aria-current', 'page');
  expect(Math.abs((await state(last)).top - previousTop)).toBeLessThan(1);
  await page.clock.runFor(100);
  reading = await state(last);
  expectUnclipped(reading);
  expect(reading.top).toBeGreaterThanOrEqual(reading.clipTop - 0.5);
  expect(reading.bottom).toBeLessThanOrEqual(reading.clipBottom + 0.5);
  expect(await sidebar.locator('.links').evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
});

test('page scrolling does not reset a deliberately scrolled component index', async ({ page }) => {
  await open(page, 'Link', { width: 900, height: 520 });
  const sidebar = page.locator('.sidebar');
  const port = sidebar.locator('.links');
  await port.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await page.evaluate(() => window.scrollTo(0, 180));
  await page.clock.runFor(100);
  const browsing = await port.evaluate((element) => ({
    top: element.scrollTop,
    max: element.scrollHeight - element.clientHeight,
  }));
  expect(browsing.top).toBeGreaterThan(browsing.max * 0.9);
  await page.evaluate(() => {
    location.hash = '#/components/Button';
  });
  const target = sidebar.getByRole('link', { name: 'Button', exact: true });
  await expect(target).toHaveAttribute('aria-current', 'page');
  await page.clock.runFor(80);
  const visible = await target.evaluate((element) => {
    const port = element.closest('.links')!.getBoundingClientRect();
    const link = element.getBoundingClientRect();
    return link.top >= Math.max(0, port.top) && link.bottom <= Math.min(innerHeight, port.bottom);
  });
  expect(visible).toBe(true);
});

test('sidebar remains usable immediately above the mobile breakpoint', async ({ page }) => {
  await open(page, 'Surface', { width: 781, height: 480 });
  const sidebar = page.locator('.sidebar');
  await expect(sidebar).toBeVisible();
  const target = sidebar.getByRole('link', { name: 'Link', exact: true });
  await activateNext(page, sidebar.getByRole('link', { name: 'Surface', exact: true }), target);
  await page.clock.runFor(80);
  const reading = await state(target);
  expectUnclipped(reading);
  expect(reading.top).toBeGreaterThanOrEqual(reading.clipTop - 0.5);
  expect(reading.bottom).toBeLessThanOrEqual(reading.clipBottom + 0.5);
  expect(
    await sidebar.locator('.links').evaluate((element) => element.getBoundingClientRect().bottom),
  ).toBeLessThanOrEqual(472);
});

test('reduced motion selects immediately, and the mobile chooser remains usable', async ({ page }) => {
  await open(page, 'Surface', { reduced: true });
  const sidebar = page.locator('.sidebar');
  const target = sidebar.getByRole('link', { name: 'Link', exact: true });
  await activateNext(page, sidebar.getByRole('link', { name: 'Surface', exact: true }), target);
  const reading = await state(target);
  expectUnclipped(reading);
  expect(reading.phase).toBe('rest');
  expect(contrast(reading.labelColor, reading.focusBackground)).toBeGreaterThanOrEqual(4.5);
  await page.setViewportSize({ width: 320, height: 700 });
  await expect(sidebar).toBeHidden();
  const chooser = page.getByRole('combobox', { name: 'Choose a component' });
  await expect(chooser).toBeVisible();
  await chooser.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.clock.runFor(200);
  await page.keyboard.press('End');
  await expect(page.getByRole('option', { name: 'Morphic Chart', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/components\/MorphicChart$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 900, height: 520 });
  await page.clock.runFor(160);
  await expect(sidebar).toBeVisible();
  const chart = sidebar.getByRole('link', { name: 'Morphic Chart', exact: true });
  await expect(chart).toHaveAttribute('aria-current', 'page');
  const visible = await chart.evaluate((element) => {
    const port = element.closest('.links')!.getBoundingClientRect();
    const link = element.getBoundingClientRect();
    return link.top >= Math.max(0, port.top) && link.bottom <= Math.min(innerHeight, port.bottom);
  });
  expect(visible).toBe(true);
});

test('forced colors retains a keyboard focus contour', async ({ page }) => {
  await open(page, 'Surface', { reduced: true });
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  const sidebar = page.locator('.sidebar');
  const target = sidebar.getByRole('link', { name: 'Link', exact: true });
  await activateNext(page, sidebar.getByRole('link', { name: 'Surface', exact: true }), target);
  const outline = await target.evaluate((element) => ({
    style: getComputedStyle(element).outlineStyle,
    width: parseFloat(getComputedStyle(element).outlineWidth),
  }));
  expect(outline.style).toBe('solid');
  expect(outline.width).toBeGreaterThanOrEqual(2);
});
