import { expect, test, type Locator, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

const clockStart = new Date('2026-01-01T12:00:00Z');

async function visit(page: Page, clock = false) {
  if (clock) await page.clock.install({ time: clockStart });
  const response = await page.goto('/checks/toast.html');
  expect(response?.ok()).toBe(true);
  // Navigation may take more than one second on a busy browser. Pause
  // relative to the page clock before starting any notification timer.
  if (clock) await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
}

async function shape(section: Locator) {
  return section.locator('.mp-source-toast-art').evaluate((svg) => {
    const leading = svg.querySelector<SVGCircleElement>('.mp-source-toast-leading')!;
    const origin = svg.querySelector<SVGCircleElement>('.mp-source-toast-origin')!;
    const text = sectionText(svg);
    const button = svg.parentElement!.querySelector<HTMLButtonElement>('.mp-source-toast-button')!;
    const box = button.getBoundingClientRect();
    return {
      leading: Number(leading.getAttribute('cx')),
      origin: Number(origin.getAttribute('cx')),
      radius: Number(leading.getAttribute('r')),
      filter: svg.querySelector('[data-mp-seam] path[data-mp-bridge]')?.getAttribute('filter') ?? null,
      arc: svg.querySelector('[data-mp-bridge]')?.getAttribute('d'),
      seam: Boolean(svg.querySelector('[data-mp-seam]')),
      titleOpacity: text.title,
      descriptionOpacity: text.description,
      button: { x: box.x, y: box.y, width: box.width, height: box.height },
    };
    function sectionText(element: Element) {
      const root = element.parentElement!;
      const title = root.querySelector<HTMLElement>('.mp-source-toast-title')!;
      const description = root.querySelector<HTMLElement>('.mp-source-toast-description');
      return {
        title: Number(getComputedStyle(title).opacity),
        description: description ? Number(getComputedStyle(description).opacity) : 0,
      };
    }
  });
}

async function wave(section: Locator) {
  return section.locator('.mp-source-toast-art').evaluate((svg) => {
    const path = svg.querySelector<SVGPathElement>('[data-mp-wave]');
    if (!path) return null;
    const bounds = path.getBBox();
    return {
      d: path.getAttribute('d'),
      top: bounds.y,
      bottom: bounds.y + bounds.height,
      width: bounds.width,
    };
  });
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('source and host control the same notification without changing focus or inventing state', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page);
  const section = page.getByRole('region', { name: 'Manual notification' });
  const trigger = section.locator('.mp-source-toast-button');
  const status = section.locator('.mp-source-toast-sr');
  await expect(trigger).toHaveAccessibleName('Manual source');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(status).toBeEmpty();

  await trigger.focus();
  await expect(trigger).toHaveCSS('outline-style', 'none');
  const markerInk = () => trigger.evaluate((node) => getComputedStyle(node, '::after').backgroundColor);
  expect(await trigger.evaluate((node) => getComputedStyle(node, '::after').height)).toBe('4px');
  expect(await markerInk()).toBe('rgb(255, 255, 255)');
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAccessibleName('Dismiss manual');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(trigger).toBeFocused();
  expect(await markerInk()).toBe('rgb(255, 255, 255)');
  await expect(status).toHaveText('Scheduled reminder. Stand-up starts at 10:30');
  await expect(page.getByTestId('manual-event')).toHaveText('true:trigger');
  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
  await expect(status).toBeEmpty();
  await expect(page.getByTestId('manual-event')).toHaveText('false:escape');

  await page.getByRole('button', { name: 'Open confirmed notification' }).click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByTestId('manual-event')).toHaveText('false:escape');
  await page.getByRole('button', { name: 'Open confirmed notification' }).click();
  await page.getByRole('button', { name: 'Close from host' }).click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(status).toBeEmpty();

  const refused = page.getByRole('region', { name: 'Controlled refusal' });
  await refused.getByRole('button', { name: 'Refused source' }).click();
  await expect(page.getByTestId('refused')).toHaveText('1');
  await expect(refused.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
  await expect(refused.locator('.mp-source-toast-sr')).toBeEmpty();

  const uncontrolled = page.getByRole('region', { name: 'Uncontrolled notification' });
  await uncontrolled.getByRole('button', { name: 'Uncontrolled source' }).click();
  await expect(uncontrolled.locator('.mp-source-toast-sr')).toHaveText('Welcome. A local example');
  await uncontrolled.getByRole('button', { name: 'Dismiss uncontrolled' }).click();
  await expect(uncontrolled.locator('.mp-source-toast-sr')).toBeEmpty();
});

