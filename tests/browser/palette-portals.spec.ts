import { expect, test, type Locator } from '@playwright/test';

const coreColorTokens = [
  '--mp-bg',
  '--mp-panel',
  '--mp-surface',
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
  '--mp-code-bg',
  '--mp-code-ink',
  '--mp-code-label',
  '--mp-code-focus',
];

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
    for (const palette of ['violet', 'blue', 'teal', 'amber', 'rose', 'slate']) {
      await scope.evaluate((element, name) => ((element as HTMLElement).dataset.mpPalette = name), palette);
      const values = await expectSourceColors(source, popup);
      for (const name of coreColorTokens) expect(values.raw[name]).not.toBe('');
      accents.add(values.rendered['--mp-accent']);
    }
  }
  expect(accents.size).toBe(12);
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
    }, colorTokens);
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
    }, colorTokens);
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
