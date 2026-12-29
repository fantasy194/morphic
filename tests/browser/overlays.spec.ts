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

  test('portals inherit a scoped profile without setting document-wide styles', async ({ page }) => {
    await page.goto('/checks/overlays.html?superellipse=5');
    const surfaces = [
      ['Quick actions', '.mp-radial-caption'],
      ['More actions', '.mp-menu-popup'],
      ['More filters', '.mp-popover-surface'],
      ['Open settings', '.mp-dialog-popup .mp-overlay-close'],
    ];
    for (const [name, selector] of surfaces) {
      const button = page.getByRole('button', { name, exact: true });
      await button.focus();
      await page.keyboard.press('Enter');
      const element = page.locator(selector).first();
      await expect(element).toBeVisible();
      await expect(element).toHaveCSS('--mp-corner-scale', '0.4');
      const power = await element.evaluate((node) =>
        Number(getComputedStyle(node).getPropertyValue('--mp-corner-k')),
      );
      expect(2 ** power).toBeCloseTo(5, 5);
      await page.keyboard.press('Escape');
      await expect(element).toBeHidden();
    }
    await expect(page.locator('html')).toHaveCSS('--mp-corner-scale', '');
  });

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
    await expect(page.getByRole('option', { name: 'Standard', exact: true })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('option', { name: 'Compact', exact: true })).toBeFocused();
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
      title: { x: number; y: number; width: number; height: number };
      contentOpacity: number;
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
          const title = popup?.querySelector<HTMLElement>('.mp-overlay-title');
          const inner = popup?.querySelector<HTMLElement>('.mp-popover-inner');
          if (popup && surface && close && title && inner) {
            const box = (node: Element) => {
              const rect = node.getBoundingClientRect();
              return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
            };
            frames.push({
              surface: box(surface),
              popup: box(popup),
              trigger: box(element),
              close: box(close),
              title: box(title),
              contentOpacity: Number(getComputedStyle(inner).opacity),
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
            title: { x: number; y: number; width: number; height: number };
            contentOpacity: number;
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
    if (frame.contentOpacity > 0.3) {
      expect(frame.title.x).toBeGreaterThanOrEqual(frame.surface.x - 1);
      expect(frame.title.x + frame.title.width).toBeLessThanOrEqual(
        frame.surface.x + frame.surface.width + 1,
      );
    }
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

test('FAB branches fuse and retract completely without overlapping visible hit targets', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const trigger = page.getByRole('button', { name: 'Quick actions' });
  await trigger.scrollIntoViewIfNeeded();
  await trigger.evaluate((element) => {
    const frames: Array<{
      bridges: number;
      blurredBridges: number;
      blur: number;
      overlaps: number;
    }> = [];
    (window as unknown as { fabOpeningFrames: typeof frames }).fabOpeningFrames = frames;
    element.addEventListener(
      'click',
      () => {
        let attempts = 0;
        const sample = () => {
          const popup = document.querySelector<HTMLElement>('.mp-radial-popup');
          if (popup) {
            const root = element.getBoundingClientRect();
            const items = [...popup.querySelectorAll<HTMLElement>('.mp-radial-item')]
              .filter((item) => Number(getComputedStyle(item).opacity) > 0.001)
              .map((item) => item.getBoundingClientRect());
            const rectangles = [root, ...items];
            let overlaps = 0;
            for (let i = 0; i < rectangles.length; i++) {
              for (let j = i + 1; j < rectangles.length; j++) {
                const a = rectangles[i];
                const b = rectangles[j];
                if (
                  a.left < b.right - 0.25 &&
                  a.right > b.left + 0.25 &&
                  a.top < b.bottom - 0.25 &&
                  a.bottom > b.top + 0.25
                )
                  overlaps++;
              }
            }
            frames.push({
              bridges: popup.querySelectorAll('.mp-radial-solid path').length,
              blurredBridges: popup.querySelectorAll('.mp-radial-solid [data-mp-seam] path[filter]').length,
              blur: Number(popup.querySelector('feGaussianBlur')?.getAttribute('stdDeviation')),
              overlaps,
            });
          }
          if (frames.length < 30 && attempts++ < 300) requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      },
      { once: true },
    );
  });
  await trigger.click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { fabOpeningFrames: unknown[] }).fabOpeningFrames.length),
    )
    .toBeGreaterThanOrEqual(30);
  const opening = await page.evaluate(
    () =>
      (
        window as unknown as {
          fabOpeningFrames: Array<{
            bridges: number;
            blurredBridges: number;
            blur: number;
            overlaps: number;
          }>;
        }
      ).fabOpeningFrames,
  );
  expect(opening.some((frame) => frame.bridges > 0 && frame.blurredBridges > 0 && frame.blur > 0)).toBe(true);
  expect(opening.every((frame) => frame.overlaps === 0)).toBe(true);
  expect(opening.at(-1)?.bridges).toBe(0);

  await page.evaluate(() => {
    const frames: Array<{
      present: boolean;
      hidden?: boolean;
      inert?: boolean;
      bridges?: number;
      distance?: number;
    }> = [];
    (window as unknown as { fabClosingFrames: typeof frames }).fabClosingFrames = frames;
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') return;
        let attempts = 0;
        const sample = () => {
          const popup = document.querySelector<HTMLElement>('.mp-radial-popup');
          if (!popup) {
            frames.push({ present: false });
            return;
          }
          const circles = [...popup.querySelectorAll<SVGCircleElement>('.mp-radial-solid circle')];
          const source = circles[0];
          const distance = Math.max(
            0,
            ...circles
              .slice(1)
              .map((circle) =>
                Math.hypot(
                  Number(circle.getAttribute('cx')) - Number(source?.getAttribute('cx')),
                  Number(circle.getAttribute('cy')) - Number(source?.getAttribute('cy')),
                ),
              ),
          );
          frames.push({
            present: true,
            hidden: popup.getAttribute('aria-hidden') === 'true',
            inert: popup.hasAttribute('inert'),
            bridges: popup.querySelectorAll('.mp-radial-solid path').length,
            distance,
          });
          if (attempts++ < 300) requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      },
      { once: true, capture: true },
    );
  });
  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as { fabClosingFrames: Array<{ present: boolean }> }).fabClosingFrames.some(
          (frame) => !frame.present,
        ),
      ),
    )
    .toBe(true);
  const closing = await page.evaluate(
    () =>
      (
        window as unknown as {
          fabClosingFrames: Array<{
            present: boolean;
            hidden?: boolean;
            inert?: boolean;
            bridges?: number;
            distance?: number;
          }>;
        }
      ).fabClosingFrames,
  );
  const visibleExit = closing.filter((frame) => frame.present);
  expect(visibleExit.some((frame) => (frame.bridges ?? 0) > 0)).toBe(true);
  expect(visibleExit.every((frame) => frame.hidden && frame.inert)).toBe(true);
  // The final painted frame must show every disk back at the trigger's center.
  expect(visibleExit.at(-1)?.distance).toBeLessThan(0.25);
});

