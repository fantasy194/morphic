import { expect, test, type Locator, type Page } from '@playwright/test';

type Rect = { x: number; y: number; width: number; height: number };

test('detached panels inherit a solid outline from their local scope without a shadow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  async function verify(selector: string) {
    const panel = page.locator(selector).first();
    await expect(panel).toBeVisible();
    await expect(panel).toHaveCSS('box-shadow', 'none');
    await expect(panel).toHaveCSS('border-top-width', '1px');
    await expect(panel).toHaveCSS('border-top-style', 'solid');
    await expect(panel).toHaveCSS('border-top-color', 'rgb(150, 75, 20)');
    await page
      .locator('main')
      .first()
      .evaluate((node) => node.style.setProperty('--mp-floating-border', '#12a7bb'));
    await expect(panel).toHaveCSS('border-bottom-color', 'rgb(18, 167, 187)');
    expect(await panel.evaluate((el) => getComputedStyle(el).filter)).not.toContain('drop-shadow');
    await page.keyboard.press('Escape');
  }
  async function openFixture(fixture: string) {
    await page.goto('/checks/' + fixture);
    await page
      .locator('main')
      .first()
      .evaluate((node) => node.style.setProperty('--mp-floating-border', '#964b14'));
  }
  await openFixture('overlays.html');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await verify('.mp-dialog-popup');
  await openFixture('overlays.html');
  await page.getByRole('button', { name: 'More actions', exact: true }).click();
  await verify('.mp-menu-popup');
  await openFixture('calendar.html?case=single');
  await page.locator('.mp-cal-trigger').click();
  await verify('.mp-cal-popup');
  await openFixture('actions-tooltip.html');
  await page.getByRole('button', { name: 'Inspect artwork' }).focus();
  await verify('.mp-tooltip-popup');
  await openFixture('tokens05.html');
  await page.getByRole('combobox', { name: 'Task labels' }).focus();
  await verify('.mp-liquid-tokens__options');
  await openFixture('toast-store.html');
  await page.getByRole('button', { name: 'Add undo' }).click();
  await verify('.mp-toast');
});

async function setLocalBorder(scope: Locator, popup: Locator, hidden: boolean) {
  const border = await scope.evaluate((element: HTMLElement, hide) => {
    if (hide) element.style.setProperty('--mp-floating-border', 'transparent');
    else element.style.removeProperty('--mp-floating-border');
    return getComputedStyle(element).getPropertyValue('--mp-floating-border').trim();
  }, hidden);
  await expect
    .poll(() =>
      popup.evaluate((element) => getComputedStyle(element).getPropertyValue('--mp-floating-border').trim()),
    )
    .toBe(border);
  await expect
    .poll(() =>
      popup.evaluate((element) => getComputedStyle(element).getPropertyValue('--mp-floating-outline').trim()),
    )
    .not.toBe('');
}

async function noFilterOnContent(locator: Locator) {
  const effects = await locator.evaluate((element) => {
    const result = [];
    for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.filter !== 'none' || style.backdropFilter !== 'none') {
        result.push({ tag: node.tagName, filter: style.filter, backdropFilter: style.backdropFilter });
      }
    }
    return result;
  });
  expect(effects).toEqual([]);
}

