import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/overlays.html');
  expect(response?.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test.describe('keyboard and form behavior', () => {
  test.use({ reducedMotion: 'reduce' });

  test('menu exposes actions, supports keyboard selection, and restores focus on Escape', async ({
    page,
  }) => {
    const trigger = page.getByRole('button', { name: 'Quick actions' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(trigger.locator('.mp-plus-icon')).toHaveAttribute('style', /rotate\(45deg\)/);
    const note = page.getByRole('menuitem', { name: 'Note' });
    await expect(note).toBeFocused();
    await expect(page.getByRole('menuitem', { name: 'Unavailable' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitem', { name: 'Image' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('selection')).toHaveText('image');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(note).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
  });

  test('menus with more than four actions remain selectable', async ({ page }) => {
    const trigger = page.getByRole('button', { name: 'More actions' });
    await trigger.click();
    await expect(page.getByRole('menuitem')).toHaveCount(5);
    await page.getByRole('menuitem', { name: 'Action 5' }).click();
    await expect(page.getByTestId('selection')).toHaveText('5');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  test('controlled popovers and modal dialogs return focus after Escape', async ({ page }) => {
    const popoverTrigger = page.getByRole('button', { name: 'More filters' });
    await popoverTrigger.click();
    const popover = page.getByRole('dialog', { name: 'Filters' });
    await expect(popover).toBeVisible();
    await page.getByRole('checkbox', { name: 'Active only' }).check();
    await page.keyboard.press('Escape');
    await expect(popover).not.toBeVisible();
    await expect(popoverTrigger).toBeFocused();

    await page.getByRole('button', { name: 'Rejected popover' }).click();
    await expect(page.getByTestId('rejected')).toHaveText('1');
    await expect(page.getByRole('dialog', { name: 'Rejected' })).not.toBeVisible();

    const dialogTrigger = page.getByRole('button', { name: 'Open settings' });
    await dialogTrigger.click();
    const dialog = page.getByRole('dialog', { name: 'Settings' });
    await expect(dialog).toBeVisible();
    await page.getByRole('textbox', { name: 'Project name' }).focus();
    for (let index = 0; index < 4; index++) {
      await page.keyboard.press('Tab');
      await expect
        .poll(() => dialog.evaluate((element) => element.contains(document.activeElement)))
        .toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(dialogTrigger).toBeFocused();
  });

  test('controlled and uncontrolled Select values are submitted by name', async ({ page }) => {
    const theme = page.getByRole('combobox', { name: 'Theme' });
    await theme.click();
    await expect(page.getByRole('option', { name: 'System' })).toHaveAttribute('aria-disabled', 'true');
    await page.getByRole('option', { name: 'Dark' }).click();
    await expect(theme).toHaveText('Dark');
    const plan = page.getByRole('combobox', { name: 'Plan', exact: true });
    await plan.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(plan).toHaveText('Compact');
    await page.getByRole('button', { name: 'Submit preferences' }).click();
    await expect(page.getByTestId('form-result')).toHaveText('{"theme":"dark","plan":"compact"}');
  });

  test('native form reset restores uncontrolled Select defaults and preserves controlled values', async ({
    page,
  }) => {
    const theme = page.getByRole('combobox', { name: 'Theme' });
    const plan = page.getByRole('combobox', { name: 'Plan', exact: true });
    await theme.click();
    await page.getByRole('option', { name: 'Dark' }).click();
    await plan.click();
    await page.getByRole('option', { name: 'Compact' }).click();
    const values = await page.getByRole('form', { name: 'Preferences' }).evaluate((element) => {
      const form = element as HTMLFormElement;
      form.reset();
      return Object.fromEntries(new FormData(form).entries());
    });
    expect(values).toEqual({ theme: 'dark', plan: 'standard' });
    await expect(theme).toHaveText('Dark');
    await expect(plan).toHaveText('Standard');

    const region = page.getByRole('combobox', { name: 'Region' });
    await region.click();
    await page.getByRole('option', { name: 'South' }).click();
    await page.getByRole('button', { name: 'Cancel reset' }).click();
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    await expect(region).toHaveText('South');
    const canceledValues = await page
      .getByRole('form', { name: 'Canceled reset' })
      .evaluate((element) => Object.fromEntries(new FormData(element as HTMLFormElement).entries()));
    expect(canceledValues).toEqual({ region: 'south' });

    const external = page.getByRole('combobox', { name: 'External plan' });
    await external.click();
    await page.getByRole('option', { name: 'Second' }).click();
    const externalValues = await page
      .getByRole('form', { name: 'External Select form' })
      .evaluate((element) => {
        const form = element as HTMLFormElement;
        form.reset();
        return Object.fromEntries(new FormData(form).entries());
      });
    expect(externalValues).toEqual({ 'external-plan': 'one' });
    await expect(external).toHaveText('First');
  });
});

test('provider reduced motion applies to popup transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Use reduced motion' }).click();
  await page.getByRole('button', { name: 'More filters' }).click();
  const popup = page.getByRole('dialog', { name: 'Filters' });
  await expect(popup).toBeVisible();
  await expect(popup).toHaveAttribute('data-mp-reduced-motion', 'true');
  await expect
    .poll(() => popup.evaluate((element) => getComputedStyle(element).transitionDuration))
    .toBe('0s');
});

test('popover expands from its anchor while interactive targets stay in place', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const trigger = page.getByRole('button', { name: 'More filters' });
  await trigger.scrollIntoViewIfNeeded();
  await trigger.evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 50));
  await trigger.evaluate((element) => {
    const frames: Array<{
      surface: { x: number; y: number; width: number; height: number };
      popup: { x: number; y: number; width: number; height: number };
      trigger: { x: number; y: number; width: number; height: number };
      close: { x: number; y: number; width: number; height: number };
      visible: boolean;
      side: string | undefined;
    }> = [];
    (window as unknown as { overlayFrames: typeof frames }).overlayFrames = frames;
    element.addEventListener(
      'click',
      () => {
        const capture = () => {
          const popup = document.querySelector<HTMLElement>('.mp-popover-popup');
          const surface = popup?.querySelector<HTMLElement>('.mp-popover-surface');
          const close = popup?.querySelector<HTMLElement>('.mp-overlay-close');
          if (popup && surface && close) {
            const box = (node: Element) => {
              const rect = node.getBoundingClientRect();
              return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
            };
            frames.push({
              surface: box(surface),
              popup: box(popup),
              trigger: box(element),
              close: box(close),
              visible: getComputedStyle(surface).visibility === 'visible',
              side: popup.dataset.side,
            });
          }
          if (frames.length < 20) requestAnimationFrame(capture);
        };
        requestAnimationFrame(capture);
      },
      { once: true },
    );
  });
  const triggerBefore = await trigger.boundingBox();
  await trigger.click();
  await expect
    .poll(() =>
      page.evaluate(() => ((window as unknown as { overlayFrames: unknown[] }).overlayFrames ?? []).length),
    )
    .toBeGreaterThanOrEqual(20);
  const frames = await page.evaluate(
    () =>
      (
        window as unknown as {
          overlayFrames: Array<{
            surface: { x: number; y: number; width: number; height: number };
            popup: { x: number; y: number; width: number; height: number };
            trigger: { x: number; y: number; width: number; height: number };
            close: { x: number; y: number; width: number; height: number };
            visible: boolean;
            side: string | undefined;
          }>;
        }
      ).overlayFrames,
  );
  const visible = frames.filter((frame) => frame.visible);
  expect(visible.length).toBeGreaterThan(3);
  const first = visible[0];
  expect(first.side).toBe('bottom');
  expect(first.surface.width).toBeGreaterThanOrEqual(first.trigger.width - 1);
  expect(first.surface.width).toBeLessThan(
    first.trigger.width + (first.popup.width - first.trigger.width) * 0.6,
  );
  if (first.side === 'top')
    expect(first.surface.y + first.surface.height).toBeCloseTo(first.popup.y + first.popup.height, 0);
  if (first.side === 'bottom') expect(first.surface.y).toBeCloseTo(first.popup.y, 0);
  for (const frame of visible) {
    expect(frame.close.x).toBeCloseTo(first.close.x, 0);
    expect(frame.close.y).toBeCloseTo(first.close.y, 0);
  }
  const surface = page.locator('.mp-popover-surface');
  await expect
    .poll(() =>
      surface.evaluate((element) =>
        Math.abs(
          element.getBoundingClientRect().width - element.parentElement!.getBoundingClientRect().width,
        ),
      ),
    )
    .toBeLessThan(1);
  expect((await trigger.boundingBox())?.x).toBeCloseTo(triggerBefore!.x, 0);
  expect((await trigger.boundingBox())?.y).toBeCloseTo(triggerBefore!.y, 0);

  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect
    .poll(() =>
      surface.evaluate((element) =>
        Math.abs(
          element.getBoundingClientRect().width - element.parentElement!.getBoundingClientRect().width,
        ),
      ),
    )
    .toBeLessThan(1);
});

test('keyboard focus stays visible and long popover content is usable at narrow width', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 320, height: 568 });
  const trigger = page.getByRole('button', { name: 'Long filters' });
  await trigger.scrollIntoViewIfNeeded();
  await trigger.evaluate((element) =>
    window.scrollBy(0, element.getBoundingClientRect().bottom - (window.innerHeight - 24)),
  );
  await trigger.focus();
  await page.keyboard.press('Enter');
  const popup = page.getByRole('dialog', { name: 'All filters' });
  await expect(popup).toHaveAttribute('data-side', 'top');
  const close = popup.getByRole('button', { name: 'Close popover' });
  await expect(close).toBeFocused();
  await expect(popup).toHaveAttribute('data-mp-focus-visible', 'true');
  await expect.poll(() => popup.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
  const bounds = await popup.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  const focusFits = await popup.evaluate((element) => {
    const inner = element.querySelector('.mp-popover-inner')!.getBoundingClientRect();
    const button = element.querySelector('.mp-overlay-close')!.getBoundingClientRect();
    // The close button uses a 2px outline with a 3px offset.
    return button.left - 5 >= inner.left && button.right + 5 <= inner.right && button.top - 5 >= inner.top;
  });
  expect(focusFits).toBe(true);
  const last = popup.getByRole('button', { name: 'Last action' });
  await last.focus();
  await expect(last).toBeFocused();
  await expect
    .poll(() => popup.locator('.mp-popover-inner').evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});
