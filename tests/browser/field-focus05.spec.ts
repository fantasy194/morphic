import { expect, test, type Page, type Locator } from '@playwright/test';

async function compareNeck(page: Page, surface: Locator, focus: () => Promise<void>) {
  await page.mouse.move(1, 1);
  const box = await surface.boundingBox();
  if (!box) throw new Error('Surface has no bounds');
  const clip = { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 };
  const baseline = await page.screenshot({ clip });
  await focus();
  const focused = await page.screenshot({ clip });
  return page.evaluate(
    async ({ first, second, width, height }) => {
      const pixels = async (source: string) => {
        const picture = new Image();
        picture.src = 'data:image/png;base64,' + source;
        await picture.decode();
        const canvas = document.createElement('canvas');
        canvas.width = picture.width;
        canvas.height = picture.height;
        const context = canvas.getContext('2d')!;
        context.drawImage(picture, 0, 0);
        return { bytes: context.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width };
      };
      const [a, b] = await Promise.all([pixels(first), pixels(second)]);
      const delta = (x: number, y: number) => {
        const i = (y * a.width + x) * 4;
        return [0, 1, 2].map((channel) => b.bytes[i + channel] - a.bytes[i + channel]);
      };
      let whole = 0;
      for (let i = 0; i < a.bytes.length; i += 4) {
        if ([0, 1, 2].some((channel) => Math.abs(a.bytes[i + channel] - b.bytes[i + channel]) > 2)) whole++;
      }
      const center = Math.round(width - (50 * height) / 48 + 8);
      const centerY = Math.round(height / 2 + 8);
      const scale = height / 48;
      const changes = [
        delta(Math.round(center - 18 * scale), centerY),
        delta(center, centerY),
        delta(Math.round(width + 8 - 6 * scale), centerY),
      ];
      return { whole, changes };
    },
    {
      first: baseline.toString('base64'),
      second: focused.toString('base64'),
      width: box.width,
      height: box.height,
    },
  );
}

async function tokenColor(locator: Locator, token: string) {
  return locator.evaluate((element, name) => {
    const probe = document.createElement('span');
    probe.style.color = `var(${name})`;
    element.parentElement!.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  }, token);
}

test('field focus uses a uniform wash across the fused neck in both themes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/fields05.html');
  const input = page.getByRole('textbox', { name: 'Task name' });
  const surface = input.locator('..').locator('.mp-liquid-field__material');
  const contour = surface.locator('.mp-focus-contour');
  const clear = page.getByRole('button', { name: 'Clear task' });
  for (const theme of ['light', 'dark']) {
    await page.evaluate((next) => (document.documentElement.dataset.mpTheme = next), theme);
    await page.getByRole('button', { name: 'Focus title' }).focus();
    await input.evaluate((element: HTMLInputElement) => (element.style.caretColor = 'transparent'));
    const diff = await compareNeck(page, surface, async () => input.focus());
    expect(diff.whole).toBeGreaterThan(30);
    for (const change of diff.changes.slice(1)) {
      expect(
        Math.max(...change.map((value, index) => Math.abs(value - diff.changes[0][index]))),
      ).toBeLessThanOrEqual(2);
    }
    await expect(input).toHaveCSS('outline-style', 'none');
    await expect(contour).toHaveCSS('display', 'inline');
    await expect(contour.locator('mask')).toHaveCount(2);
    await expect(contour.locator('.mp-focus-contour__ring')).toHaveCSS('display', 'none');
    await expect(contour.locator('.mp-focus-contour__wash')).toHaveCSS('opacity', '0.1');
    await expect(contour.locator('.mp-focus-contour__wash')).toHaveCSS('animation-duration', '0s');
    await expect(contour.locator('.mp-focus-contour__mark')).toHaveCount(0);
    await expect(input).toHaveCSS('filter', 'none');
    await input.evaluate((element: HTMLInputElement) => element.style.removeProperty('caret-color'));
    const focusColor = await tokenColor(input, '--mp-focus');
    await expect(input).toHaveCSS('caret-color', focusColor);
    await expect(input.locator('../..').locator('.mp-liquid-field__label')).toHaveCSS('color', focusColor);
    await page.keyboard.press('Tab');
    await expect(clear).toBeFocused();
    await expect(clear).toHaveCSS('outline-style', 'none');
    await expect(clear).toHaveCSS('background-color', focusColor);
    await expect(clear).toHaveCSS('color', await tokenColor(clear, '--mp-accent-ink'));
    expect(await clear.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('none');
    await expect(contour).toHaveCSS('display', 'none');
  }
});