/** Compare the same live popup with only its inherited outline color changed. */
async function comparePaint(
  page: Page,
  outlined: Buffer,
  unlined: Buffer,
  popup: Rect,
  trigger: Rect,
  input?: Rect,
  selectedRow?: Rect,
) {
  return page.evaluate(
    async ({ outlined, unlined, popup, trigger, input, selectedRow }) => {
      const decode = async (source: string) => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + source;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0);
        return {
          data: context.getImageData(0, 0, image.width, image.height).data,
          width: image.width,
          height: image.height,
        };
      };
      const [on, off] = await Promise.all([decode(outlined), decode(unlined)]);
      const difference = (x: number, y: number) => {
        const index = (y * on.width + x) * 4;
        return Math.max(
          ...[0, 1, 2].map((channel) => Math.abs(on.data[index + channel] - off.data[index + channel])),
        );
      };
      const region = (left: number, top: number, right: number, bottom: number) => {
        let count = 0;
        let maximum = 0;
        for (let y = Math.max(0, Math.ceil(top)); y < Math.min(on.height, Math.floor(bottom)); y++) {
          for (let x = Math.max(0, Math.ceil(left)); x < Math.min(on.width, Math.floor(right)); x++) {
            const delta = difference(x, y);
            maximum = Math.max(maximum, delta);
            if (delta > 2) count++;
          }
        }
        return { count, maximum };
      };
      const left = popup.x;
      const right = popup.x + popup.width;
      const top = popup.y;
      const bottom = popup.y + popup.height;
      const edges = [
        region(left - 2, top + 25, left + 2, bottom - 22),
        region(right - 2, top + 25, right + 2, bottom - 22),
      ];
      const outside = [
        region(left - 12, top + 25, left - 2, bottom - 22),
        region(right + 2, top + 25, right + 12, bottom - 22),
        trigger.y < popup.y
          ? region(left + 25, bottom + 2, right - 25, bottom + 12)
          : region(left + 25, top - 12, right - 25, top - 2),
      ];
      const triggerBottom = trigger.y + trigger.height;
      const gapTop = triggerBottom <= top ? triggerBottom : bottom;
      const gapBottom = triggerBottom <= top ? top : trigger.y;
      const center = trigger.x + trigger.width / 2;
      const join = region(center - 3, gapTop + 2, center + 3, gapBottom - 2);
      const source = region(center - 9, trigger.y + 8, center + 9, trigger.y + trigger.height - 8);
      // Exclude the action end, where a connected popup is expected to start.
      const field = input
        ? region(input.x + 12, input.y + 8, input.x + input.width - 68, input.y + input.height - 8)
        : undefined;
      const selectedTop = selectedRow && Math.max(selectedRow.y + 6, top + 14);
      const selectedBottom = selectedRow && Math.min(selectedRow.y + selectedRow.height - 6, bottom - 14);
      const selected =
        selectedTop !== undefined && selectedBottom !== undefined && selectedBottom > selectedTop
          ? (() => {
              const colorAt = (x: number, y: number) => {
                const index = (Math.floor(y) * off.width + Math.floor(x)) * 4;
                return [off.data[index], off.data[index + 1], off.data[index + 2]];
              };
              // These positions stay on solid paint at either side of the menu.
              const y = selectedTop + Math.min(6, (selectedBottom - selectedTop) / 2);
              const surface = colorAt(right - 15, y);
              const background = colorAt(right + 12, y);
              const luminance = (color: number[]) => {
                const linear = color.map((channel) => {
                  const c = channel / 255;
                  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
                });
                return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
              };
              const [lighter, darker] = [luminance(surface), luminance(background)].sort((a, b) => b - a);
              return {
                height: selectedBottom - selectedTop,
                contrast: (lighter + 0.05) / (darker + 0.05),
                surface,
                background,
                left: region(left - 2, selectedTop, left + 2, selectedBottom),
                right: region(right - 2, selectedTop, right + 2, selectedBottom),
                // Exclude the trigger, which occupies the trailing end.
                top: region(left + 15, top - 2, right - 42, top + 2),
                contact: (() => {
                  const joint = trigger.y < popup.y ? top : bottom;
                  return region(center - 3, joint - 3, center + 3, joint + 4);
                })(),
              };
            })()
          : undefined;
      return {
        edge: Math.min(...edges.map((sample) => sample.count)),
        outsideCount: outside.reduce((sum, sample) => sum + sample.count, 0),
        outsideMax: Math.max(...outside.map((sample) => sample.maximum)),
        gap: gapBottom - gapTop,
        join,
        source,
        field,
        selected,
      };
    },
    {
      outlined: outlined.toString('base64'),
      unlined: unlined.toString('base64'),
      popup,
      trigger,
      input,
      selectedRow,
    },
  );
}