test('the surface grows from and returns to the fixed source and can reverse mid-flight', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, true);
  const section = page.getByRole('region', { name: 'Manual notification' });
  const trigger = section.locator('.mp-source-toast-button');
  const initial = await shape(section);
  expect(initial.leading).toBe(initial.origin);
  expect(initial.radius).toBe(22);
  expect(initial.button.width).toBe(44);
  expect(initial.button.height).toBe(44);

  await trigger.click();
  await page.clock.runFor(80);
  const during = await shape(section);
  expect(during.leading).toBeLessThan(during.origin);
  expect(during.radius).toBeGreaterThan(22);
  expect(during.radius).toBeLessThan(32);
  expect(during.filter).toContain('url(');
  expect(during.seam).toBe(true);
  expect(during.arc?.match(/ A/g)).toHaveLength(2);
  expect(during.button).toEqual(initial.button);
  expect(during.titleOpacity).toBeGreaterThanOrEqual(during.descriptionOpacity);
  expect(await trigger.evaluate((element) => getComputedStyle(element).filter)).toBe('none');
  expect(
    await section.locator('.mp-source-toast-content').evaluate((element) => getComputedStyle(element).filter),
  ).toBe('none');

  await page.clock.runFor(32);
  const titleFirst = await shape(section);
  expect(titleFirst.titleOpacity).toBeGreaterThan(0);
  expect(titleFirst.descriptionOpacity).toBe(0);
  await trigger.click();
  const closingStart = await shape(section);
  expect(closingStart.leading).toBeCloseTo(titleFirst.leading, 3);
  await page.clock.runFor(32);
  const interrupted = await shape(section);
  await trigger.click();
  const reopeningStart = await shape(section);
  expect(reopeningStart.leading).toBeCloseTo(interrupted.leading, 3);
  await page.clock.runFor(1000);
  const full = await shape(section);
  expect(full.leading).toBeLessThan(full.origin - 200);
  expect(full.radius).toBe(32);
  expect(full.seam).toBe(false);
  expect(full.button).toEqual(initial.button);
  expect(full.titleOpacity).toBe(1);
  expect(full.descriptionOpacity).toBe(1);

  await trigger.click();
  await page.clock.runFor(1000);
  const closed = await shape(section);
  expect(closed.leading).toBeCloseTo(closed.origin, 1);
  expect(closed.radius).toBeCloseTo(22, 1);
  expect(closed.button).toEqual(initial.button);
});

test('timed notifications preserve remaining time while hovered or focused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, true);
  const section = page.getByRole('region', { name: 'Timed notification' });
  const trigger = section.locator('.mp-source-toast-button');
  const send = page.getByRole('button', { name: 'Send timed notification' });
  await send.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.clock.runFor(400);
  const bounds = await trigger.boundingBox();
  if (!bounds) throw new Error('Timed notification is not measurable');
  const surface = await section.locator('.mp-source-toast').boundingBox();
  if (!surface) throw new Error('Timed surface is not measurable');
  await page.mouse.move(surface.x + 20, bounds.y + bounds.height / 2);
  await page.clock.runFor(4000);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');

  await page.mouse.move(1, 1);
  await page.clock.runFor(200);
  await trigger.focus();
  await page.clock.runFor(4000);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await send.focus();
  await page.clock.runFor(300);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.clock.runFor(200);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByTestId('timed-event')).toHaveText('timeout');
});

