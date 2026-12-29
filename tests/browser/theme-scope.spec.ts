import { expect, test } from '@playwright/test';

test('the copied host-theme example retains selection and follows both palette and mode', async ({
  page,
}) => {
  await page.goto('/#/components/MorphicProvider/shadcn');
  const scope = page.locator('.preview [data-slot=morphic-provider]');
  await expect(scope).toHaveAttribute('data-mp-palette', 'shadcn');
  const trigger = scope.locator('[data-slot=select-trigger]');
  const popup = page.locator('[data-slot=select-popup]');
  const follow = scope.getByRole('switch', { name: 'Use host colors' });
  const action = scope.getByRole('button', { name: 'Use dark mode' });
  await expect(action.locator('[data-slot=button-surface]')).toHaveCSS(
    'background-color',
    'rgb(141, 49, 86)',
  );
  await trigger.press('Enter');
  await expect(popup).toBeVisible();
  await page.getByRole('option', { name: 'Shuffle' }).click();
  await expect(trigger).toContainText('Shuffle');
  await follow.press('Space');
  await expect(scope).toHaveAttribute('data-mp-palette', 'teal');
  await expect(action.locator('[data-slot=button-surface]')).not.toHaveCSS(
    'background-color',
    'rgb(141, 49, 86)',
  );
  await action.click();
  await follow.click();
  await expect(scope).toHaveAttribute('data-mp-theme', 'dark');
  await expect(scope).toHaveAttribute('data-mp-palette', 'shadcn');
  await expect(scope.locator('[data-slot=button-surface]').last()).toHaveCSS(
    'background-color',
    'rgb(255, 171, 199)',
  );
  await trigger.press('Enter');
  await expect(popup).toBeVisible();
  await expect(popup).toHaveCSS('color-scheme', 'dark');
  await expect(page.getByRole('option', { name: 'Shuffle', selected: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  expect(await page.pageErrors()).toEqual([]);
});

test('opt-in host roles, nested palette, host utilities and system scheme stay scoped through portals', async ({
  page,
}) => {
  await page.goto('/checks/theme-scope.html');
  const scope = page.locator('#scope');
  const hostButton = page.getByRole('button', { name: 'Host theme' });
  const localPaint = page.getByRole('button', { name: 'Local theme' }).locator('[data-slot=button-surface]');
  const paint = hostButton.locator('[data-slot=button-surface]');
  await expect(page.locator('#native')).toHaveCSS('color-scheme', 'dark');
  await expect(scope).toHaveCSS('color-scheme', 'light');
  await expect(hostButton).toHaveCSS('min-width', '155px');
  await expect(hostButton).toHaveCSS('color', 'rgb(250, 252, 251)');
  await expect(paint).toHaveCSS('background-color', 'rgb(19, 100, 70)');
  await expect(localPaint).toHaveCSS('background-color', 'rgb(19, 169, 189)');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await expect(scope).toHaveCSS('color-scheme', 'dark');
  await expect(scope).toHaveAttribute('data-mp-feedback-reduced', '');
  await expect(page.locator('#inner')).toHaveCSS('color-scheme', 'light');
  const trigger = page.locator('[data-slot=select-trigger]');
  await expect(trigger).toHaveCSS('height', '36px');
  await trigger.press('Enter');
  const popup = page.locator('[data-slot=select-popup]');
  await expect(popup).toBeVisible();
  await expect(popup).toHaveCSS('--mp-floating', '#f4f9f5');
  await page.locator('html').evaluate((node) => node.classList.add('custom'));
  await expect(paint).toHaveCSS('background-color', 'rgb(107, 38, 73)');
  await expect(localPaint).toHaveCSS('background-color', 'rgb(19, 169, 189)');
  await expect(popup).toHaveCSS('--mp-floating', '#f8edf2');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  expect(await page.pageErrors()).toEqual([]);
});

test('open portals follow viewport and container query changes, then release their observers', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const watched = new Map<ResizeObserver, Set<Element>>();
    const observe = ResizeObserver.prototype.observe;
    const unobserve = ResizeObserver.prototype.unobserve;
    const disconnect = ResizeObserver.prototype.disconnect;
    ResizeObserver.prototype.observe = function (element, options) {
      if (element.id === 'portal-container') {
        const targets = watched.get(this) ?? new Set<Element>();
        targets.add(element);
        watched.set(this, targets);
      }
      return observe.call(this, element, options);
    };
    ResizeObserver.prototype.unobserve = function (element) {
      watched.get(this)?.delete(element);
      return unobserve.call(this, element);
    };
    ResizeObserver.prototype.disconnect = function () {
      watched.delete(this);
      return disconnect.call(this);
    };
    Object.assign(window, {
      portalContainerObservers: () => [...watched.values()].filter((targets) => targets.size > 0).length,
    });
  });
  await page.setViewportSize({ width: 1100, height: 850 });
  await page.goto('/checks/theme-scope.html?portal-regression');
  const count = () => page.evaluate(() => Reflect.get(window, 'portalContainerObservers')());
  // Two visible toast viewports are mounted; empty and disabled viewports and the closed Select add none.
  await expect.poll(count).toBe(2);
  const trigger = page.getByRole('combobox', { name: 'Scoped choice' });
  await trigger.press('Enter');
  const popup = page.locator('[data-slot=select-popup]');
  await expect(popup).toBeVisible();
  await expect.poll(count).toBe(3);
  await expect(popup).toHaveCSS('--mp-floating', '#f4f9f5');

  await page.setViewportSize({ width: 700, height: 850 });
  await expect(trigger).toHaveCSS('--mp-floating', '#112233');
  await expect(popup).toHaveCSS('--mp-floating', '#112233');
  await page.setViewportSize({ width: 1100, height: 850 });
  await expect(popup).toHaveCSS('--mp-floating', '#f4f9f5');

  // A sibling changes the container size without mutating the source or its ancestors.
  await page.locator('#portal-sibling').evaluate((node) => node.classList.add('wide'));
  await expect(page.locator('#portal-container')).toHaveCSS('width', '250px');
  await expect(trigger).toHaveCSS('--mp-floating', '#224466');
  await expect(popup).toHaveCSS('--mp-floating', '#224466');

  // Replacing the container type while open updates the watched targets as well.
  const container = page.locator('#portal-container');
  await container.evaluate((node: HTMLElement) => (node.style.containerType = 'normal'));
  await expect(popup).toHaveCSS('--mp-floating', '#f4f9f5');
  await expect.poll(count).toBe(0);
  await container.evaluate((node: HTMLElement) => (node.style.containerType = 'inline-size'));
  await expect(popup).toHaveCSS('--mp-floating', '#224466');
  await expect.poll(count).toBe(3);

  await page.getByRole('option', { name: 'Second' }).click();
  await expect(trigger).toContainText('Second');
  await expect(popup).toBeHidden();
  await expect.poll(count).toBe(2);
  await page.getByRole('button', { name: 'Show delayed toast' }).click();
  const delayed = page.locator('[data-slot=toast-viewport]').filter({ hasText: 'Later notification' });
  await expect(delayed).toHaveAttribute('dir', 'rtl');
  await expect(delayed).toHaveCSS('--mp-floating', '#224466');
  await expect.poll(count).toBe(3);
  await page.getByRole('button', { name: 'Hide delayed toast' }).click();
  await expect(delayed).not.toBeVisible();
  await expect.poll(count).toBe(2);
  expect(await page.pageErrors()).toEqual([]);
});