test('zero fusion blur keeps the fillet while disabling the soft layer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: 0 });
  await page.reload();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  await page.getByRole('button', { name: 'Unblurred actions' }).click();
  // Inspect the moving join while it still exists. Once the actions fan
  // out, a settled menu correctly has no fillet left to inspect.
  await page.clock.runFor(144);
  const popup = page.locator('.mp-radial-popup');
  await expect(popup.locator('.mp-radial-solid [data-mp-seam]')).toHaveCount(0);
  await expect(popup.locator('filter')).toHaveCount(0);
  expect(await popup.locator('.mp-radial-solid path').count()).toBeGreaterThan(0);
  await page.clock.runFor(1600);
  await expect(popup.locator('.mp-radial-solid path')).toHaveCount(0);
  await expect(page.getByRole('menuitem', { name: 'First' })).toBeVisible();
});

test('a large fillet radius still releases branches on a narrow viewport', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 180, height: 568 });
  await page.clock.install({ time: 0 });
  await page.reload();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  const trigger = page.getByRole('button', { name: 'Soft narrow actions' });
  await trigger.evaluate((element) => {
    element.closest('section')!.style.justifyItems = 'center';
  });
  await trigger.click();
  const popup = page.locator('.mp-radial-popup');
  await page.clock.runFor(144);
  await expect(popup).toBeVisible();
  const sigmas = await popup
    .locator('feGaussianBlur')
    .evaluateAll((items) => items.map((item) => Number(item.getAttribute('stdDeviation'))));
  expect(sigmas.length).toBeGreaterThan(0);
  expect(sigmas.every((sigma) => sigma >= 1.6 && sigma <= 4.6)).toBe(true);
  await page.clock.runFor(1600);
  await expect(popup.locator('filter')).toHaveCount(0);
  const alpha = page.getByRole('menuitem', { name: 'Alpha' });
  const beta = page.getByRole('menuitem', { name: 'Beta' });
  await expect.poll(() => alpha.evaluate((element) => getComputedStyle(element).pointerEvents)).toBe('auto');
  await expect.poll(() => beta.evaluate((element) => getComputedStyle(element).pointerEvents)).toBe('auto');
  await expect(popup.locator('.mp-radial-solid path')).toHaveCount(0);
  for (const item of [alpha, beta]) {
    const box = await item.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(180);
  }
});