test('a new notification restarts its own timeout without remounting the source', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, true);
  const section = page.getByRole('region', { name: 'Timed notification' });
  const trigger = section.locator('.mp-source-toast-button');
  const send = page.getByRole('button', { name: 'Send timed notification' });
  await send.click();
  await page.clock.runFor(700);
  await send.click();
  await page.clock.runFor(700);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.clock.runFor(400);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('successive confirmed notifications move the capsule and can be interrupted without moving controls', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, true);
  const section = page.getByRole('region', { name: 'Manual notification' });
  const trigger = section.locator('.mp-source-toast-button');
  const create = page.getByRole('button', { name: 'Open confirmed notification' });
  await create.click();
  await page.clock.runFor(1200);
  await expect(section.locator('[data-mp-wave]')).toHaveCount(0);
  await trigger.focus();
  const before = await shape(section);
  const textBefore = await section.locator('.mp-source-toast-content').boundingBox();

  // An accepted event while already open must produce a second visible wave.
  // Calling the host action preserves keyboard focus on the source.
  await create.evaluate((element: HTMLButtonElement) => element.click());
  await page.clock.runFor(96);
  const first = await wave(section);
  expect(first).not.toBeNull();
  expect(first!.top).toBeLessThan(7);
  expect(first!.top).toBeGreaterThanOrEqual(2);
  expect(first!.bottom).toBeLessThanOrEqual(78);
  expect(first!.width).toBeGreaterThan(200);
  await expect(section.locator('.mp-ripple')).toHaveAttribute('aria-hidden', 'true');
  await expect(trigger).toBeFocused();
  expect((await shape(section)).button).toEqual(before.button);
  expect(await section.locator('.mp-source-toast-content').boundingBox()).toEqual(textBefore);

  // A rapid new event adds a new impulse to the current contour without
  // replacing it with a flat rectangle for a frame.
  await create.evaluate((element: HTMLButtonElement) => element.click());
  const retargeted = await wave(section);
  expect(retargeted?.d).toBe(first!.d);
  await page.clock.runFor(64);
  const second = await wave(section);
  expect(second?.d).not.toBe(first!.d);
  expect(second!.top).toBeGreaterThanOrEqual(2);
  expect(second!.bottom).toBeLessThanOrEqual(78);
  await expect(trigger).toBeFocused();
  expect((await shape(section)).button).toEqual(before.button);
  expect(await section.locator('.mp-source-toast-content').boundingBox()).toEqual(textBefore);

  // Closing while the jelly is still moving preserves its current contour.
  await trigger.press('Space');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect((await wave(section))?.d).toBe(second?.d);
  await page.clock.runFor(1200);
  expect(await wave(section)).toBeNull();
  await expect(section.locator('.mp-ripple')).toHaveCount(0);
  const closed = await shape(section);
  expect(closed.leading).toBeCloseTo(closed.origin, 1);
});

test('unkeyed notifications animate when the actual title or description changes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, true);
  const section = page.getByRole('region', { name: 'Unkeyed notification' });
  await section.getByRole('button', { name: 'Unkeyed source' }).click();
  await page.clock.runFor(1200);
  const status = section.locator('.mp-source-toast-sr');
  await expect(status).toHaveText('Message 0. Detail 0');
  await page
    .getByRole('button', { name: 'Update unkeyed title' })
    .evaluate((element: HTMLButtonElement) => element.click());
  await page.clock.runFor(96);
  await expect(status).toHaveText('Message 1. Detail 0');
  expect(await wave(section)).not.toBeNull();
  await expect(section.locator('.mp-ripple')).toHaveCount(0);
  await page.clock.runFor(1200);
  expect(await wave(section)).toBeNull();
  await page
    .getByRole('button', { name: 'Update unkeyed detail' })
    .evaluate((element: HTMLButtonElement) => element.click());
  await page.clock.runFor(96);
  await expect(status).toHaveText('Message 1. Detail 1');
  expect(await wave(section)).not.toBeNull();
});

