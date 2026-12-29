import { expect, test, type Locator } from '@playwright/test';

const coreColorTokens = [
  '--mp-bg',
  '--mp-panel',
  '--mp-surface',
  '--mp-floating',
  '--mp-floating-outline',
  '--mp-track',
  '--mp-line',
  '--mp-text',
  '--mp-muted',
  '--mp-accent',
  '--mp-accent-ink',
  '--mp-soft',
  '--mp-focus',
  '--mp-danger',
  '--mp-ink',
  '--mp-success',
  '--mp-motion',
  '--mp-motion-ink',
];
const colorTokens = [
  ...coreColorTokens,
  '--mp-floating-border',
  '--mp-primary',
  '--mp-primary-ink',
  '--mp-primary',
  '--mp-primary-ink',
  '--mp-code-bg',
  '--mp-code-ink',
  '--mp-code-label',
  '--mp-code-focus',
];
const overrideTokens = colorTokens.filter((name) => name !== '--mp-floating-outline');

async function colors(locator: Locator) {
  return locator.evaluate((element, names) => {
    const style = getComputedStyle(element);
    const raw = Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name).trim()]));
    // light-dark() stays unresolved in a custom property's computed value.
    // Resolve each token as an actual color under this element's color-scheme.
    const probe = document.createElement('span');
    element.appendChild(probe);
    const rendered = Object.fromEntries(
      names.map((name) => {
        probe.style.color = `var(${name}, transparent)`;
        return [name, getComputedStyle(probe).color];
      }),
    );
    probe.remove();
    return { raw, rendered };
  }, colorTokens);
}

async function expectSourceColors(source: Locator, popup: Locator) {
  const expected = await colors(source);
  await expect.poll(() => colors(popup)).toEqual(expected);
  return expected;
}

test('an open popover follows every palette in both modes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/overlays.html');
  // A document-level brand must not bleed into a locally scoped neutral popup.
  await page.locator('html').evaluate((element) => (element.dataset.mpPalette = 'aqua'));
  await page.locator('html').evaluate((element) => (element.dataset.mpPalette = 'aqua'));
  const trigger = page.getByRole('button', { name: 'More filters', exact: true });
  await trigger.evaluate((element) => {
    element.setAttribute('data-test-palette-trigger', '');
    element.closest('section')!.setAttribute('data-test-palette-scope', '');
  });
  const source = page.locator('[data-test-palette-trigger]');
  const scope = page.locator('[data-test-palette-scope]');
  await trigger.click();
  const popup = page.locator('.mp-popover-popup');
  await expect(popup).toBeVisible();
  const accents = new Set<string>();
  for (const theme of ['light', 'dark']) {
    await page.locator('main').evaluate((element, mode) => (element.dataset.mpTheme = mode), theme);
    await expect(popup).toHaveAttribute('data-mp-theme', theme);
    for (const palette of ['violet', 'blue', 'teal', 'aqua', 'cyan', 'amber', 'rose', 'slate']) {
      await scope.evaluate((element, name) => ((element as HTMLElement).dataset.mpPalette = name), palette);
      const values = await expectSourceColors(source, popup);
      for (const name of coreColorTokens) expect(values.raw[name]).not.toBe('');
      const branded = palette === 'aqua' || palette === 'cyan';
      expect(values.rendered['--mp-primary']).toBe(
        branded ? values.rendered['--mp-motion'] : 'rgba(0, 0, 0, 0)',
      );
      expect(values.rendered['--mp-primary-ink']).toBe(
        branded ? values.rendered['--mp-motion-ink'] : 'rgba(0, 0, 0, 0)',
      );
      accents.add(values.rendered['--mp-accent']);
    }
  }
  expect(accents.size).toBe(16);
});

