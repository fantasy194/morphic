import { expect, test, type Locator } from '@playwright/test';

async function alignment(group: Locator) {
  return group.evaluate((element) => {
    const selected = element.querySelector<HTMLElement>(
      '[role="radio"][aria-checked="true"], [role="tab"][aria-selected="true"]',
    );
    const surface = element.querySelector<SVGElement>('.mp-selection-surface');
    if (!selected || !surface) return null;
    const parentRect = element.getBoundingClientRect();
    const targetRect = selected.getBoundingClientRect();
    const scale = parentRect.width / element.offsetWidth;
    return {
      leftError:
        Number(surface.dataset.headLeft) -
        ((targetRect.left - parentRect.left) / scale + element.scrollLeft - element.clientLeft),
      widthError: Number(surface.dataset.headWidth) - targetRect.width / scale,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      moving: surface.dataset.moving,
    };
  });
}

async function expectAligned(group: Locator) {
  await expect
    .poll(async () => {
      const state = await alignment(group);
      return state ? Math.max(Math.abs(state.leftError), Math.abs(state.widthError)) : Infinity;
    })
    .toBeLessThan(1);
  await expect(group.locator('.mp-selection-surface')).toHaveAttribute('data-moving', 'false');
}

test('tabs and segmented control share a waisted, softly blurred surface', async ({ page }) => {
  await page.goto('/checks/selection.html');
  for (const [group, name] of [
    [page.getByRole('radiogroup', { name: 'Period', exact: true }), 'Full month'],
    [page.getByRole('tablist', { name: 'Editor' }), 'Preview'],
  ] as const) {
    const start = await alignment(group);
    expect(start?.scrollWidth).toBe(start?.clientWidth);
    const samples = await group.evaluate(async (element, label) => {
      const target = [...element.querySelectorAll<HTMLElement>('[role="radio"], [role="tab"]')].find(
        (item) => item.textContent?.trim() === label,
      )!;
      target.click();
      const frames: {
        moving: string | undefined;
        softness: number;
        filtered: boolean;
        path: string | null;
        head: number;
        tail: number;
      }[] = [];
      for (let i = 0; i < 40; i++) {
        await new Promise(requestAnimationFrame);
        const surface = element.querySelector<SVGElement>('.mp-selection-surface')!;
        frames.push({
          moving: surface.dataset.moving,
          softness: Number(surface.dataset.seamSoftness),
          filtered: Boolean(surface.querySelector('[data-mp-seam] use[filter]')),
          path: surface.querySelector('.mp-selection-body')?.getAttribute('d') ?? null,
          head: Number(surface.dataset.headLeft),
          tail: Number(surface.dataset.tailLeft),
        });
      }
      return frames;
    }, name);
    expect(samples.some((frame) => frame.moving === 'true' && frame.softness > 0.3 && frame.filtered)).toBe(
      true,
    );
    expect(
      samples.some((frame) => Math.abs(frame.head - frame.tail) > 3 && frame.path?.includes(' C ')),
    ).toBe(true);
    await expectAligned(group);
    const finish = await alignment(group);
    expect(finish?.scrollWidth).toBe(finish?.clientWidth);
    await expect(group.locator('.mp-selection-label').first()).toHaveCSS('filter', 'none');
  }
});

test('rapid reversal preserves continuity and ends at the committed selection', async ({ page }) => {
  await page.goto('/checks/selection.html');
  const group = page.getByRole('tablist', { name: 'Editor' });
  const width = (await group.boundingBox())!.width;
  const frames = await group.evaluate(async (element) => {
    const controls = [...element.querySelectorAll<HTMLElement>('[role="tab"]')];
    controls[2].click();
    const positions: number[] = [];
    for (let i = 0; i < 28; i++) {
      await new Promise(requestAnimationFrame);
      positions.push(Number(element.querySelector<HTMLElement>('.mp-selection-surface')!.dataset.headLeft));
      if (i === 4) controls[0].click();
    }
    return positions;
  });
  // A browser under load may deliver fewer frames. Detect a jump across most
  // of the bar while allowing an honestly elapsed spring step.
  expect(Math.max(...frames.slice(1).map((value, i) => Math.abs(value - frames[i])))).toBeLessThan(width / 2);
  await expect(group.getByRole('tab', { name: 'Edit' })).toHaveAttribute('aria-selected', 'true');
  await expectAligned(group);
});

test('controlled selection, disabled choices and native reset remain authoritative', async ({ page }) => {
  await page.goto('/checks/selection.html');
  const period = page.getByRole('radiogroup', { name: 'Period', exact: true });
  const refused = page.getByRole('radiogroup', { name: 'Refused' });
  const controlled = page.getByRole('radiogroup', { name: 'Controlled' });
  const external = page.getByRole('radiogroup', { name: 'External' });
  await period.getByRole('radio', { name: 'Full month' }).click();
  await expect(period.getByRole('radio', { name: 'Full month' })).toBeChecked();
  await expect
    .poll(() =>
      page.locator('#settings').evaluate((form) => new FormData(form as HTMLFormElement).get('period')),
    )
    .toBe('long');
  await refused.getByRole('radio', { name: 'Full month' }).click();
  await expect(refused.getByRole('radio', { name: 'Day' })).toBeChecked();
  await controlled.getByRole('radio', { name: 'Full month' }).click();
  await external.getByRole('radio', { name: 'Day' }).click();
  await expectAligned(refused);
  await period.getByRole('radio', { name: 'Disabled' }).evaluate((element: HTMLElement) => element.click());
  await expect(period.getByRole('radio', { name: 'Full month' })).toBeChecked();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(period.getByRole('radio', { name: 'Day' })).toBeChecked();
  await expect(controlled.getByRole('radio', { name: 'Full month' })).toBeChecked();
  await expect(external.getByRole('radio', { name: 'Full month' })).toBeChecked();
  await expect
    .poll(() =>
      page.locator('#settings').evaluate((form) => new FormData(form as HTMLFormElement).get('period')),
    )
    .toBe('short');
  await expectAligned(period);
  await expectAligned(controlled);
  await expectAligned(external);
});

