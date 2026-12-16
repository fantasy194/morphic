import { expect, test, type Locator } from '@playwright/test';

// Leave time for slow page loads without racing a second clock read across the browser boundary.
const clockStart = new Date('2026-01-01T00:00:00Z');
const settled = new Date(+clockStart + 60_000);

async function alignment(group: Locator) {
  return group.evaluate((element) => {
    const selected = element.querySelector<HTMLElement>(
      '[role="radio"][aria-checked="true"], [role="tab"][aria-selected="true"]',
    );
    const surface = element.querySelector<SVGElement>('.mp-selection-surface');
    if (!selected || !surface) return null;
    const parentRect = element.getBoundingClientRect();
    const targetRect = selected.getBoundingClientRect();
    const scale = parentRect.width / (element as HTMLElement).offsetWidth;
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

async function expectVisibleKeyboardContact(choice: Locator) {
  await expect(choice).toBeFocused();
  await expect.poll(() => choice.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
  await expect
    .poll(() => choice.evaluate((element) => Number(getComputedStyle(element, '::before').opacity)))
    .toBeGreaterThan(0.1);
  const contact = await choice.evaluate((element) => ({
    clip: getComputedStyle(element, '::before').clipPath,
    color: getComputedStyle(element, '::before').backgroundColor,
    underline: getComputedStyle(element, '::after').content,
  }));
  expect(contact.clip).toMatch(/^path\(/);
  expect(contact.color).not.toBe('rgba(0, 0, 0, 0)');
  expect(contact.underline).toMatch(/^(none|normal)$/);
  await expect(choice.locator('.mp-selection-label')).toHaveCSS('filter', 'none');
}

test('the two selection tracks and their highlights keep parallel superellipse ends', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [name, role] of [
    ['SegmentedControl', 'radio'],
    ['GooeyTabs', 'tab'],
  ] as const) {
    await page.goto('/#/components/' + name);
    const rail = page.locator('.preview .mp-segments, .preview .mp-tab-list');
    await expect(rail).toHaveCSS('clip-path', /^path\(/);
    for (const end of [0, 2]) {
      await rail.getByRole(role).nth(end).click();
      await expectAligned(rail);
      const readings = await rail.evaluate((group, end) => {
        const body = group.querySelector<SVGPathElement>('.mp-selection-body')!;
        const track = group.getBoundingClientRect();
        const box = body.getBoundingClientRect();
        const outline = body.cloneNode(false) as SVGPathElement;
        outline.setAttribute('d', group.style.getPropertyValue('--mp-selection-clip').slice(6, -2));
        // Project both contours on the normal at the diagonal of a cubic
        // superellipse. An ordinary capsule with the same box fails here.
        const b = track.height / 2;
        const a = b * 1.25;
        const support = (path: SVGPathElement, left: number, top: number) => {
          const length = path.getTotalLength();
          let closest = Infinity;
          for (let i = 0; i <= 320; i++) {
            const p = path.getPointAtLength((length * i) / 320);
            const x = end === 0 ? left + p.x : track.width - left - p.x;
            closest = Math.min(closest, (x * b + (top + p.y) * a) / Math.hypot(a, b));
          }
          return closest;
        };
        const outside = support(outline, 0, 0);
        return {
          curveError: outside - (2 * a * b * (1 - Math.cbrt(0.5))) / Math.hypot(a, b),
          gap: support(body, box.left - track.left, box.top - track.top) - outside,
          edge: end === 0 ? box.left - track.left : track.right - box.right,
          top: box.top - track.top,
          bottom: track.bottom - box.bottom,
        };
      }, end);
      expect(Math.abs(readings.curveError)).toBeLessThan(0.15);
      for (const gap of [readings.gap, readings.edge, readings.top, readings.bottom]) {
        expect(Math.abs(gap - 4)).toBeLessThan(0.2);
      }
    }
  }
});

test('both selections expand, glide and contract as one solid surface', async ({ page }) => {
  await page.clock.install({ time: clockStart });
  await page.goto('/checks/selection.html');
  await page.clock.pauseAt(settled);
  for (const [group, name] of [
    [page.getByRole('radiogroup', { name: 'Period', exact: true }), 'Full month'],
    [page.getByRole('tablist', { name: 'Editor' }), 'Preview'],
  ] as const) {
    const start = await alignment(group);
    expect(start?.scrollWidth).toBe(start?.clientWidth);
    const original = await group.locator('.mp-selection-surface').evaluate((surface: SVGElement) => ({
      left: Number(surface.dataset.headLeft),
      height: Number(surface.dataset.bodyHeight),
    }));
    await group.getByText(name, { exact: true }).evaluate((element: HTMLElement) => element.click());
    const samples = [];
    for (let i = 0; i < 52; i++) {
      await page.clock.runFor(16);
      samples.push(
        await group.locator('.mp-selection-surface').evaluate((surface: SVGElement) => ({
          phase: surface.dataset.phase,
          swell: Number(surface.dataset.swell),
          head: Number(surface.dataset.headLeft),
          baseWidth: Number(surface.dataset.headWidth),
          width: Number(surface.dataset.bodyWidth),
          height: Number(surface.dataset.bodyHeight),
          count: surface.querySelectorAll('path').length,
          filtered: Boolean(surface.querySelector('filter,mask,[filter],[mask]')),
          scrollWidth: surface.closest<HTMLElement>('.mp-segments, .mp-tab-list')?.scrollWidth,
        })),
      );
    }
    const expand = samples.findIndex(
      (frame) => frame.phase === 'expand' && frame.swell > 0.15 && Math.abs(frame.head - original.left) < 0.5,
    );
    const travel = samples.findIndex(
      (frame) => frame.phase === 'travel' && Math.abs(frame.head - original.left) > 2,
    );
    const contract = samples.findIndex((frame) => frame.phase === 'contract' && frame.swell < 0.8);
    expect(expand).toBeGreaterThanOrEqual(0);
    expect(travel).toBeGreaterThan(expand);
    expect(contract).toBeGreaterThan(travel);
    expect(samples.every((frame) => frame.count === 1 && !frame.filtered)).toBe(true);
    expect(samples.every((frame) => frame.scrollWidth === start?.scrollWidth)).toBe(true);
    expect(Math.max(...samples.map((frame) => frame.width / frame.baseWidth))).toBeLessThanOrEqual(1.121);
    expect(Math.max(...samples.map((frame) => frame.height / original.height))).toBeLessThanOrEqual(1.141);
    await expectAligned(group);
    const finish = await alignment(group);
    expect(finish?.scrollWidth).toBe(finish?.clientWidth);
    await expect(group.locator('.mp-selection-label').first()).toHaveCSS('filter', 'none');
  }
});
test('the slow switch scales expansion and travel together', async ({ page }) => {
  await page.clock.install({ time: clockStart });
  await page.goto('/#/components/GooeyTabs');
  const group = page.getByRole('tablist', { name: 'Library' });
  const surface = group.locator('.mp-selection-surface');
  await expect(surface).toHaveCount(1);
  await page.clock.pauseAt(settled);
  const position = () => surface.evaluate((element: SVGElement) => Number(element.dataset.headLeft));
  const origin = await position();
  await group.getByRole('tab', { name: 'Recent' }).evaluate((element: HTMLElement) => element.click());
  await page.clock.runFor(240);
  const fastDistance = Math.abs((await position()) - origin);
  await page.clock.runFor(1200);
  await group.getByRole('tab', { name: 'All' }).evaluate((element: HTMLElement) => element.click());
  await page.clock.runFor(1200);
  await page.getByRole('switch', { name: 'Slow motion' }).evaluate((element: HTMLElement) => element.click());
  const slowOrigin = await position();
  await group.getByRole('tab', { name: 'Recent' }).evaluate((element: HTMLElement) => element.click());
  await page.clock.runFor(240);
  const slowDistance = Math.abs((await position()) - slowOrigin);
  expect(fastDistance).toBeGreaterThan(20);
  expect(slowDistance).toBeLessThan(fastDistance * 0.65);
  await expect(surface).toHaveAttribute('data-moving', 'true');
});

test('rapid reversal preserves spring velocity and ends at the committed selection', async ({ page }) => {
  await page.clock.install({ time: clockStart });
  await page.goto('/checks/selection.html');
  const group = page.getByRole('tablist', { name: 'Editor' });
  const surface = group.locator('.mp-selection-surface');
  await expect(surface).toHaveCount(1);
  await page.clock.pauseAt(settled);
  await group.getByRole('tab', { name: 'Preview' }).evaluate((element: HTMLElement) => element.click());
  await page.clock.runFor(112);
  const before = await surface.evaluate((element: SVGElement) => ({
    left: Number(element.dataset.headLeft),
    velocity: Number(element.dataset.velocity),
  }));
  await group.getByRole('tab', { name: 'Edit' }).evaluate((element: HTMLElement) => element.click());
  await page.clock.runFor(16);
  const after = await surface.evaluate((element: SVGElement) => ({
    left: Number(element.dataset.headLeft),
    velocity: Number(element.dataset.velocity),
  }));
  expect(before.velocity).toBeGreaterThan(0);
  expect(after.velocity).toBeGreaterThan(0);
  expect(after.left).toBeGreaterThanOrEqual(before.left);
  await page.clock.runFor(1200);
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

test('releasing a pointer away from an option does not select it', async ({ page }) => {
  await page.goto('/checks/selection.html');
  const group = page.getByRole('radiogroup', { name: 'Period', exact: true });
  const target = await group.getByRole('radio', { name: 'Full month' }).boundingBox();
  expect(target).not.toBeNull();
  await page.mouse.move(target!.x + target!.width / 2, target!.y + target!.height / 2);
  await page.mouse.down();
  await page.mouse.move(target!.x + target!.width + 40, target!.y + target!.height + 40);
  await page.mouse.up();
  await expect(group.getByRole('radio', { name: 'Day' })).toBeChecked();
  await expect(group.locator('.mp-selection-surface')).toHaveAttribute('data-moving', 'false');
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
  const focusedChoice = rtl.getByRole('radio', { name: 'Last choice' });
  await expect(focusedChoice).toHaveCSS('outline-style', 'none');
  await expectAligned(rtl);
  await expectVisibleKeyboardContact(focusedChoice);
  const rtlTabs = page.getByRole('tablist', { name: 'RTL tabs' });
  await rtlTabs.getByRole('tab', { name: 'First tab' }).focus();
  await rtlTabs.getByRole('tab', { name: 'First tab' }).press('ArrowLeft');
  await expect(rtlTabs.getByRole('tab', { name: 'Second tab' })).toHaveAttribute('aria-selected', 'true');
  await expectAligned(rtlTabs);
  await expectVisibleKeyboardContact(rtlTabs.getByRole('tab', { name: 'Second tab' }));
});

test('manual tabs show focus without selecting and reveal it after the single surface arrives', async ({
  page,
}) => {
  await page.clock.install({ time: clockStart });
  await page.goto('/checks/selection.html');
  await page.clock.pauseAt(settled);
  const group = page.getByRole('tablist', { name: 'Editor' });
  const first = group.getByRole('tab', { name: 'Edit' });
  const unavailable = group.getByRole('tab', { name: 'Unavailable' });
  const preview = group.getByRole('tab', { name: 'Preview' });
  const surface = group.locator('.mp-selection-surface');
  await first.focus();
  await first.press('ArrowRight');
  await expect(unavailable).toBeFocused();
  await expect(unavailable).toHaveAttribute('aria-disabled', 'true');
  await page.clock.runFor(300);
  await expectVisibleKeyboardContact(unavailable);
  await unavailable.press('Space');
  await expect(first).toHaveAttribute('aria-selected', 'true');
  await expect(surface).toHaveAttribute('data-moving', 'false');
  await unavailable.press('ArrowRight');
  await expect(preview).toBeFocused();
  await expect(first).toHaveAttribute('aria-selected', 'true');
  await expect(preview).toHaveAttribute('aria-selected', 'false');
  await page.clock.runFor(300);
  await expectVisibleKeyboardContact(preview);
  await expect(surface).toHaveAttribute('data-moving', 'false');

  await preview.press('Space');
  await expect(preview).toHaveAttribute('aria-selected', 'true');
  await page.clock.runFor(16);
  await expect(surface).toHaveAttribute('data-moving', 'true');
  expect(await preview.evaluate((element) => getComputedStyle(element, '::before').opacity)).toBe('0');
  await expect(surface.locator('path')).toHaveCount(1);
  await expect(surface.locator('filter,mask,[filter],[mask]')).toHaveCount(0);
  await page.clock.runFor(1600);
  await expectAligned(group);
  await page.clock.runFor(300);
  await expectVisibleKeyboardContact(preview);

  const targetBounds = await preview.boundingBox();
  const labelBounds = await preview.locator('.mp-selection-label').boundingBox();
  await page.keyboard.down('Space');
  await expect(preview).toHaveAttribute('data-mp-feedback-pressed', '');
  await page.clock.runFor(300);
  expect(await preview.boundingBox()).toEqual(targetBounds);
  expect(await preview.locator('.mp-selection-label').boundingBox()).toEqual(labelBounds);
  await expect
    .poll(() => preview.evaluate((element) => Number(getComputedStyle(element, '::before').opacity)))
    .toBeGreaterThan(0.15);
  await page.keyboard.up('Space');
  await expect(preview).not.toHaveAttribute('data-mp-feedback-pressed');
});

test('forced colors provide a visible keyboard outline when the contact fill is hidden', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.goto('/checks/selection.html');
  const choices = [
    page.getByRole('radiogroup', { name: 'Period', exact: true }).getByRole('radio', { name: 'Day' }),
    page.getByRole('tablist', { name: 'Editor' }).getByRole('tab', { name: 'Edit' }),
  ];
  for (const choice of choices) {
    await choice.focus();
    await expect(choice).toBeFocused();
    expect(await choice.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
    await expect(choice).toHaveCSS('outline-style', 'solid');
    expect(
      parseFloat(await choice.evaluate((element) => getComputedStyle(element).outlineWidth)),
    ).toBeGreaterThanOrEqual(2);
    expect(await choice.evaluate((element) => getComputedStyle(element, '::before').display)).toBe('none');
    expect(await choice.evaluate((element) => getComputedStyle(element, '::after').content)).toMatch(
      /^(none|normal)$/,
    );
  }
});

test('reduced motion snaps and selection icons and targets stay fixed', async ({ page }) => {
  await page.goto('/checks/selection.html');
  await page.getByText('Advanced selection fixtures', { exact: true }).click();
  const clear = page.getByRole('radiogroup', { name: 'Clear seam' });
  const iconBefore = await clear.getByTestId('selection-icon').boundingBox();
  const targetBefore = await clear.getByRole('radio', { name: 'Near' }).boundingBox();
  const frames = await clear.evaluate(async (element) => {
    element.querySelectorAll<HTMLElement>('[role="radio"]')[1].click();
    let moved = false;
    let filtered = false;
    for (let i = 0; i < 15; i++) {
      await new Promise(requestAnimationFrame);
      const surface = element.querySelector<SVGElement>('.mp-selection-surface')!;
      moved ||= surface.dataset.moving === 'true';
      filtered ||= Boolean(surface.querySelector('filter,mask,[filter],[mask]'));
    }
    return { moved, filtered };
  });
  expect(frames).toEqual({ moved: true, filtered: false });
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

test('changing a radio presentation preserves the focused node and form value', async ({ page }) => {
  await page.goto('/checks/selection.html?presentation');
  const group = page.getByRole('radiogroup', { name: 'Period' });
  const selected = group.getByRole('radio', { name: 'Full month' });
  const form = page.locator('#presentation');
  await group.getByRole('radio', { name: 'Day' }).press('ArrowRight');
  await expect(selected).toBeFocused();
  const original = await selected.elementHandle();
  for (const segmented of [true, false]) {
    await page.getByRole('button', { name: 'Change presentation' }).evaluate((el: HTMLElement) => el.click());
    await expect(group.locator('.mp-segment')).toHaveCount(segmented ? 3 : 0);
    await expect(selected).toBeFocused();
    await expect(selected).toBeChecked();
    expect(await selected.evaluate((el, before) => el === before, original)).toBe(true);
    expect(await form.evaluate((el) => new FormData(el as HTMLFormElement).getAll('period'))).toEqual([
      'long',
    ]);
  }
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(group.getByRole('radio', { name: 'Day' })).toBeChecked();
});