test('an open popover follows the local type roles and their reset', async ({ page }) => {
  await page.goto('/checks/overlays.html');
  const trigger = page.getByRole('button', { name: 'More filters', exact: true });
  const popup = page.locator('.mp-popover-popup');
  const roles = ['--mp-font', '--mp-heading-font', '--mp-control-font', '--mp-number-font', '--mp-code-font'];
  const faces = (node: Locator) =>
    node.evaluate(
      (element, names) => names.map((name) => getComputedStyle(element).getPropertyValue(name).trim()),
      roles,
    );
  await page.locator('html').evaluate((root) => root.style.setProperty('--mp-control-font', 'DocumentUI'));
  await trigger.click();
  await expect(popup).toBeVisible();
  await trigger.evaluate((button, names) => {
    names.forEach((name, i) => button.closest('section')!.style.setProperty(name, `LocalFace${i}`));
  }, roles);
  await expect.poll(() => faces(popup)).toEqual(roles.map((_, i) => `LocalFace${i}`));
  await trigger.evaluate((button, names) => {
    names.forEach((name) => button.closest('section')!.style.setProperty(name, 'initial'));
  }, roles);
  await expect.poll(() => faces(popup)).toEqual(await faces(trigger));
});

test('public overlay types inherit nested palettes and manual colors while open', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/overlays.html');
  await page.locator('html').evaluate((element) => {
    element.dataset.mpTheme = 'light';
    element.dataset.mpPalette = 'violet';
  });
  const cases = [
    { name: 'Quick actions', selector: '.mp-radial-popup', role: 'button' as const },
    { name: 'More actions', selector: '.mp-menu-popup', role: 'button' as const },
    { name: 'More filters', selector: '.mp-popover-popup', role: 'button' as const },
    { name: 'Open settings', selector: '.mp-dialog-popup', role: 'button' as const },
    { name: 'Theme', selector: '.mp-select-popup', role: 'combobox' as const },
  ];
  for (const entry of cases) {
    await page.locator('main').evaluate((element) => {
      element.dataset.mpTheme = 'dark';
      element.dataset.mpPalette = 'teal';
    });
    const trigger = page.getByRole(entry.role, { name: entry.name, exact: true });
    await trigger.evaluate((element, names) => {
      element.setAttribute('data-test-palette-trigger', '');
      const scope = element.closest('section, form') as HTMLElement;
      scope.dataset.mpPalette = 'blue';
      scope.setAttribute('data-test-palette-scope', '');
      names.forEach((name, index) =>
        scope.style.setProperty(name, `#${(0x102030 + index * 0x010101).toString(16)}`),
      );
    }, overrideTokens);
    const source = page.locator('[data-test-palette-trigger]');
    const scope = page.locator('[data-test-palette-scope]');
    await trigger.click();
    const popup = page.locator(entry.selector).last();
    await expect(popup).toBeVisible();
    await expect(popup).toHaveAttribute('data-mp-theme', 'dark');
    await expectSourceColors(source, popup);

    await scope.evaluate((element) => {
      const scopeElement = element as HTMLElement;
      scopeElement.dataset.mpPalette = 'rose';
      scopeElement.style.setProperty('--mp-panel', '#456789');
      scopeElement.style.setProperty('--mp-motion', '#135790');
      scopeElement.style.setProperty('--mp-success', '#246801');
    });
    await expectSourceColors(source, popup);
    await page.locator('main').evaluate((element) => (element.dataset.mpTheme = 'light'));
    await expect(popup).toHaveAttribute('data-mp-theme', 'light');
    await expectSourceColors(source, popup);

    await scope.evaluate((element, names) => {
      names.forEach((name) => (element as HTMLElement).style.removeProperty(name));
    }, overrideTokens);
    const rose = await expectSourceColors(source, popup);
    await page.locator('main').evaluate((element) => (element.dataset.mpTheme = 'dark'));
    await expect(popup).toHaveAttribute('data-mp-theme', 'dark');
    await scope.evaluate((element) => ((element as HTMLElement).style.colorScheme = 'light'));
    const explicitLight = await expectSourceColors(source, popup);
    await scope.evaluate((element) => ((element as HTMLElement).style.colorScheme = 'dark'));
    const explicitDark = await expectSourceColors(source, popup);
    expect(explicitLight.rendered['--mp-accent']).not.toBe(explicitDark.rendered['--mp-accent']);
    await scope.evaluate((element) => (element as HTMLElement).style.removeProperty('color-scheme'));
    await page.locator('main').evaluate((element) => (element.dataset.mpTheme = 'light'));
    await expect(popup).toHaveAttribute('data-mp-theme', 'light');
    await scope.evaluate((element) => (element as HTMLElement).removeAttribute('data-mp-palette'));
    const teal = await expectSourceColors(source, popup);
    expect(teal.rendered['--mp-accent']).not.toBe(rose.rendered['--mp-accent']);
    for (const name of coreColorTokens) expect(teal.raw[name]).not.toBe('');

    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
    await source.evaluate((element) => element.removeAttribute('data-test-palette-trigger'));
    await scope.evaluate((element) => element.removeAttribute('data-test-palette-scope'));
  }
});