async function snapshots(
  page: Page,
  scope: Locator,
  popup: Locator,
  trigger: Locator,
  input?: Locator,
  selectedRow?: Locator,
) {
  const panel = await popup.boundingBox();
  const triggerBox = await trigger.boundingBox();
  const field = input ? await input.boundingBox() : undefined;
  const row = selectedRow ? await selectedRow.boundingBox() : undefined;
  if (!panel || !triggerBox || (input && !field) || (selectedRow && !row))
    throw new Error('Visible popup geometry is unavailable');
  // A Select exposes the whole field as its trigger; the liquid connection is
  // anchored to the round action at its trailing end.
  const button =
    triggerBox.width > triggerBox.height * 1.5
      ? { ...triggerBox, x: triggerBox.x + triggerBox.width - triggerBox.height, width: triggerBox.height }
      : triggerBox;
  await expect(popup).toHaveCSS('box-shadow', 'none');
  await setLocalBorder(scope, popup, false);
  const outlined = await page.screenshot({ animations: 'disabled', scale: 'css' });
  await setLocalBorder(scope, popup, true);
  const unlined = await page.screenshot({ animations: 'disabled', scale: 'css' });
  await setLocalBorder(scope, popup, false);
  return comparePaint(page, outlined, unlined, panel, button, field || undefined, row || undefined);
}

test('Fluid Search outlines its connected panel in both themes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const theme of ['light', 'dark']) {
    await page.goto(`/?outline-theme=${theme}#/components/FluidSearch`);
    const search = page.getByRole('searchbox', { name: 'Search tasks' });
    const trigger = page.getByRole('button', { name: /^Task filters,/ });
    const scope = search.locator('xpath=ancestor::article[1]');
    await expect(search).toBeVisible();
    await page.evaluate((value) => (document.documentElement.dataset.mpTheme = value), theme);
    await search.focus();
    await page.keyboard.press('Tab');
    await expect(trigger).toBeFocused();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Task status' });
    const option = dialog.getByRole('checkbox', { name: 'In progress' });
    await expect(dialog).toBeVisible();
    await expect(option).toBeVisible();
    await expect
      .poll(() =>
        dialog.evaluate((element) =>
          getComputedStyle(element).getPropertyValue('--mp-floating-outline').trim(),
        ),
      )
      .not.toBe('');
    await noFilterOnContent(search);
    await noFilterOnContent(dialog.getByText('Show status'));
    await noFilterOnContent(option);
    await expect(search).toHaveCSS('box-shadow', 'none');
    const fieldMaterial = search.locator('xpath=preceding-sibling::*[local-name()="svg"][1]');
    await expect(fieldMaterial).toHaveCSS('filter', 'none');
    await expect(fieldMaterial).toHaveCSS('box-shadow', 'none');

    const result = await snapshots(page, scope, dialog, trigger, search);
    expect(result.edge, JSON.stringify(result)).toBeGreaterThan(20);
    expect(result.outsideCount, JSON.stringify(result)).toBe(0);
    expect(result.gap, JSON.stringify(result)).toBeGreaterThan(4);
    expect(result.join.maximum, JSON.stringify(result)).toBeLessThanOrEqual(2);
    expect(result.source.maximum, JSON.stringify(result)).toBeLessThanOrEqual(2);
    expect(result.field?.maximum, JSON.stringify(result)).toBeLessThanOrEqual(2);
    expect(
      await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--mp-floating-outline').trim(),
      ),
    ).not.toBe('');
    await option.focus();
    await expect(option).toBeFocused();
    await option.press('Space');
    await expect(option).toBeChecked();
    await expect(page.getByText('2 matching tasks')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});

test('Select shares the local outline contract and remains keyboard operable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const theme of ['light', 'dark']) {
    await page.goto(`/?outline-theme=${theme}#/components/Select`);
    const select = page.getByRole('combobox', { name: 'Audio output' });
    const scope = select.locator('xpath=ancestor::article[1]');
    await expect(select).toBeVisible();
    await page.evaluate((value) => (document.documentElement.dataset.mpTheme = value), theme);
    await select.focus();
    await page.keyboard.press('Enter');
    const option = page.getByRole('option', { name: 'Headphones' });
    const popup = page.getByRole('listbox');
    await expect(option).toBeVisible();
    await noFilterOnContent(option);
    const result = await snapshots(page, scope, popup, select);
    expect(result.edge, JSON.stringify(result)).toBeGreaterThan(20);
    expect(result.outsideCount, JSON.stringify(result)).toBe(0);
    expect(result.gap, JSON.stringify(result)).toBeGreaterThan(4);
    expect(result.join.maximum, JSON.stringify(result)).toBeLessThanOrEqual(2);
    expect(result.source.maximum, JSON.stringify(result)).toBeLessThanOrEqual(2);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(select).toHaveText('Headphones');
    await expect(select).toBeFocused();
  }
});