test('clear, search and validation keep the focus material through state changes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/fields05.html');
  const input = page.getByRole('textbox', { name: 'Task name' });
  const contour = input.locator('..').locator('.mp-focus-contour');
  await input.focus();
  await page.getByRole('button', { name: 'Clear task' }).click();
  await expect(input).toBeFocused();
  await expect(contour).toHaveCSS('display', 'inline');
  await expect
    .poll(async () =>
      Number(
        await input.locator('..').locator('.mp-liquid-field__material').getAttribute('data-mp-progress'),
      ),
    )
    .toBeLessThan(0.01);
  await input.fill('A');
  await expect
    .poll(async () =>
      Number(
        await input.locator('..').locator('.mp-liquid-field__material').getAttribute('data-mp-progress'),
      ),
    )
    .toBeGreaterThan(0.99);
  await expect(contour).toHaveCSS('display', 'inline');
  for (const theme of ['light', 'dark']) {
    await page.evaluate((next) => (document.documentElement.dataset.mpTheme = next), theme);
    const search = page.getByRole('searchbox', { name: 'Search tasks' });
    await search.focus();
    await expect(search.locator('..').locator('.mp-focus-contour')).toHaveCSS('display', 'inline');
    const searchIcon = search.locator('..').locator('.mp-fluid-search__icon');
    await expect(searchIcon).toHaveCSS('color', await tokenColor(search, '--mp-focus'));
    await page.keyboard.press('Tab');
    const filters = page.getByRole('button', { name: 'Task filters, 0 active' });
    await expect(filters).toBeFocused();
    await expect(filters).toHaveCSS('background-color', await tokenColor(filters, '--mp-focus'));
    expect(await filters.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('none');
    const email = page.getByRole('textbox', { name: 'Email' });
    await email.fill('wrong');
    await email.focus();
    await expect(email.locator('..').locator('.mp-focus-contour')).toHaveCSS('display', 'inline');
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    const danger = await tokenColor(email, '--mp-danger');
    await expect(email).toHaveCSS('caret-color', danger);
    await expect(email.locator('../..').locator('.mp-liquid-field__label')).toHaveCSS('color', danger);
    await expect(email.locator('..').locator('.mp-focus-contour__wash')).toHaveCSS('fill', danger);
    await email.fill('alex@example.com');
    await expect(email.locator('..').locator('.mp-focus-contour')).toHaveCSS('display', 'inline');
    await expect(email).not.toHaveAttribute('aria-invalid', 'true');
  }
});

test('Select focus follows the combined material in both themes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const theme of ['light', 'dark']) {
    await page.goto('/checks/select.html?theme=' + theme);
    const select = page.getByRole('combobox', { name: 'Audio output' });
    const surface = select.locator('.mp-select-field-surface');
    const contour = surface.locator('.mp-focus-contour');
    await expect(select).toBeVisible();
    await select
      .locator('.mp-select-name, .mp-select-chevron, .mp-select-glyph')
      .evaluateAll((nodes) => nodes.forEach((node) => ((node as HTMLElement).style.visibility = 'hidden')));
    const diff = await compareNeck(page, surface, async () => select.focus());
    expect(diff.whole).toBeGreaterThan(30);
    for (const change of diff.changes.slice(1)) {
      expect(
        Math.max(...change.map((value, index) => Math.abs(value - diff.changes[0][index]))),
      ).toBeLessThanOrEqual(2);
    }
    await expect(contour).toHaveCSS('display', 'inline');
    await expect(contour.locator('.mp-focus-contour__mark')).toHaveCount(0);
    await expect(contour.locator('.mp-focus-contour__ring')).toHaveCSS('display', 'none');
    await expect(select).toHaveCSS('outline-style', 'none');
    await expect(surface.locator('[filter] text, [filter] svg')).toHaveCount(0);
    await select.press('Enter');
    await expect(page.getByRole('option', { name: 'Headphones' })).toBeVisible();
    await page.keyboard.press('ArrowDown');
    const highlighted = page.locator('.mp-select-item[data-highlighted]');
    await expect(highlighted).toHaveCSS('outline-style', 'none');
    expect(await highlighted.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('none');
    const highlight = highlighted.locator('.mp-select-highlight');
    await expect(highlight).toBeVisible();
    expect(await highlight.evaluate((el) => getComputedStyle(el, '::before').backgroundColor)).not.toBe(
      'rgba(0, 0, 0, 0)',
    );
    await expect(highlighted.locator('.mp-select-name')).toHaveCSS(
      'color',
      await tokenColor(highlighted, '--mp-focus'),
    );
    await page.keyboard.press('Escape');
    await expect(select).toBeFocused();
    await expect(contour).toHaveCSS('display', 'inline');
  }
});