test('popover has a continuous solid outline and keeps text unfiltered in both themes', async ({ page }) => {
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => document.documentElement.setAttribute('data-mp-theme', value), theme);
    const trigger = page.getByRole('button', { name: 'More filters' });
    await trigger.click();
    const popup = page.getByRole('dialog', { name: 'Filters' });
    const outline = popup.locator('.mp-popover-outline__line');
    await expect(outline).toBeVisible();
    await expect(outline).toHaveCSS('stroke-width', '1px');
    await expect(popup.locator('.mp-popover-outline__fill')).toBeVisible();
    await expect(popup.locator('filter')).toHaveCount(0);
    const appearance = await popup.evaluate((element) => {
      const surface = getComputedStyle(element.querySelector('.mp-popover-surface')!);
      const inner = getComputedStyle(element.querySelector('.mp-popover-inner')!);
      const fill = getComputedStyle(element.querySelector('.mp-popover-outline__fill')!);
      const line = getComputedStyle(element.querySelector('.mp-popover-outline__line')!);
      return {
        fill: fill.fill,
        stroke: line.stroke,
        border: surface.borderTopWidth,
        shadow: surface.boxShadow,
        textFilter: inner.filter,
      };
    });
    expect(appearance.fill).toBe(
      await trigger.evaluate((element) => getComputedStyle(element).backgroundColor),
    );
    expect(appearance.stroke).not.toBe('none');
    expect(appearance).toMatchObject({ border: '0px', shadow: 'none', textFilter: 'none' });
    await page.keyboard.press('Escape');
    await expect(popup).not.toBeVisible();
  }
  await page.getByRole('button', { name: 'Unblurred panel' }).click();
  const unblurred = page.getByRole('dialog', { name: 'Quiet panel' });
  await expect(unblurred.locator('.mp-popover-outline__line')).toBeVisible();
  await expect(unblurred.locator('.mp-popover-outline__line')).toHaveCSS('stroke-width', '1px');
  await expect(unblurred.locator('filter')).toHaveCount(0);
});

test('keyboard captions avoid the trigger and all action targets', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 320, height: 568 });
  const trigger = page.getByRole('button', { name: 'Quick actions' });
  await trigger.evaluate((element) => {
    element.closest('section')!.style.justifyItems = 'center';
  });
  await trigger.focus();
  await page.keyboard.press('Enter');
  for (const [index, name] of ['Note', 'Image', 'Link'].entries()) {
    if (index) await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitem', { name })).toBeFocused();
    const caption = page.locator('.mp-radial-caption');
    await expect(caption).toHaveText(name);
    await expect(caption).toBeVisible();
    const geometry = await page.evaluate(() => {
      const tooltip = document.querySelector<HTMLElement>('.mp-radial-caption')!.getBoundingClientRect();
      const targets = [
        ...document.querySelectorAll<HTMLElement>(
          '.mp-radial-trigger[aria-expanded="true"], .mp-radial-item',
        ),
      ].map((item) => item.getBoundingClientRect());
      return {
        inside:
          tooltip.left >= 0 &&
          tooltip.top >= 0 &&
          tooltip.right <= innerWidth &&
          tooltip.bottom <= innerHeight,
        overlaps: targets.some(
          (rect) =>
            tooltip.left < rect.right &&
            tooltip.right > rect.left &&
            tooltip.top < rect.bottom &&
            tooltip.bottom > rect.top,
        ),
      };
    });
    expect(geometry).toEqual({ inside: true, overlaps: false });
  }
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('an outside click retains focus and a cramped viewport uses the labelled list', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const trigger = page.getByRole('button', { name: 'Quick actions' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitem', { name: 'Note' })).toBeFocused();
  const outside = page.getByRole('textbox', { name: 'Outside target' });
  await outside.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.mp-radial-popup')).toHaveCount(0);
  await expect(outside).toBeFocused();

  await page.setViewportSize({ width: 240, height: 568 });
  await trigger.evaluate((element) => {
    element.closest('section')!.style.justifyItems = 'center';
  });
  await trigger.click();
  await expect(page.locator('.mp-menu-popup')).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Note' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Unavailable' })).toHaveAttribute('aria-disabled', 'true');
});

test('FAB can reopen during retraction and settle without a stale unmount', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const trigger = page.getByRole('button', { name: 'Quick actions' });
  const rotation = () =>
    trigger.locator('.mp-plus-icon').evaluate((element) => {
      const match = (element as HTMLElement).style.transform.match(/rotate\(([-.\d]+)deg\)/);
      return Number(match?.[1] ?? 0);
    });
  await trigger.click();
  await expect.poll(rotation).toBeCloseTo(45, 0);
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(rotation).toBeLessThan(42);
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(rotation).toBeCloseTo(45, 0);
  await expect(page.locator('.mp-radial-popup')).toHaveCount(1);
  await expect(page.getByRole('menuitem', { name: 'Note' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.mp-radial-popup')).toHaveCount(0);
});

test.describe('FAB touch input', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });

  test('a touch opens the fan and selects an enabled action', async ({ page }) => {
    const trigger = page.getByRole('button', { name: 'Quick actions' });
    await trigger.tap();
    const note = page.getByRole('menuitem', { name: 'Note' });
    await expect.poll(() => note.evaluate((element) => getComputedStyle(element).pointerEvents)).toBe('auto');
    await expect(page.getByRole('menuitem', { name: 'Unavailable' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    // A locator tap may scroll a still-moving item into a different quadrant
    // between touchstart and click. Tap the visible disk in viewport space.
    const center = await note.evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    });
    expect(
      await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.closest('[role=menuitem]')?.getAttribute('aria-label'),
        center,
      ),
    ).toBe('Note');
    await page.touchscreen.tap(center.x, center.y);
    await expect(page.getByTestId('selection')).toHaveText('note');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});
