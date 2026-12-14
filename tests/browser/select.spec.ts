import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const audio = (page: Page) => page.getByRole('combobox', { name: 'Audio output' });
const popup = (page: Page) => page.locator('.mp-select-positioner:not([hidden]) .mp-select-popup');

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test('Escape before the first animation frame cancels just that press', async ({ page }) => {
  const start = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: start });
  await page.goto('/checks/select.html');
  const field = audio(page);
  await expect(field).toBeVisible();
  await page.clock.pauseAt(new Date(+start + 60_000));
  await field.focus();
  await field.click();
  await page.keyboard.press('Escape');
  await page.clock.runFor(1_200);
  await expect(field).toHaveAttribute('aria-expanded', 'false');
  await expect(popup(page)).toHaveCount(0);
  await expect(field).toBeFocused();
  await expect(field).toHaveText('Studio speakers');
  await field.click();
  await page.clock.runFor(1_200);
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  await expect(popup(page)).toBeVisible();
});

test('Escape in the frame between an open request and focus transfer cancels that request', async ({
  page,
}) => {
  await page.clock.install({ time: 0 });
  await page.goto('/checks/select.html');
  const field = audio(page);
  await expect(field).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  await field.focus();
  await field.click();
  // A pointer press requests opening in the next frame. Dispatch in that
  // same frame, before the browser can move focus to the first option.
  await field.evaluate((trigger) => {
    requestAnimationFrame(() => {
      (document.activeElement ?? trigger).dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          code: 'Escape',
          bubbles: true,
          cancelable: true,
        }),
      );
    });
  });
  await page.clock.runFor(1400);
  await expect(field).toHaveAttribute('aria-expanded', 'false');
  await expect(popup(page)).toHaveCount(0);
  await expect(field).toBeFocused();
  await field.press('Enter');
  await page.clock.runFor(1200);
  await expect(popup(page)).toBeVisible();
});

test('the sheet grows from the trailing disk, keeps the content sharp and returns on Escape', async ({
  page,
}) => {
  await page.clock.install({ time: 0 });
  await page.goto('/checks/select.html?spring=125');
  const field = audio(page);
  await expect(field.locator('[data-mp-bridge]')).toHaveCount(1);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  const sample = async () => {
    const frames = [];
    for (let i = 0; i < 24; i++) {
      await page.clock.runFor(32);
      frames.push(
        await page.evaluate(() => {
          const pop = document.querySelector('.mp-select-positioner:not([hidden]) .mp-select-popup');
          const sheet = pop?.querySelector('.mp-select-sheet');
          const body = sheet?.querySelector('[data-mp-sheet]');
          return {
            extent: Number(sheet?.getAttribute('data-extent') || 0),
            width: Number(body?.getAttribute('width') || 0),
            height: Number(body?.getAttribute('height') || 0),
            neck: sheet?.querySelector('[data-mp-bridge]')?.getAttribute('d'),
            blur: !!sheet?.querySelector('[data-mp-seam] use[filter]'),
          };
        }),
      );
    }
    return frames;
  };
  await field.click();
  const opening = await sample();
  const last = opening.at(-1)!;
  expect(last.extent).toBeGreaterThan(0.98);
  expect(last.blur).toBe(true);
  expect(
    opening.some(
      (f) =>
        f.width > 0 &&
        f.width < last.width - 3 &&
        f.height < last.height - 3 &&
        f.blur &&
        f.neck?.includes('A'),
    ),
  ).toBeTruthy();
  await expect(popup(page).locator('svg [role=option], [filter] text, [filter] [role=option]')).toHaveCount(
    0,
  );
  await expect(popup(page).locator('.mp-select-highlight')).toHaveCount(1);
  await page.keyboard.press('Escape');
  const closing = await sample();
  expect(closing.some((f) => f.extent > 0.07 && f.extent < 0.94 && f.neck)).toBe(true);
  await expect(popup(page)).toHaveCount(0);
  await expect(field).toBeFocused();
  await expect(field).toHaveText('Studio speakers');
});