test('a text update with the same notification key animates and restarts its deadline', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, true);
  const section = page.getByRole('region', { name: 'Timed notification' });
  const trigger = section.locator('.mp-source-toast-button');
  await page.getByRole('button', { name: 'Send timed notification' }).click();
  await page.clock.runFor(700);
  await page
    .getByRole('button', { name: 'Update same-key title' })
    .evaluate((element: HTMLButtonElement) => element.click());
  await page.clock.runFor(96);
  await expect(section.locator('.mp-source-toast-sr')).toHaveText('New message 1. A sample message arrived');
  expect(await wave(section)).not.toBeNull();
  await page.clock.runFor(650);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page
    .getByRole('button', { name: 'Update same-key detail' })
    .evaluate((element: HTMLButtonElement) => element.click());
  await page.clock.runFor(96);
  await expect(section.locator('.mp-source-toast-sr')).toHaveText('New message 1. A sample message 1');
  expect(await wave(section)).not.toBeNull();
  await page.clock.runFor(700);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.clock.runFor(300);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('new notification impulses respect the system reduced-motion preference', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, true);
  const section = page.getByRole('region', { name: 'Manual notification' });
  const create = page.getByRole('button', { name: 'Open confirmed notification' });
  await create.click();
  await create.evaluate((element: HTMLButtonElement) => element.click());
  await page.clock.runFor(96);
  await expect(section.locator('[data-mp-wave]')).toHaveCount(0);
  await expect(section.locator('.mp-ripple')).toHaveCount(0);
  expect((await shape(section)).radius).toBe(32);
});

test('the hover region fits a resized container before the next observer callback', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page);
  const section = page.getByRole('region', { name: 'Manual notification' });
  const toast = section.locator('.mp-source-toast');
  for (const state of ['closed', 'open']) {
    if (state === 'open') await page.getByRole('button', { name: 'Open confirmed notification' }).click();
    await expect(toast).toHaveAttribute('data-state', state);
    const widths = await toast.evaluate((el) => {
      const area = el.querySelector('.mp-source-toast-hover-area')!;
      return [430, 260, 340].map((width) => {
        (el as HTMLElement).style.width = width + 'px';
        const root = el.getBoundingClientRect();
        const hit = area.getBoundingClientRect();
        return [Math.round(root.right - hit.right), Math.round(hit.width)];
      });
    });
    expect(widths).toEqual(
      state === 'open'
        ? [
            [0, 430],
            [0, 260],
            [0, 340],
          ]
        : [
            [10, 44],
            [10, 44],
            [10, 44],
          ],
    );
  }
});

test('the jelly stays within the surface at 260px and 430px', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, true);
  const section = page.getByRole('region', { name: 'Manual notification' });
  const create = page.getByRole('button', { name: 'Open confirmed notification' });
  const width = page.getByRole('slider', { name: 'Width' });
  await create.click();
  const capsule = section.locator('.mp-source-toast-art');
  await expect(section.getByRole('button', { name: 'Dismiss manual' })).toBeVisible();
  await page.clock.runFor(1200);
  await expect(capsule.locator('.mp-source-toast-leading')).toHaveAttribute('r', '32');
  for (const [key, expected] of [
    ['Home', '260'],
    ['End', '430'],
  ]) {
    await width.focus();
    await page.keyboard.press(key);
    await expect(width).toHaveValue(expected);
    // ResizeObserver runs on the browser's rendering clock, not page.clock.
    await expect(capsule).toHaveAttribute('viewBox', `0 0 ${expected} 80`);
    await create.evaluate((element: HTMLButtonElement) => element.click());
    await page.clock.runFor(144);
    const surface = await wave(section);
    expect(surface).not.toBeNull();
    expect(surface!.top).toBeGreaterThanOrEqual(2);
    expect(surface!.bottom).toBeLessThanOrEqual(78);
    expect(surface!.width).toBeGreaterThan(Number(expected) - 70);
    await page.clock.runFor(1200);
    await expect(section.locator('[data-mp-wave]')).toHaveCount(0);
  }
});

test('closing under a stationary pointer does not leave the next notification paused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, true);
  const section = page.getByRole('region', { name: 'Timed notification' });
  const trigger = section.locator('.mp-source-toast-button');
  const send = page.getByRole('button', { name: 'Send timed notification' });
  await send.click();
  const bounds = await section.locator('.mp-source-toast').boundingBox();
  if (!bounds) throw new Error('Timed surface is not measurable');
  await page.mouse.move(bounds.x + 20, bounds.y + 40);
  await page
    .getByRole('button', { name: 'Close timed from host' })
    .evaluate((element: HTMLButtonElement) => element.click());
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await page.mouse.move(1, 1);
  await send.evaluate((element: HTMLButtonElement) => element.click());
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.clock.runFor(1100);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('manual notifications stay open and timeouts pause while the page is hidden', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, true);
  const manual = page.getByRole('region', { name: 'Manual notification' }).locator('.mp-source-toast-button');
  await page.getByRole('button', { name: 'Open confirmed notification' }).click();
  await page.clock.runFor(60_000);
  await expect(manual).toHaveAttribute('aria-expanded', 'true');

  const timed = page.getByRole('region', { name: 'Timed notification' }).locator('.mp-source-toast-button');
  await page.getByRole('button', { name: 'Send timed notification' }).click();
  await page.clock.runFor(250);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(3000);
  await expect(timed).toHaveAttribute('aria-expanded', 'true');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(850);
  await expect(timed).toHaveAttribute('aria-expanded', 'false');
});