test('portals follow local direction while explicit control directions take precedence', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/theme-scope.html?portal-regression');
  const scope = page.locator('#portal-scope');
  const inheritedToast = page
    .locator('[data-slot=toast-viewport]')
    .filter({ hasText: 'Inherited direction' });
  const explicitToast = page.locator('[data-slot=toast-viewport]').filter({ hasText: 'Explicit direction' });
  await expect(inheritedToast).toHaveAttribute('dir', 'rtl');
  await expect(explicitToast).toHaveAttribute('dir', 'ltr');

  const trigger = page.getByRole('combobox', { name: 'Scoped choice' });
  await trigger.press('Enter');
  const selectPositioner = page.locator('[data-slot=select-positioner]');
  const selectPopup = page.locator('[data-slot=select-popup]');
  await expect(selectPositioner).toHaveAttribute('dir', 'rtl');
  await expect(selectPopup).toHaveCSS('direction', 'rtl');
  await expect(selectPopup.locator('.mp-select-sheet')).toHaveCSS('scale', '-1 1');
  await scope.evaluate((node) => node.setAttribute('dir', 'ltr'));
  await expect(selectPositioner).toHaveAttribute('dir', 'ltr');
  await expect(inheritedToast).toHaveAttribute('dir', 'ltr');
  await expect(explicitToast).toHaveAttribute('dir', 'ltr');
  await scope.evaluate((node) => node.setAttribute('dir', 'rtl'));
  await expect(selectPopup).toHaveCSS('direction', 'rtl');
  await expect(inheritedToast).toHaveAttribute('dir', 'rtl');
  await expect(explicitToast).toHaveAttribute('dir', 'ltr');
  await page.keyboard.press('Escape');

  for (const label of ['Scoped quick menu', 'Scoped list menu', 'Scoped context menu']) {
    await page.getByRole('button', { name: label }).click();
    const positioner = page.locator('[data-slot=menu-positioner]:visible');
    await expect(positioner).toHaveAttribute('dir', 'rtl');
    await expect(positioner.locator('[data-slot=menu-popup]')).toHaveCSS('direction', 'rtl');
    await page.keyboard.press('Escape');
    await expect(positioner).toBeHidden();
  }

  await page.getByRole('button', { name: 'Open scoped dialog' }).click();
  const dialog = page.getByRole('dialog', { name: 'Scoped dialog' });
  await expect(dialog).toHaveAttribute('dir', 'rtl');
  await scope.evaluate((node) => node.setAttribute('dir', 'ltr'));
  await expect(dialog).toHaveAttribute('dir', 'ltr');
  await scope.evaluate((node) => node.setAttribute('dir', 'rtl'));
  await expect(dialog).toHaveAttribute('dir', 'rtl');
  await page.keyboard.press('Escape');

  const popoverTrigger = page.getByRole('button', { name: 'Open scoped popover' });
  await popoverTrigger.click();
  const popoverPositioner = page.locator('[data-slot=popover-positioner]:visible');
  await expect(popoverPositioner).toHaveAttribute('dir', 'rtl');
  await expect
    .poll(async () => {
      const triggerBox = (await popoverTrigger.boundingBox())!;
      const popupBox = (await popoverPositioner.boundingBox())!;
      return Math.abs(triggerBox.x + triggerBox.width - popupBox.x - popupBox.width);
    })
    .toBeLessThan(1.5);
  await page.keyboard.press('Escape');
  await page.locator('[data-slot=calendar-trigger]').click();
  await expect(page.locator('[data-slot=calendar-positioner]:visible')).toHaveAttribute('dir', 'rtl');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Explicit direction filters' }).click();
  await expect(page.locator('.mp-fluid-search__positioner:visible')).toHaveAttribute('dir', 'ltr');
  await page.keyboard.press('Escape');
  expect(await page.pageErrors()).toEqual([]);
});

