import { expect, test, type Locator } from '@playwright/test';

async function mark(target: Locator) {
  return target.evaluate((el) => {
    const style = getComputedStyle(el, '::after');
    return {
      color: style.backgroundColor,
      width: parseFloat(style.width),
      height: parseFloat(style.height),
      events: style.pointerEvents,
      time: style.animationDuration,
    };
  });
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('the playground puts keyboard focus on the moving grip dots and releases after a drag', async ({
  page,
}) => {
  await page.goto('/');
  const field = page.getByTestId('lab');
  const handles = field.locator('.mp-fusion-field__contact');
  // The held grip stays mounted when the other one merges into it. Either
  // side can be held, so measure both edges instead of assuming DOM order.
  const gripPositions = () =>
    handles.evaluateAll((dots) => dots.map((dot) => dot.getBoundingClientRect().x).sort((a, b) => a - b));
  await expect(handles).toHaveCount(2);
  await page.evaluate(() => document.fonts.ready);
  for (const mode of ['Geometry', 'Filter']) {
    await page.getByRole('radio', { name: mode, exact: true }).first().click();
    await field.scrollIntoViewIfNeeded();
    const bounds = await field.boundingBox();
    if (!bounds) throw new Error('Missing playground');
    const startX = bounds.x + bounds.width * 0.63;
    await page.mouse.move(startX, bounds.y + bounds.height / 2);
    await page.mouse.down();
    await expect(field).toHaveAttribute('data-dragging', '');
    await expect(field).toHaveCSS('outline-style', 'none');
    await page.mouse.move(startX + 30, bounds.y + bounds.height / 2, { steps: 3 });
    await page.mouse.up();
    await expect(field).toBeFocused();
    await expect(field).toHaveCSS('outline-style', 'none');
    await expect
      .poll(() => handles.first().evaluate((n) => Number(getComputedStyle(n).opacity)))
      .toBeLessThan(0.3);
    await page.locator('.stage-actions .replay').focus();
    await page.keyboard.press('Tab');
    await expect(field).toBeFocused();
    await expect(handles.first()).toHaveCSS('opacity', '1');
    await expect(handles.last()).toHaveCSS('opacity', '1');
    await expect(handles.first()).toHaveCSS('stroke', 'none');
    expect(
      await handles
        .first()
        .evaluate((n) => getComputedStyle(n).fill !== getComputedStyle(n.nextElementSibling!).stroke),
    ).toBe(true);
    await expect(handles).toHaveCount(2);
    const [left, right] = await gripPositions();
    await page.keyboard.press('End');
    await expect(field).toHaveAttribute('aria-valuenow', '215');
    await expect
      .poll(async () => {
        const [nextLeft, nextRight] = await gripPositions();
        return Math.min(left - nextLeft, nextRight - right);
      })
      .toBeGreaterThan(10);
    await expect(field).toHaveCSS('outline-style', 'none');
    await page.keyboard.press('Home');
    await expect(field).toHaveAttribute('aria-valuenow', '0');
    await expect(handles).toHaveCount(1);
    await expect(handles.first()).toHaveCSS('opacity', '1');
    await field.click();
    await expect
      .poll(() => handles.last().evaluate((n) => Number(getComputedStyle(n).opacity)))
      .toBeLessThan(0.3);
  }
});

test('focus follows an editing surface, leaving its content, values and click target in place', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const input = page.locator('.shape-control .mp-input');
  const shell = page.locator('.shape-control .mp-field__surface');
  await expect(input).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.locator('.shape-control').evaluate((n) => {
    const el = n as HTMLElement;
    el.style.setProperty('--mp-focus', '#7a329f');
    el.style.setProperty('--mp-focus-wash', '12%');
    el.style.setProperty('--mp-feedback', '0');
  });
  const before = await input.boundingBox();
  const tint = shell.locator('.mp-focus-contour__wash');
  await expect(tint).toBeHidden();
  await input.click();
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS('outline-style', 'none');
  await expect(input).toHaveCSS('filter', 'none');
  await expect(input).toHaveCSS('transform', 'none');
  expect(await input.boundingBox()).toEqual(before);
  await expect(tint).toBeVisible();
  await expect(tint).toHaveCSS('fill', 'rgb(122, 50, 159)');
  await expect(input).toHaveCSS('caret-color', 'rgb(122, 50, 159)');
  expect(await shell.evaluate((node) => getComputedStyle(node, '::after').content)).toBe('none');
  const wash = (value: string) =>
    shell.evaluate((node, value) => {
      (node as HTMLElement).style.setProperty('--mp-focus-wash', value);
      return getComputedStyle(node.querySelector('.mp-focus-contour__wash')!).opacity;
    }, value);
  expect(await wash('0%')).not.toBe(await wash('12%'));
  await input.press('ArrowUp');
  expect(Number(await input.inputValue())).toBeCloseTo(3.1, 1);
  await input.press('Tab');
  await expect(input).not.toBeFocused();
  await expect(tint).toBeHidden();
  expect(await shell.evaluate((n) => getComputedStyle(n, '::after').content)).toBe('none');
  // Plain controls embedded next to the library keep the host page's own rules.
  expect(
    await page.evaluate(() => {
      const style = document.createElement('style');
      style.textContent = 'button.host:focus{outline:5px dotted green}';
      document.head.appendChild(style);
      const host = document.createElement('button');
      host.className = 'host';
      document.querySelector('.mp-surface')!.appendChild(host);
      host.focus();
      return [
        getComputedStyle(host).outlineStyle,
        getComputedStyle(host).outlineWidth,
        getComputedStyle(host, '::after').content,
      ];
    }),
  ).toEqual(['dotted', '5px', 'none']);
});