test('table filters, group select and row menu inherit the table palette', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('morphic-lang', 'en'));
  await page.goto('/#/components/data');
  const scope = page.locator('.mp-data');
  await scope.evaluate((element) => {
    const table = element as HTMLElement;
    table.dataset.mpTheme = 'dark';
    table.dataset.mpPalette = 'amber';
    table.style.setProperty('--mp-accent', '#124678');
    table.style.setProperty('--mp-panel', '#234567');
    table.style.setProperty('--mp-motion', '#345678');
  });

  const examples = [
    { role: 'button' as const, name: 'Filters', popup: '.mp-fluid-search__popup' },
    { role: 'combobox' as const, name: 'Group by column', popup: '.mp-select-popup' },
    { role: 'button' as const, name: 'Actions for MT-142', popup: '.mp-data-menu-popup' },
  ];
  for (const entry of examples) {
    const trigger = page.getByRole(entry.role, { name: entry.name, exact: true });
    await trigger.evaluate((element) => element.setAttribute('data-test-table-trigger', ''));
    const source = page.locator('[data-test-table-trigger]');
    await trigger.click();
    const popup = page.locator(entry.popup);
    await expect(popup).toBeVisible();
    await expect(popup).toHaveAttribute('data-mp-theme', 'dark');
    await expectSourceColors(source, popup);
    await scope.evaluate((element) => {
      (element as HTMLElement).dataset.mpPalette = 'slate';
      (element as HTMLElement).style.setProperty('--mp-accent', '#765432');
    });
    await expectSourceColors(source, popup);
    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
    await source.evaluate((element) => element.removeAttribute('data-test-table-trigger'));
    await scope.evaluate((element) => {
      (element as HTMLElement).dataset.mpPalette = 'amber';
      (element as HTMLElement).style.setProperty('--mp-accent', '#124678');
    });
  }
});

test('row menu text remains legible while an open menu changes palettes and modes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('morphic-lang', 'en'));
  await page.goto('/#/components/data');
  const trigger = page.getByRole('button', { name: 'Actions for MT-142' });
  await trigger.click();
  const menu = page.getByRole('menu', { name: 'Actions for MT-142' });
  await expect(menu).toBeVisible();

  for (const theme of ['light', 'dark']) {
    for (const palette of ['violet', 'blue', 'teal', 'aqua', 'cyan', 'amber', 'rose', 'slate']) {
      await page.locator('html').evaluate(
        (html, values) => {
          html.dataset.mpTheme = values.theme;
          html.dataset.mpPalette = values.palette;
        },
        { theme, palette },
      );
      await expectSourceColors(trigger, menu);
      const contrast = await menu.evaluate((element) => {
        const text = element.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])');
        const surface = element.querySelector<SVGElement>('.mp-data-menu-surface');
        if (!text || !surface) throw new Error('Menu text or surface is missing');
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const context = canvas.getContext('2d')!;
        const luminance = (value: string) => {
          context.clearRect(0, 0, 1, 1);
          context.fillStyle = value;
          context.fillRect(0, 0, 1, 1);
          const channels = Array.from(context.getImageData(0, 0, 1, 1).data)
            .slice(0, 3)
            .map((channel) => {
              const srgb = channel / 255;
              return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
            });
          return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
        };
        const [light, dark] = [
          luminance(getComputedStyle(text).color),
          luminance(getComputedStyle(surface).fill),
        ].sort((a, b) => b - a);
        return (light + 0.05) / (dark + 0.05);
      });
      expect(contrast, `${theme} / ${palette}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});