test('floating outlines follow local roles while inherited and local overrides take precedence', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/theme-scope.html?portal-regression');
  const scope = page.locator('#portal-scope');
  const field = scope.locator('.mp-select-field');
  const trigger = page.getByRole('combobox', { name: 'Scoped choice' });
  const popup = page.locator('[data-slot=select-popup]');
  const sourceOutline = trigger.locator('.mp-select-source-outline');
  const sheetOutline = popup.locator('.mp-select-sheet-outline > rect');
  const rendered = (color: string) =>
    page.evaluate((value) => {
      const probe = document.createElement('span');
      probe.style.color = value;
      document.body.append(probe);
      const result = getComputedStyle(probe).color;
      probe.remove();
      return result;
    }, color);
  const expectOutlines = async (color: string) => {
    const expected = await rendered(color);
    await expect.poll(() => sourceOutline.evaluate((node) => getComputedStyle(node).stroke)).toBe(expected);
    await expect.poll(() => sheetOutline.evaluate((node) => getComputedStyle(node).fill)).toBe(expected);
  };

  // No palette boundary: these role overrides used to leave the root's mix frozen.
  await field.evaluate((node: HTMLElement) => {
    node.style.setProperty('--mp-accent', '#4080c0');
    node.style.setProperty('--mp-floating', '#112233');
  });
  await trigger.press('Enter');
  await expect(popup).toBeVisible();
  await expectOutlines('color-mix(in srgb, #4080c0 23%, #112233)');
  await field.evaluate((node: HTMLElement) => {
    node.style.setProperty('--mp-accent', '#e08020');
    node.style.setProperty('--mp-floating', '#335577');
  });
  await expectOutlines('color-mix(in srgb, #e08020 23%, #335577)');

  // An explicit parent override survives a nested palette, and the nearest
  // explicit override wins even when the source and popup roles change.
  await scope.evaluate((node: HTMLElement) => node.style.setProperty('--mp-floating-border', '#ee1122'));
  await field.evaluate((node: HTMLElement) => (node.dataset.mpPalette = 'blue'));
  await expectOutlines('#ee1122');
  await field.evaluate((node: HTMLElement) => node.style.setProperty('--mp-floating-border', '#22bb44'));
  await expectOutlines('#22bb44');
  await field.evaluate((node: HTMLElement) => node.style.removeProperty('--mp-floating-border'));
  await expectOutlines('#ee1122');
  await scope.evaluate((node: HTMLElement) => node.style.removeProperty('--mp-floating-border'));
  await expectOutlines('color-mix(in srgb, #e08020 23%, #335577)');

  // A local reset must not pick up an unrelated explicit value at the portal destination.
  await page.locator('html').evaluate((node) => node.style.setProperty('--mp-floating-border', '#554488'));
  await field.evaluate((node: HTMLElement) => node.style.setProperty('--mp-floating-border', 'initial'));
  await expectOutlines('color-mix(in srgb, #e08020 23%, #335577)');
  await expect(popup).toHaveCSS('--mp-floating-border', '');
  await page.keyboard.press('Escape');

  await page.emulateMedia({ forcedColors: 'active' });
  await page.getByRole('button', { name: 'Open scoped dialog' }).click();
  const dialog = page.getByRole('dialog', { name: 'Scoped dialog' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('border-top-color', await rendered('CanvasText'));
  await expect(dialog).toHaveCSS('--mp-floating-outline', 'CanvasText');
  expect(await page.pageErrors()).toEqual([]);
});

test('the floating border utility resolves the local roles and explicit override at its paint target', async ({
  page,
}) => {
  await page.goto('/checks/theme-scope.html?portal-regression');
  const scope = page.locator('#portal-scope');
  await scope.evaluate((node) => {
    const target = document.createElement('div');
    target.id = 'host-outline-utility';
    target.className = 'mp:border mp:border-floating-border';
    target.style.setProperty('--mp-accent', '#4080c0');
    target.style.setProperty('--mp-floating', '#112233');
    node.append(target);
  });
  const target = page.locator('#host-outline-utility');
  const mixed = await target.evaluate((node) => {
    const probe = document.createElement('span');
    probe.style.color = 'color-mix(in srgb, #4080c0 23%, #112233)';
    node.append(probe);
    const result = getComputedStyle(probe).color;
    probe.remove();
    return result;
  });
  await expect(target).toHaveCSS('border-top-color', mixed);
  await scope.evaluate((node: HTMLElement) => node.style.setProperty('--mp-floating-border', '#ee1122'));
  await expect(target).toHaveCSS('border-top-color', 'rgb(238, 17, 34)');
  await target.evaluate((node: HTMLElement) => node.style.setProperty('--mp-floating-border', '#22bb44'));
  await expect(target).toHaveCSS('border-top-color', 'rgb(34, 187, 68)');
  await target.evaluate((node: HTMLElement) => node.style.removeProperty('--mp-floating-border'));
  await expect(target).toHaveCSS('border-top-color', 'rgb(238, 17, 34)');
  await scope.evaluate((node: HTMLElement) => node.style.removeProperty('--mp-floating-border'));
  await expect(target).toHaveCSS('border-top-color', mixed);
});