test('row actions stay distinct over selected rows and keep their outline over the same color', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('morphic-lang', 'en'));

  for (const { theme, side, triggerId, rowId, height } of [
    { theme: 'light', side: 'bottom', triggerId: 'MT-142', rowId: 'MT-141', height: 1000 },
    { theme: 'dark', side: 'top', triggerId: 'MT-139', rowId: 'MT-140', height: 750 },
  ]) {
    await page.setViewportSize({ width: 1600, height });
    await page.goto(`/?row-outline-theme=${theme}#/components/data`);
    await page.locator('html').evaluate((html, mode) => {
      html.dataset.mpTheme = mode;
      html.dataset.mpPalette = 'blue';
    }, theme);

    const scope = page.locator('.mp-data');
    const selected = page.locator(`tr[data-row-id="${rowId}"]`);
    const name = `Actions for ${triggerId}`;
    const trigger = page.getByRole('button', { name });
    await expect(page.locator('tr[data-row-id="MT-141"]')).toHaveAttribute('data-selected', 'true');
    await expect(page.locator('tr[data-row-id="MT-140"]')).toHaveAttribute('data-selected', 'true');
    if (side === 'top') await trigger.evaluate((element) => element.scrollIntoView({ block: 'end' }));
    await trigger.click();
    const menu = page.getByRole('menu', { name });
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAttribute('data-side', side);
    await expect(menu.locator('.mp-data-menu-seam path[data-mp-bridge]')).toHaveCount(1);
    await page.mouse.move(0, 0);
    await noFilterOnContent(menu.getByRole('menuitem', { name: 'Complete' }));

    // Sample the actual selected row both inside and outside the popup, without
    // its outline. This catches an otherwise unobvious same-hue foreground.
    const ordinary = await snapshots(page, scope, menu, trigger, undefined, selected);
    expect(ordinary.selected, JSON.stringify(ordinary)).toBeDefined();
    expect(ordinary.selected!.height, JSON.stringify(ordinary)).toBeGreaterThan(20);
    expect(ordinary.selected!.contrast, JSON.stringify(ordinary)).toBeGreaterThan(1.08);
    expect(ordinary.source.maximum, JSON.stringify(ordinary)).toBeLessThanOrEqual(2);

    // A host may place a menu above a surface of exactly the same color.
    // Its local color override must reach the portal before taking the pair.
    const rowColor = await selected
      .locator('td')
      .nth(1)
      .evaluate((cell) => getComputedStyle(cell).backgroundColor);
    await scope.evaluate(
      (element: HTMLElement, color) => element.style.setProperty('--mp-floating', color),
      rowColor,
    );
    await expect
      .poll(() =>
        menu.evaluate((element) => getComputedStyle(element).getPropertyValue('--mp-floating').trim()),
      )
      .toBe(rowColor);
    const matched = await snapshots(page, scope, menu, trigger, undefined, selected);
    expect(matched.outsideCount, JSON.stringify(matched)).toBe(0);
    const colors = matched.selected!;
    expect(
      Math.max(...colors.surface.map((channel, index) => Math.abs(channel - colors.background[index]))),
      JSON.stringify(matched),
    ).toBeLessThanOrEqual(2);
    for (const edge of [colors.left, colors.right, colors.top]) {
      expect(edge.count, JSON.stringify(matched)).toBeGreaterThan(20);
      expect(edge.maximum, JSON.stringify(matched)).toBeGreaterThan(2);
    }
    expect(matched.source.maximum, JSON.stringify(matched)).toBeLessThanOrEqual(2);
    expect(colors.contact.maximum, JSON.stringify(matched)).toBeLessThanOrEqual(2);

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});