test('compact Select focus follows its smaller geometry', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/columns05.html');
  const select = page.getByRole('combobox', { name: 'Group by column' }).first();
  const surface = select.locator('.mp-select-field-surface');
  await expect(select).toHaveCSS('height', '36px');
  const diff = await compareNeck(page, surface, async () => select.focus());
  expect(diff.whole).toBeGreaterThan(20);
  await expect(surface.locator('.mp-focus-contour')).toHaveCSS('display', 'inline');
  await expect(surface.locator('.mp-focus-contour__mark')).toHaveCount(0);
});

test('focus wash is configurable and forced colors use one Highlight outline', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/checks/fields05.html');
  const input = page.getByRole('textbox', { name: 'Task name' });
  const root = input.locator('../..');
  const contour = root.locator('.mp-focus-contour');
  await input.focus();
  const whiteStroke = contour.locator('mask').first().locator('g').first();
  await expect(whiteStroke).toHaveCSS('stroke-width', '4px');
  await root.evaluate((element: HTMLElement) => element.style.setProperty('--mp-focus-width', '4px'));
  await expect(whiteStroke).toHaveCSS('stroke-width', '8px');
  const wash = contour.locator('.mp-focus-contour__wash');
  await expect(wash).toHaveCSS('animation-name', 'mp-field-focus');
  await expect(wash).toHaveCSS('animation-duration', '0.26s');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(wash).toHaveCSS('animation-duration', '0s');
  await expect(wash).toHaveCSS('opacity', '0.1');
  await root.evaluate((element: HTMLElement) => {
    element.style.setProperty('--mp-focus-wash', '20%');
  });
  await expect(wash).toHaveCSS('opacity', '0.2');
  await expect(contour.locator('.mp-focus-contour__mark')).toHaveCount(0);
  await page.emulateMedia({ forcedColors: 'active' });
  const highlight = await page.evaluate(() => {
    const element = document.createElement('span');
    element.style.color = 'Highlight';
    document.body.append(element);
    const color = getComputedStyle(element).color;
    element.remove();
    return color;
  });
  await expect(contour.locator('.mp-focus-contour__ring')).toHaveCSS('fill', highlight);
  await expect(contour.locator('.mp-focus-contour__ring')).toHaveCSS('display', 'inline');
  await expect(wash).toHaveCSS('display', 'none');
  const clear = page.getByRole('button', { name: 'Clear task' });
  await expect(clear).toHaveCSS('border-top-width', '0px');
  await page.keyboard.press('Tab');
  await expect(clear).toBeFocused();
  await expect(clear).toHaveCSS('background-color', highlight);
  await page.goto('/checks/select.html');
  const select = page.getByRole('combobox', { name: 'Audio output' });
  await select.focus();
  const selectRing = select.locator('.mp-focus-contour__ring');
  await expect(selectRing).toHaveCSS('fill', highlight);
  await expect(select).toHaveCSS('border-top-width', '0px');
});