test('Escape dismisses the most recently opened notification first', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page, true);
  const manual = page.getByRole('region', { name: 'Manual notification' }).locator('.mp-source-toast-button');
  const timed = page.getByRole('region', { name: 'Timed notification' }).locator('.mp-source-toast-button');
  await page.getByRole('button', { name: 'Open confirmed notification' }).click();
  await page.getByRole('button', { name: 'Send timed notification' }).click();
  await page.getByRole('slider', { name: 'Width' }).focus();
  await page.keyboard.press('Escape');
  await expect(timed).toHaveAttribute('aria-expanded', 'true');
  await expect(manual).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'Send timed notification' }).focus();
  await page.keyboard.press('Escape');
  await expect(timed).toHaveAttribute('aria-expanded', 'false');
  await expect(manual).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(manual).toHaveAttribute('aria-expanded', 'false');
});

test('a closed notification leaves the rest of an overlapping toolbar clickable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page);
  await page.getByRole('button', { name: 'Underlying action' }).click();
  await expect(page.getByTestId('underlying-count')).toHaveText('1');
  await page.getByRole('button', { name: 'Layered source' }).click();
  await expect(page.getByRole('button', { name: 'Dismiss notification' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
});

test('themes, shared blur setting, reduced motion and 260–430px widths are honored', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, true);
  const section = page.getByRole('region', { name: 'Manual notification' });
  const trigger = section.locator('.mp-source-toast-button');
  const width = page.getByRole('slider', { name: 'Width' });
  await width.focus();
  await page.keyboard.press('Home');
  await expect(width).toHaveValue('260');
  await page.getByRole('button', { name: 'Toggle blur' }).click();
  await trigger.click();
  await page.clock.runFor(80);
  const noBlur = await shape(section);
  expect(noBlur.seam).toBe(false);
  expect(noBlur.filter).toBeNull();
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mp-theme', 'dark');
  const sourceColor = await trigger.evaluate((element) => getComputedStyle(element).color);
  expect(sourceColor).toBe('rgb(34, 23, 56)');
  await page.getByRole('button', { name: 'Use reduced motion' }).click();
  await expect.poll(async () => (await shape(section)).radius).toBe(32);
  await width.focus();
  await page.keyboard.press('End');
  await expect(width).toHaveValue('430');
  await expect.poll(async () => (await shape(section)).leading).toBeCloseTo(32, 0);
});

test('an operating-system motion change completes an in-flight notification immediately', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await visit(page, true);
  const section = page.getByRole('region', { name: 'Manual notification' });
  await section.getByRole('button', { name: 'Manual source' }).click();
  await page.clock.runFor(80);
  expect((await shape(section)).radius).toBeLessThan(32);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await shape(section)).radius).toBe(32);
  expect((await shape(section)).seam).toBe(false);
});

test('notification content passes automated accessibility checks in both themes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page);
  await page.getByRole('button', { name: 'Manual source' }).click();
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => {
      document.documentElement.dataset.mpTheme = value;
    }, theme);
    const result = await new AxeBuilder({ page })
      .include('section[aria-label="Manual notification"]')
      .analyze();
    expect(result.violations).toEqual([]);
  }
});

test.describe('touch input', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('the circular source opens and dismisses on touch', async ({ page }) => {
    await visit(page);
    const section = page.getByRole('region', { name: 'Manual notification' });
    const trigger = section.locator('.mp-source-toast-button');
    await trigger.tap();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await trigger.tap();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });
});