test('a flush theme popover outlines the panel without tinting the trigger', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Color theme', exact: true });
  const scope = page.locator('header .tools');
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Color theme' });
  await expect(dialog).toBeVisible();
  await noFilterOnContent(dialog.getByRole('button', { name: 'Teal' }));
  const result = await snapshots(page, scope, dialog, trigger);
  expect(result.edge, JSON.stringify(result)).toBeGreaterThan(20);
  expect(result.outsideCount, JSON.stringify(result)).toBe(0);
  expect(result.source.maximum, JSON.stringify(result)).toBeLessThanOrEqual(2);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('forced colors keep a solid edge while preserving keyboard access', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
  test.skip(
    !(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)),
    'Forced colors unsupported',
  );
  await page.goto('/#/components/FluidSearch');
  const search = page.getByRole('searchbox', { name: 'Search tasks' });
  const scope = search.locator('xpath=ancestor::article[1]');
  const trigger = page.getByRole('button', { name: /^Task filters,/ });
  await search.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Task status' });
  await expect(dialog).toBeVisible();
  const contrast = await dialog.evaluate((element) => {
    const text = element.querySelector('legend');
    if (!text) throw new Error('Filter content has no legend');
    const panel = getComputedStyle(element);
    const channels = (color: string) =>
      color
        .match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number);
    const luminance = (color: string) => {
      const [r, g, b] = channels(color).map((channel) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (foreground: string, background: string) => {
      const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
      return (light + 0.05) / (dark + 0.05);
    };
    return {
      background: panel.backgroundColor,
      border: panel.borderTopStyle,
      textRatio: ratio(getComputedStyle(text).color, panel.backgroundColor),
      borderRatio: ratio(panel.borderTopColor, panel.backgroundColor),
    };
  });
  expect(contrast.background).not.toBe('rgba(0, 0, 0, 0)');
  expect(contrast.border).toBe('solid');
  expect(contrast.textRatio).toBeGreaterThanOrEqual(4.5);
  expect(contrast.borderRatio).toBeGreaterThanOrEqual(3);
  const result = await snapshots(page, scope, dialog, trigger, search);
  expect(result.outsideCount, JSON.stringify(result)).toBe(0);
  expect(result.join.maximum, JSON.stringify(result)).toBeLessThanOrEqual(2);
  expect(result.source.maximum, JSON.stringify(result)).toBeLessThanOrEqual(2);
  await noFilterOnContent(dialog.getByText('Show status'));
  const option = dialog.getByRole('checkbox', { name: 'In progress' });
  await option.focus();
  await option.press('Space');
  await expect(option).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('row action menus keep a boundary over matching backgrounds in forced colors', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
  test.skip(
    !(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)),
    'Forced colors unsupported',
  );
  await page.addInitScript(() => localStorage.setItem('morphic-lang', 'en'));
  await page.goto('/#/components/data');
  const scope = page.locator('.mp-data');
  const trigger = page.getByRole('button', { name: 'Actions for MT-140' });
  await expect(page.locator('tr[data-row-id="MT-139"]')).not.toHaveAttribute('data-selected', 'true');
  await trigger.click();
  const menu = page.getByRole('menu', { name: 'Actions for MT-140' });
  await expect(menu).toBeVisible();
  const surface = menu.locator('.mp-data-menu-surface');
  const colors = await surface.evaluate((element) => {
    const style = getComputedStyle(element);
    const menu = element.closest('[role="menu"]')!;
    const text = menu.querySelector<HTMLElement>('[role="menuitem"]')!;
    const contour = getComputedStyle(menu.querySelector('.mp-data-menu-contour')!);
    return {
      fill: style.fill,
      border: contour.strokeWidth,
      borderColor: contour.stroke,
      filter: style.filter,
      text: getComputedStyle(text).color,
    };
  });
  // The mask hides the inner half of the 2px stroke, leaving a 1px outer edge.
  expect(colors.border).toBe('2px');
  expect(colors.borderColor).not.toBe('none');
  expect(colors.borderColor).not.toBe(colors.fill);
  expect(colors.text).not.toBe(colors.fill);
  expect(colors.filter).toBe('none');
  const result = await snapshots(page, scope, menu, trigger);
  expect(result.outsideCount, JSON.stringify(result)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
});
