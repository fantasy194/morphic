import { expect, test, type Locator, type Page } from '@playwright/test';

async function load(page: Page, reduced = false) {
  await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.goto('/checks/timeline-v09.html');
  await expect(page.getByRole('list', { name: 'Events' })).toBeVisible();
  await page.clock.pauseAt(new Date('2026-01-01T00:00:05Z'));
}

const box = async (node: Locator) => (await node.boundingBox())!;
const activate = (node: Locator) => node.evaluate((button: HTMLButtonElement) => button.click());

test('prepended event rises with its rail while existing content and focus stay anchored', async ({
  page,
}) => {
  await load(page);
  const list = page.getByRole('list', { name: 'Events' });
  const old = list.getByRole('button', { name: 'Review complete' });
  await old.focus();
  await page.keyboard.press('Enter');
  await expect(old).toBeFocused();
  const oldRow = old.locator('xpath=ancestor::li');
  const initial = await box(oldRow);
  await page
    .getByRole('button', { name: 'Toggle new event' })
    .evaluate((button: HTMLButtonElement) => button.click());
  const added = list.locator('li').filter({ hasText: 'New note' });
  await expect(added).toHaveCount(1);
  await expect(old).toBeFocused();
  const startHeight = (await box(added)).height;
  const startTop = (await box(added.locator('.mp-timeline__row'))).y;
  await page.clock.runFor(160);
  const middle = await box(added);
  const middleTop = (await box(added.locator('.mp-timeline__row'))).y;
  expect(middle.height).toBeGreaterThan(startHeight + 5);
  expect(middleTop).toBeLessThan(startTop - 5);
  expect(Math.abs((await box(oldRow)).y - initial.y)).toBeLessThan(1);
  expect(Math.abs((await box(oldRow)).height - initial.height)).toBeLessThan(1);
  const geometry = await added.evaluate((li) => {
    const rail = li.querySelector<HTMLElement>('.mp-timeline__rail')!;
    const marker = rail.firstElementChild!.getBoundingClientRect();
    const next = li.nextElementSibling!;
    const nextMarker = next.querySelector('.mp-timeline__rail > span')!.getBoundingClientRect();
    const segment = rail.getBoundingClientRect();
    const item = li.getBoundingClientRect();
    const start = segment.top + parseFloat(getComputedStyle(rail, '::after').top);
    const end = Math.min(segment.bottom + 1, item.bottom);
    return {
      xError: Math.abs(marker.left + marker.width / 2 - (nextMarker.left + nextMarker.width / 2)),
      visibleLength: end - Math.max(start, item.top),
      endGap: nextMarker.top - end,
    };
  });
  expect(geometry.xError).toBeLessThan(0.5);
  expect(geometry.visibleLength).toBeGreaterThan(0);
  expect(geometry.endGap).toBeGreaterThanOrEqual(3);
  expect(geometry.endGap).toBeLessThan(8);
  await page.clock.runFor(2000);
  await expect(added).not.toHaveAttribute('data-moving', '');
  await expect(old).toBeFocused();
  await expect(old).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('textbox', { name: 'Retained draft' })).toHaveValue('Keep me');
});

test('rapid removal and reinsertion retarget the same row and hide exits semantically', async ({ page }) => {
  await load(page);
  const toggle = page.getByRole('button', { name: 'Toggle new event' });
  const list = page.getByRole('list', { name: 'Events' });
  await activate(toggle);
  const added = list.locator('li').filter({ hasText: 'New note' });
  await page.clock.runFor(180);
  await added.evaluate((element) => {
    element.dataset.probe = 'same-node';
  });
  await activate(toggle);
  await expect(added).toHaveAttribute('aria-hidden', 'true');
  expect(await added.evaluate((element: HTMLElement) => element.inert)).toBe(true);
  await expect(list.getByRole('button', { name: 'New note' })).toHaveCount(0);
  await page.clock.runFor(100);
  const before = (await box(added)).height;
  expect(before).toBeGreaterThan(0);
  await activate(toggle);
  await expect(added).not.toHaveAttribute('aria-hidden', 'true');
  expect(await added.getAttribute('data-probe')).toBe('same-node');
  expect(Math.abs((await box(added)).height - before)).toBeLessThan(1);
  await page.clock.runFor(2000);
  await expect(added).not.toHaveAttribute('data-moving', '');
  await activate(toggle);
  await page.clock.runFor(2000);
  await expect(added).toHaveCount(0);
});

test('height follows changing content, and older appended events do not animate', async ({ page }) => {
  await load(page);
  const list = page.getByRole('list', { name: 'Events' });
  expect(await list.locator('li[data-moving]').count()).toBe(0);
  await activate(page.getByRole('button', { name: 'Toggle older event' }));
  const older = list.locator('li').filter({ hasText: 'Older event' });
  await expect(older).toHaveCount(1);
  await expect(older).not.toHaveAttribute('data-moving', '');
  await activate(page.getByRole('button', { name: 'Toggle new event' }));
  const added = list.locator('li').filter({ hasText: 'New note' });
  await page.clock.runFor(2000);
  const before = (await box(added)).height;
  await activate(page.getByRole('button', { name: 'Toggle long note' }));
  await expect(added).toContainText('A longer update');
  await expect.poll(async () => (await box(added)).height).toBeGreaterThan(before + 10);
  await expect(added).not.toHaveAttribute('data-moving', '');
});

