import { expect, test } from '@playwright/test';

test('portaled surfaces inherit their source scope and follow changes while open', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const errors: string[] = [];
    Object.assign(window, { resizeErrors: errors });
    window.addEventListener('error', (event) => {
      if (event.message.includes('ResizeObserver')) errors.push(event.message);
    });
  });
  await page.goto('/checks/overlays.html');
  await page.locator('html').evaluate((node) => {
    node.dataset.mpTheme = 'light';
    node.style.setProperty('--mp-feedback', '1.5');
  });

  const cases = [
    { name: 'Quick actions', selector: '.mp-radial-popup', role: 'button' as const },
    { name: 'More actions', selector: '.mp-menu-popup', role: 'button' as const },
    { name: 'More filters', selector: '.mp-popover-popup', role: 'button' as const },
    { name: 'Open settings', selector: '.mp-dialog-popup', role: 'button' as const },
    { name: 'Theme', selector: '.mp-select-popup', role: 'combobox' as const },
  ];
  for (const entry of cases) {
    const trigger = page.getByRole(entry.role, { name: entry.name, exact: true });
    await trigger.evaluate((node) => {
      const scope = node.closest('section, form') as HTMLElement;
      scope.dataset.mpTheme = 'dark';
      scope.style.setProperty('--mp-font', 'serif');
      scope.style.setProperty('--mp-feedback', '0');
      scope.style.setProperty('--mp-focus', '#ffd980');
      scope.style.setProperty('--mp-focus-width', '3px');
      scope.style.setProperty('--mp-focus-span', '28px');
      scope.style.setProperty('--mp-focus-size', '5px');
      scope.style.setProperty('--mp-focus-time', '180ms');
      scope.style.setProperty('--mp-focus-wash', '9%');
      scope.style.setProperty('--mp-focus-gap', '1px');
      scope.style.setProperty('--mp-focus-halo', '6px');
      scope.style.setProperty('--mp-feedback-duration', '80ms');
      scope.style.setProperty('--mp-feedback-ease', 'linear');
      scope.setAttribute('data-test-portal-scope', '');
    });
    await trigger.click();
    const popup = page.locator(entry.selector).last();
    await expect(popup).toBeVisible();
    await expect(popup).toHaveAttribute('data-mp-theme', 'dark');
    await expect(popup).toHaveCSS('--mp-font', 'serif');
    await expect(popup).toHaveCSS('font-family', 'serif');
    await expect(popup).toHaveCSS('--mp-feedback', '0');
    await expect(popup).toHaveCSS('--mp-focus', '#ffd980');
    await expect(popup).toHaveCSS('--mp-focus-width', '3px');
    await expect(popup).toHaveCSS('--mp-focus-span', '28px');
    await expect(popup).toHaveCSS('--mp-focus-size', '5px');
    await expect(popup).toHaveCSS('--mp-focus-time', '180ms');
    await expect(popup).toHaveCSS('--mp-focus-wash', '9%');
    await expect(popup).toHaveCSS('--mp-focus-gap', '1px');
    await expect(popup).toHaveCSS('--mp-focus-halo', '6px');
    await expect(popup).toHaveCSS('--mp-feedback-duration', '80ms');
    await expect(popup).toHaveCSS('--mp-feedback-ease', 'linear');
    // Compare the rendered role, which can now be a light-dark() pair.
    expect(
      await popup.evaluate((node) => {
        const panel = document.createElement('span');
        panel.style.color = 'var(--mp-panel)';
        node.append(panel);
        const color = getComputedStyle(panel).color;
        panel.remove();
        return color;
      }),
    ).toBe('rgb(30, 30, 37)');

    const scope = page.locator('[data-test-portal-scope]');
    await scope.evaluate((scope) => {
      const element = scope as HTMLElement;
      element.dataset.mpTheme = 'light';
      element.style.setProperty('--mp-font', 'monospace');
      element.style.setProperty('--mp-feedback', '0.75');
      element.style.setProperty('--mp-focus', '#48338a');
      element.style.setProperty('--mp-focus-width', '2.5px');
      element.style.setProperty('--mp-feedback-duration', '120ms');
      element.style.setProperty('--mp-feedback-ease', 'ease-in');
    });
    await expect(popup).toHaveAttribute('data-mp-theme', 'light');
    await expect(popup).toHaveCSS('--mp-font', 'monospace');
    await expect(popup).toHaveCSS('font-family', 'monospace');
    if (entry.role === 'combobox') {
      await expect
        .poll(async () => Math.abs((await popup.boundingBox())!.width - (await trigger.boundingBox())!.width))
        .toBeLessThan(1);
    }
    await expect(popup).toHaveCSS('--mp-feedback', '0.75');
    await expect(popup).toHaveCSS('--mp-focus', '#48338a');
    await expect(popup).toHaveCSS('--mp-focus-width', '2.5px');
    await expect(popup).toHaveCSS('--mp-feedback-duration', '120ms');
    await expect(popup).toHaveCSS('--mp-feedback-ease', 'ease-in');
    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
    await scope.evaluate((node) => node.removeAttribute('data-test-portal-scope'));
    expect(await page.evaluate(() => Reflect.get(window, 'resizeErrors')), entry.name).toEqual([]);
  }
});