test('a native selection keeps its range and uses contrasting ink in both themes', async ({ page }) => {
  for (const [colorScheme, background, foreground] of [
    ['light', 'rgb(103, 64, 219)', 'rgb(255, 255, 255)'],
    ['dark', 'rgb(187, 163, 255)', 'rgb(34, 23, 56)'],
  ] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/#/components/LiquidInput');
    const input = page.locator('.preview .mp-liquid-field__input').first();
    await input.fill('One two three 流体式界面');
    await input.evaluate((el: HTMLInputElement) => el.setSelectionRange(0, 0));
    for (let i = 0; i < 7; i++) await input.press('Shift+ArrowRight');
    await expect
      .poll(() =>
        input.evaluate((el: HTMLInputElement) => {
          const ink = getComputedStyle(el, '::selection');
          return [el.selectionStart, el.selectionEnd, ink.backgroundColor, ink.color];
        }),
      )
      .toEqual([0, 7, background, foreground]);
    await input.press('Delete');
    await expect(input).toHaveValue(' three 流体式界面');
  }
});

test('the composer focus wash follows the body, never the detached send action', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/#/components/ChatComposer');
  const field = page.locator('.preview textarea');
  const material = page.locator('.preview .mp-composer__surface');
  const spot = material.locator('.mp-focus-contour__wash');
  const mask = material.locator('mask[id^=mp-focus-wash] path');
  const body = material.locator('path.mp-composer__shape');
  await field.click();
  await expect(spot).toBeVisible();
  await expect(spot).toHaveCSS('opacity', '0.1');
  await expect(mask).toHaveAttribute('d', (await body.getAttribute('d'))!);
  const resting = await body.boundingBox();
  await field.fill('A clear line\nSecond\nThird\nFourth');
  await expect(material).toHaveAttribute('data-mp-geometry', 'separate');
  await expect(field).toBeFocused();
  await expect(field).toHaveCSS('outline-style', 'none');
  await expect(field).toHaveCSS('filter', 'none');
  await expect(field).toHaveCSS('transform', 'none');
  await expect.poll(async () => (await body.boundingBox())!.height).toBeGreaterThan(resting!.height + 20);
  expect((await body.boundingBox())!.width).toBeLessThan(resting!.width);
  await expect(mask).toHaveAttribute('d', (await body.getAttribute('d'))!);
  await expect(material.locator('mask[id^=mp-focus-wash] circle')).toHaveCount(0);
  await field.fill('');
  await expect(material).not.toHaveAttribute('data-mp-geometry', 'separate');
  await expect.poll(async () => (await body.boundingBox())!.width).toBeCloseTo(resting!.width, 0);
  await expect(mask).toHaveAttribute('d', (await body.getAttribute('d'))!);
  await field.press('Shift+Tab');
  await expect(spot).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('keyboard context and contiguous row selection remain independent', async ({ page }) => {
  await page.goto('/#/components/data');
  const selected = page.locator('.mp-data-row[data-selected]').first();
  await expect(selected).toBeVisible();
  const check = selected.locator('.mp-data-checkbox__input');
  const trailing = selected.locator('.mp-data-row-focus > span');
  await selected.focus();
  await selected.press('Shift');
  await expect(selected).toBeFocused();
  await expect(selected).toHaveCSS('outline-style', 'none');
  await expect(trailing).toHaveCSS('width', '4px');
  await expect(check).toBeChecked();
  await expect(selected.locator('.mp-data-rail')).toBeVisible();
  await check.focus();
  expect((await mark(selected.locator('.mp-data-checkbox__box'))).height).toBe(4);
  await expect(trailing).toBeHidden();
  await expect(check).toBeChecked();
  await page.goto('/#/components/MorphicContextMenu');
  const row = page.locator('.preview .mp-data-row').first();
  await row.focus();
  await expect(row).toHaveCSS('outline-style', 'none');
  await expect(row.locator('.mp-data-row-focus > span')).toBeVisible();
});

test('the row mark follows the visible table edge through horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/#/components/data');
  const viewport = page.locator('.mp-data-scroll').first();
  const row = viewport.locator('.mp-data-row[data-selected]').first();
  const spot = row.locator('.mp-data-row-focus > span');
  await row.focus();
  await row.press('Shift');
  await expect(spot).toBeVisible();
  const bounds = await viewport.boundingBox();
  const range = await viewport.evaluate((node) => node.scrollWidth - node.clientWidth);
  expect(range).toBeGreaterThan(bounds!.width);
  for (const x of [0, range / 2, range]) {
    await viewport.evaluate((node, left) => {
      node.scrollLeft = left;
    }, x);
    await expect
      .poll(async () => {
        const box = await spot.boundingBox();
        return Math.abs(box!.x + box!.width - (bounds!.x + bounds!.width - 1));
      })
      .toBeLessThan(1.5);
    await expect(row).toBeFocused();
    await expect(row.locator('.mp-data-checkbox__input')).toBeChecked();
  }
});