test('preview, accepted value, disabled options and rejected controlled choices remain distinct', async ({
  page,
}) => {
  await page.goto('/checks/select.html');
  const field = audio(page);
  await field.press('Enter');
  await expect(page.getByRole('option', { name: 'Phone', exact: true })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await expect(page.getByRole('option', { name: 'Studio speakers' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  const next = page.getByRole('option', { name: 'Headphones' });
  await expect(next.locator('.mp-select-highlight')).toHaveCount(1);
  await expect(next.locator('.mp-select-check')).toHaveCount(0);
  await expect(field).toHaveText('Studio speakers');
  await page.keyboard.press('Enter');
  await expect(field).toHaveText('Headphones');
  await expect(field).toBeFocused();
  const locked = page.getByRole('combobox', { name: 'Locked choice' });
  await locked.press('Enter');
  await expect(page.getByRole('option', { name: 'Option 0', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('option', { name: 'Option 1', exact: true })).toBeFocused();
  await expect(page.getByRole('option', { name: 'Option 1' })).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Enter');
  await expect(locked).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('status', { name: 'Proposed option' })).toHaveText('');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status', { name: 'Proposed option' })).toHaveText('2');
  await expect(locked).toHaveText('Option 0');
});

test('retargeting the spring before release reuses the same sheet', async ({ page }) => {
  await page.goto('/checks/select.html?spring=70');
  const field = audio(page);
  await field.click();
  const sheet = popup(page).locator('.mp-select-sheet');
  await expect(sheet).toHaveAttribute('data-extent', '1.000');
  await sheet.evaluate((el) => el.setAttribute('data-continuity', 'yes'));
  await page.keyboard.press('Escape');
  await expect(popup(page)).toHaveAttribute('data-phase', 'returning');
  await field.click();
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  await expect(sheet).toHaveAttribute('data-continuity', 'yes');
  await expect(sheet).toHaveAttribute('data-extent', '1.000');
  await page.getByRole('option', { name: 'Living room' }).click();
  await expect(field).toHaveText('Living room');
  await expect(popup(page)).toHaveCount(0);
});

test('narrow layouts flip toward the available space, scroll and honor reduced motion and zero blur', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 540 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/select.html?blur=0&theme=dark');
  const last = page.getByRole('combobox', { name: 'Choose a color' });
  await last.evaluate((el) => el.scrollIntoView({ block: 'end' }));
  await last.click();
  const pop = popup(page);
  await expect(page.locator('.mp-select-positioner:not([hidden])')).toHaveAttribute('data-side', 'top');
  await expect(pop.locator('.mp-select-sheet')).toHaveAttribute('data-extent', '1.000');
  await expect(pop.locator('[data-mp-seam]')).toHaveCount(0);
  await expect(pop.locator('[data-mp-bridge]')).toHaveCount(1);
  const p = (await pop.boundingBox())!,
    t = (await last.boundingBox())!;
  expect(p.y + p.height).toBeLessThan(t.y);
  expect(p.x).toBeGreaterThanOrEqual(0);
  expect(p.x + p.width).toBeLessThanOrEqual(320);
  await page.keyboard.press('Escape');
  const long = page.getByRole('combobox', { name: 'Destination' });
  await long.press('Enter');
  await page.keyboard.press('End');
  const final = page.getByRole('option', { name: 'Option 39' });
  await expect(final).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(long).toHaveText('Option 39');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('both themes keep the list and the field accessible', async ({ page }) => {
  for (const theme of ['light', 'dark']) {
    await page.goto('/checks/select.html?theme=' + theme);
    await audio(page).click();
    await expect(popup(page).locator('.mp-select-sheet')).toHaveAttribute('data-extent', '1.000');
    const result = await new AxeBuilder({ page })
      .include('.mp-select-field')
      .include('.mp-select-popup')
      .analyze();
    expect(result.violations.map(({ id, nodes }) => [id, nodes.map((n) => n.target)])).toEqual([]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.keyboard.press('Escape');
    await expect(audio(page)).toBeFocused();
  }
});

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 700 } });
  test('tap a choice, then dismiss outside without changing it', async ({ page }) => {
    await page.goto('/checks/select.html');
    const field = audio(page);
    await field.tap();
    await page.getByRole('option', { name: 'Headphones' }).tap();
    await expect(field).toHaveText('Headphones');
    await expect(popup(page)).toHaveCount(0);
    await field.tap();
    await expect(popup(page)).toBeVisible();
    await page.touchscreen.tap(7, 14);
    await expect(popup(page)).toHaveCount(0);
    await expect(field).toHaveText('Headphones');
  });
});