test('the real data filter inherits local settings and its close action responds to keyboard presses', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    localStorage.setItem('morphic-lang', 'en');
    localStorage.setItem('morphic-feedback', '1.5');
    localStorage.setItem('morphic-reduce', 'false');
  });
  await page.goto('/#/components/data');
  const scope = page.locator('.mp-data');
  await scope.evaluate((node) => {
    (node as HTMLElement).dataset.mpTheme = 'dark';
    (node as HTMLElement).style.setProperty('--mp-feedback', '0');
    (node as HTMLElement).style.setProperty('--mp-feedback-duration', '80ms');
    (node as HTMLElement).style.setProperty('--mp-feedback-ease', 'linear');
  });
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const popup = page.locator('.mp-fluid-search__popup');
  await expect(popup).toHaveAttribute('data-mp-theme', 'dark');
  await expect(popup).toHaveCSS('--mp-feedback', '0');
  await expect(popup).toHaveCSS('--mp-feedback-duration', '80ms');
  await expect(popup).toHaveCSS('--mp-feedback-ease', 'linear');

  await scope.evaluate((node) => {
    (node as HTMLElement).dataset.mpTheme = 'light';
    (node as HTMLElement).style.setProperty('--mp-feedback', '1.5');
  });
  await expect(popup).toHaveAttribute('data-mp-theme', 'light');
  await expect(popup).toHaveCSS('--mp-feedback', '1.5');
  const close = page.getByRole('button', { name: 'Close filters' });
  await close.focus();
  await page.keyboard.down('Space');
  await expect(close).toHaveAttribute('data-mp-feedback-pressed', '');
  await expect
    .poll(() => close.evaluate((node) => new DOMMatrix(getComputedStyle(node, '::before').transform).d))
    .toBeLessThan(0.95);
  await close.evaluate((node) => (node as HTMLElement).blur());
  await expect(close).not.toHaveAttribute('data-mp-feedback-pressed');
  await page.keyboard.up('Space');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await close.focus();
  await page.keyboard.down('Space');
  await expect
    .poll(() => close.evaluate((node) => new DOMMatrix(getComputedStyle(node, '::before').transform).d))
    .toBeCloseTo(1);
  await close.evaluate((node) => (node as HTMLElement).blur());
  await page.keyboard.up('Space');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await close.focus();
  await page.keyboard.down('Space');
  await expect
    .poll(() => close.evaluate((node) => new DOMMatrix(getComputedStyle(node, '::before').transform).d))
    .toBeLessThan(0.95);
  await close.evaluate((node) => (node as HTMLElement).blur());
  await page.keyboard.up('Space');
  await page.keyboard.press('Escape');

  await page.getByRole('combobox', { name: 'Group by column' }).click();
  await expect(page.locator('.mp-select-popup')).toHaveCSS('--mp-feedback', '1.5');
  await expect(page.locator('.mp-select-popup')).toHaveAttribute('data-mp-theme', 'light');
  await page.keyboard.press('Escape');

  const filter = page.getByRole('button', { name: 'Filters', exact: true });
  await filter.evaluate((node) => (node as HTMLElement).style.setProperty('--mp-feedback', '0.25'));
  await filter.click();
  await expect(popup).toHaveCSS('--mp-feedback', '0.25');
  await filter.evaluate((node) => (node as HTMLElement).style.setProperty('--mp-feedback', '0.75'));
  await expect(popup).toHaveCSS('--mp-feedback', '0.75');
});

test('an open portal follows a MotionProvider preference change', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/checks/overlays.html');
  await page.getByRole('button', { name: 'Quick actions', exact: true }).click();
  const popup = page.locator('.mp-radial-popup');
  await expect(popup).toBeVisible();
  await page
    .getByRole('button', { name: 'Use reduced motion' })
    .evaluate((node) => (node as HTMLElement).click());
  await expect(popup).toHaveCSS('--mp-feedback-motion', '0');
  await page
    .getByRole('button', { name: 'Use full motion' })
    .evaluate((node) => (node as HTMLElement).click());
  await expect(popup).toHaveCSS('--mp-feedback-motion', '');
});