test('contrast mode keeps a system focus signal for the same targets', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.goto('/');
  const field = page.getByTestId('lab');
  await field.focus();
  await field.press('ArrowLeft');
  const grip = field.locator('.mp-fusion-field__contact').first();
  await expect(grip).toHaveCSS('opacity', '1');
  expect(
    await grip.evaluate(
      (el) => getComputedStyle(el).fill !== getComputedStyle(el.nextElementSibling!).stroke,
    ),
  ).toBe(true);
  const computed = await page.evaluate(() => {
    const test = document.createElement('div');
    test.style.cssText = 'color:Highlight;forced-color-adjust:none';
    document.body.appendChild(test);
    const val = getComputedStyle(test).color;
    test.remove();
    return val;
  });
  const editor = page.locator('.shape-control .mp-input');
  await editor.focus();
  await expect(editor).toBeFocused();
  const ring = page.locator('.shape-control .mp-focus-contour__ring');
  await expect(ring).toBeVisible();
  await expect(ring).toHaveCSS('fill', computed);
  for (const target of [
    page.locator('.stage-actions .replay'),
    page.locator('.parameters .mp-checkbox__root').first(),
  ]) {
    await target.focus();
    await expect(target).toBeFocused();
    await expect(target).toHaveCSS('outline-style', 'solid');
    await expect(target).toHaveCSS('outline-color', computed);
  }
});