test('removing a focused new event moves focus to the next available event', async ({ page }) => {
  await load(page);
  const toggle = page.getByRole('button', { name: 'Toggle new event' });
  await activate(toggle);
  await page.clock.runFor(2000);
  const added = page.getByRole('button', { name: 'New note' });
  await added.focus();
  await expect(added).toBeFocused();
  await toggle.evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByRole('button', { name: 'Review complete' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'New note' })).toHaveCount(0);
});

test('reduced motion applies additions and removals immediately at narrow widths', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await load(page, true);
  const old = page.getByRole('button', { name: 'Review complete' });
  await old.focus();
  await page
    .getByRole('button', { name: 'Toggle new event' })
    .evaluate((button: HTMLButtonElement) => button.click());
  const added = page.getByRole('list', { name: 'Events' }).locator('li').filter({ hasText: 'New note' });
  await expect(added).toHaveCount(1);
  await expect(added).not.toHaveAttribute('data-moving', '');
  await expect(old).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page
    .getByRole('button', { name: 'Toggle new event' })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(added).toHaveCount(0);
  await expect(old).toBeFocused();
});

test('enabling reduced motion during an entrance snaps to the final layout', async ({ page }) => {
  await load(page);
  const toggle = page.getByRole('button', { name: 'Toggle new event' });
  await activate(toggle);
  const added = page.getByRole('list', { name: 'Events' }).locator('li').filter({ hasText: 'New note' });
  await expect(added).toHaveCount(1);
  await page.clock.runFor(80);
  await expect(added).toHaveAttribute('data-moving', '');
  await activate(page.getByRole('button', { name: 'Toggle reduced' }));
  await expect(added).not.toHaveAttribute('data-moving', '');
  expect(
    await added.evaluate((element) =>
      Math.abs(
        element.getBoundingClientRect().height - element.firstElementChild!.getBoundingClientRect().height,
      ),
    ),
  ).toBeLessThan(1);
  await activate(toggle);
  await expect(added).toHaveCount(0);
});

async function pressEnteringTitle(page: Page) {
  await load(page);
  await activate(page.getByRole('button', { name: 'Toggle new event' }));
  const title = page.getByRole('button', { name: 'New note' });
  const event = title.locator('xpath=ancestor::li');
  await expect(event).toHaveCount(1);
  await page.clock.runFor(160);
  await expect(event).toHaveAttribute('data-moving', '');
  const before = await box(title);
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await page.clock.runFor(120);
  expect(Math.abs((await box(title)).y - before.y)).toBeLessThan(0.5);
  await expect(title).toHaveAttribute('aria-expanded', 'false');
  return { title, event };
}

test('an entering title stays under the pointer until a native click confirms expansion', async ({
  page,
}) => {
  const { title, event } = await pressEnteringTitle(page);
  await page.mouse.up();
  await expect(title).toHaveAttribute('aria-expanded', 'true');
  await page.clock.runFor(2000);
  await expect(event).not.toHaveAttribute('data-moving', '');
  await expect(page.getByText('More about the note.')).toBeVisible();
});

test('dragging away releases an entering title without activating it', async ({ page }) => {
  const { title, event } = await pressEnteringTitle(page);
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await page.clock.runFor(2000);
  await expect(event).not.toHaveAttribute('data-moving', '');
  await expect(title).toHaveAttribute('aria-expanded', 'false');
});

test('cancelling a touch during entrance resumes the row without a click', async ({ page }) => {
  await load(page);
  await activate(page.getByRole('button', { name: 'Toggle new event' }));
  const title = page.getByRole('button', { name: 'New note' });
  const event = title.locator('xpath=ancestor::li');
  await expect(event).toHaveCount(1);
  await page.clock.runFor(160);
  const touch = { pointerId: 17, pointerType: 'touch', isPrimary: true, button: 0 };
  await title.dispatchEvent('pointerdown', touch);
  await title.dispatchEvent('pointerup', { ...touch, pointerId: 18 });
  await page.clock.runFor(1200);
  await expect(event).toHaveAttribute('data-moving', '');
  await title.dispatchEvent('pointercancel', touch);
  await page.clock.runFor(2000);
  await expect(event).not.toHaveAttribute('data-moving', '');
  await expect(title).toHaveAttribute('aria-expanded', 'false');
});

test('pointer activation expands the new event and can withdraw it', async ({ page }) => {
  await page.goto('/checks/timeline-v09.html');
  const toggle = page.getByRole('button', { name: 'Toggle new event' });
  await toggle.click();
  const added = page.getByRole('button', { name: 'New note' });
  await expect(added).toBeVisible();
  await added.click();
  await expect(added).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('More about the note.')).toBeVisible();
  await toggle.click();
  await expect(added).toHaveCount(0);
});