test('composer focuses the material and keeps a thin usable scrollbar', async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/composer.html');
  const input = page.getByRole('textbox', { name: 'Message', exact: true });
  const control = input.locator('..');
  const contour = control.locator('.mp-focus-contour');
  const attach = page.getByRole('button', { name: 'Add prompt' });
  const send = control.getByRole('button', { name: 'Send message', exact: true });
  for (const theme of ['light', 'dark']) {
    await page.evaluate((next) => (document.documentElement.dataset.mpTheme = next), theme);
    await input.fill(Array.from({ length: 15 }, (_, index) => `Draft line ${index + 1}`).join('\n'));
    await expect(input).toHaveCSS('overflow-y', 'auto');
    expect(
      await input.evaluate((element: HTMLTextAreaElement) => element.scrollHeight > element.clientHeight),
    ).toBe(true);
    await input.evaluate((element: HTMLTextAreaElement) => (element.scrollTop = element.scrollHeight));
    expect(await input.evaluate((element: HTMLTextAreaElement) => element.scrollTop)).toBeGreaterThan(0);
    await expect(input).toHaveCSS('outline-style', 'none');
    await expect(contour).toHaveCSS('display', 'inline');
    await expect(contour.locator('.mp-focus-contour__wash')).toHaveCSS('opacity', '0.1');
    await expect(contour.locator('.mp-focus-contour__mark')).toHaveCount(0);
    await expect(input).toHaveCSS('caret-color', await tokenColor(input, '--mp-focus'));
    const scrollbar = await input.evaluate((element) => {
      // Read unconditional declarations in both regular and layered builds.
      const layers = (rules: CSSRuleList): CSSRule[] =>
        Array.from(rules).flatMap((rule) =>
          rule instanceof CSSLayerBlockRule ? layers(rule.cssRules) : [rule],
        );
      return {
        width: getComputedStyle(element, '::-webkit-scrollbar').width,
        track: getComputedStyle(element, '::-webkit-scrollbar-track').backgroundColor,
        thumbClip: getComputedStyle(element, '::-webkit-scrollbar-thumb').backgroundClip,
        thumbBorder: getComputedStyle(element, '::-webkit-scrollbar-thumb').borderLeftWidth,
        nativeWidth: getComputedStyle(element).scrollbarWidth,
        declaredWidth: [...document.styleSheets]
          .flatMap((sheet) => layers(sheet.cssRules))
          .filter(
            (rule): rule is CSSStyleRule =>
              rule instanceof CSSStyleRule && rule.selectorText === '.mp-composer__input',
          )
          .map((rule) => rule.style.scrollbarWidth)
          .find(Boolean),
      };
    });
    if (browserName === 'firefox') {
      // Playwright Firefox hides all native scrollbars in headless mode, even
      // on unstyled textareas; verify our declaration and real scrolling.
      expect(scrollbar.declaredWidth).toBe('thin');
    } else {
      expect(scrollbar.width).toBe('10px');
      expect(scrollbar.track).toBe('rgba(0, 0, 0, 0)');
      expect(scrollbar.thumbClip).toBe('padding-box');
      expect(scrollbar.thumbBorder).toBe('3px');
    }
    await expect(send).toHaveAttribute('data-accented', '');
    await send.focus();
    await expect(send).toHaveCSS('background-color', await tokenColor(send, '--mp-text'));
    await expect(send).toHaveCSS('color', await tokenColor(send, '--mp-bg'));
    expect(await send.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('none');
    await attach.focus();
    await expect(attach).toHaveCSS('background-color', await tokenColor(attach, '--mp-focus'));
    expect(await attach.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('none');
    await expect(contour).toHaveCSS('display', 'none');
  }
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  const highlight = await page.evaluate(() => {
    const element = document.createElement('span');
    element.style.color = 'Highlight';
    document.body.append(element);
    const color = getComputedStyle(element).color;
    element.remove();
    return color;
  });
  const highlightText = await page.evaluate(() => {
    const element = document.createElement('span');
    element.style.color = 'HighlightText';
    document.body.append(element);
    const color = getComputedStyle(element).color;
    element.remove();
    return color;
  });
  await input.focus();
  await expect(contour.locator('.mp-focus-contour__ring')).toHaveCSS('display', 'inline');
  await expect(contour.locator('.mp-focus-contour__ring')).toHaveCSS('fill', highlight);
  await expect(contour.locator('.mp-focus-contour__wash')).toHaveCSS('display', 'none');
  await attach.focus();
  await expect(attach).toHaveCSS('background-color', highlight);
  await send.focus();
  await expect(send).toHaveCSS('background-color', highlight);
  await expect(send).toHaveCSS('color', highlightText);
});