test('scroll, resize and RTL keyboard navigation keep the surface aligned', async ({ page }) => {
  await page.goto('/checks/selection.html');
  await page.getByText('Advanced selection fixtures', { exact: true }).click();
  const segment = page.getByRole('radiogroup', { name: 'Scrollable choice' });
  const tabs = page.getByRole('tablist', { name: 'Scrollable tabs' });
  await expect
    .poll(async () => (await alignment(segment))!.scrollWidth > (await alignment(segment))!.clientWidth)
    .toBe(true);
  await segment.getByRole('radio', { name: 'Complete month' }).click();
  await tabs.getByRole('tab', { name: 'Long history' }).click();
  await expectAligned(segment);
  await expectAligned(tabs);
  await page.getByRole('button', { name: 'Resize selection fixtures' }).click();
  await expectAligned(segment);
  await expectAligned(tabs);

  const rtl = page.getByRole('radiogroup', { name: 'RTL choice' });
  const first = rtl.getByRole('radio', { name: 'First' });
  await first.focus();
  await first.press('ArrowLeft');
  await expect(rtl.getByRole('radio', { name: 'Last choice' })).toBeChecked();
  await expect(rtl.getByRole('radio', { name: 'Last choice' })).toBeFocused();
  await expect(rtl.getByRole('radio', { name: 'Last choice' })).toHaveCSS('outline-style', 'solid');
  await expectAligned(rtl);
  const rtlTabs = page.getByRole('tablist', { name: 'RTL tabs' });
  await rtlTabs.getByRole('tab', { name: 'First tab' }).focus();
  await rtlTabs.getByRole('tab', { name: 'First tab' }).press('ArrowLeft');
  await expect(rtlTabs.getByRole('tab', { name: 'Second tab' })).toHaveAttribute('aria-selected', 'true');
  await expectAligned(rtlTabs);
});

test('reduced motion snaps and a zero blur setting keeps the seam sharp', async ({ page }) => {
  await page.goto('/checks/selection.html');
  await page.getByText('Advanced selection fixtures', { exact: true }).click();
  const clear = page.getByRole('radiogroup', { name: 'Clear seam' });
  const iconBefore = await clear.getByTestId('selection-icon').boundingBox();
  const targetBefore = await clear.getByRole('radio', { name: 'Near' }).boundingBox();
  const frames = await clear.evaluate(async (element) => {
    element.querySelectorAll<HTMLElement>('[role="radio"]')[1].click();
    let moved = false;
    let seam = false;
    for (let i = 0; i < 15; i++) {
      await new Promise(requestAnimationFrame);
      const surface = element.querySelector<SVGElement>('.mp-selection-surface')!;
      moved ||= surface.dataset.moving === 'true';
      seam ||= Boolean(surface.querySelector('[data-mp-seam]'));
    }
    return { moved, seam };
  });
  expect(frames).toEqual({ moved: true, seam: false });
  await expect(clear.getByTestId('selection-icon')).toHaveCSS('filter', 'none');
  const iconAfter = await clear.getByTestId('selection-icon').boundingBox();
  const targetAfter = await clear.getByRole('radio', { name: 'Near' }).boundingBox();
  expect(iconAfter).toEqual(iconBefore);
  expect(targetAfter).toEqual(targetBefore);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const group = page.getByRole('radiogroup', { name: 'Period', exact: true });
  await group.getByRole('radio', { name: 'Full month' }).click();
  await expectAligned(group);
  await expect(group.locator('[data-mp-seam]')).toHaveCount(0);
  await page.evaluate(() => {
    document.documentElement.dataset.mpTheme = 'dark';
  });
  await group.getByRole('radio', { name: 'Day' }).click();
  await expectAligned(group);
});

test('the shared animation loop becomes idle after both selections settle', async ({ page }) => {
  await page.addInitScript(() => {
    const start = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    const pending = new Set<number>();
    window.requestAnimationFrame = (callback) => {
      const id = start((time) => {
        pending.delete(id);
        callback(time);
      });
      pending.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      pending.delete(id);
      cancel(id);
    };
    (window as unknown as { selectionFrames: () => number }).selectionFrames = () => pending.size;
  });
  await page.goto('/checks/selection.html');
  const segment = page.getByRole('radiogroup', { name: 'Period', exact: true });
  const tabs = page.getByRole('tablist', { name: 'Editor' });
  await segment.getByRole('radio', { name: 'Full month' }).click();
  await tabs.getByRole('tab', { name: 'Preview' }).click();
  await expectAligned(segment);
  await expectAligned(tabs);
  await expect
    .poll(
      () => page.evaluate(() => (window as unknown as { selectionFrames: () => number }).selectionFrames()),
      { timeout: 10_000 },
    )
    .toBe(0);
  await expect(segment.locator('[data-mp-seam]')).toHaveCount(0);
  await expect(tabs.locator('[data-mp-seam]')).toHaveCount(0);
});
