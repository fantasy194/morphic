import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const fixture = (page: Page, scenario: string) => page.goto('/checks/calendar.html?case=' + scenario);
const pill = (page: Page) => page.locator('.mp-cal-trigger');
const day = (page: Page, date: string) => page.locator('[data-date="' + date + '"]');
const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const fieldData = (page: Page) =>
  page.locator('form').evaluate((form) => [...new FormData(form as HTMLFormElement).entries()]);
const calls = (page: Page) => page.getByTestId('calls');

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('the first example unfolds from a capsule, reverses and shares month positions with the annual dots', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/#/components/Calendar');
  const trigger = pill(page);
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('grid')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  const start = (await trigger.boundingBox())!;
  await trigger.click();
  await page.clock.runFor(180);
  const current = (await trigger.boundingBox())!;
  expect(start.y - current.y).toBeGreaterThan(30);
  await expect(page.locator('.mp-cal-drops ellipse').first()).toBeAttached();
  const mid = await page
    .locator('.mp-cal-drops ellipse')
    .evaluateAll((list) => list.map((node) => Number(node.getAttribute('rx'))));
  expect(mid.some((r) => r > 0)).toBeTruthy();
  await trigger.evaluate((el) => (el as HTMLElement).click());
  await page.clock.runFor(65);
  await trigger.evaluate((el) => (el as HTMLElement).click());
  await page.clock.runFor(1300);
  await expect(page.locator('.mp-cal-drops')).toHaveCount(0);
  await expect(page.getByRole('grid')).toBeVisible();
  await page.locator('.mp-cal-title').click();
  await page.clock.runFor(600);
  await expect(page.locator('[data-month]')).toHaveCount(12);
  const dots = await page.locator('.mp-cal-month circle').count();
  expect([365, 366]).toContain(dots);
  await page.locator('[data-month]').first().click();
  await page.clock.runFor(600);
  await expect(page.locator('[data-date]')).toHaveCount(31);
  await page.locator('[data-date]').first().click();
  await page.clock.runFor(600);
  await expect(trigger).not.toContainText('Pick a date');
  await expect(page.locator('.mp-cal-grid [aria-selected=true]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.clock.runFor(150);
  await expect(page.locator('.mp-cal-drops')).toBeAttached();
  await expect(page.getByRole('grid')).toHaveCount(0);
  await page.clock.runFor(1300);
  await expect(trigger).toBeFocused();
  await expect(page.locator('.mp-cal-panel')).toHaveCount(0);
  expect(Math.abs((await trigger.boundingBox())!.y - start.y)).toBeLessThan(1);
});

test('a keyboard commit before the first spring frame completely closes the popup and permits reopening', async ({
  page,
}) => {
  await page.clock.install();
  await fixture(page, 'single');
  const trigger = pill(page);
  await trigger.focus();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.keyboard.press('Enter');
  // The focus manager moves into the grid on the first frame (spring dt = 0).
  await page.clock.runFor(16);
  const dialog = page.getByRole('dialog');
  await expect(day(page, '2024-02-29')).toBeFocused();
  await expect(dialog).toHaveCSS('--mp-cal-unfold', '0');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(trigger).toBeFocused();
  await expect(dialog).toBeHidden();
  expect(await fieldData(page)).toEqual([['days', '2024-02-28']]);
  await page.keyboard.press('Enter');
  await page.clock.runFor(16);
  await expect(day(page, '2024-02-28')).toBeFocused();
  await page.clock.runFor(900);
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await page.clock.runFor(900);
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(calls(page)).toHaveText('["2024-02-28"]');
});

test('the grid roves through leap day, weeks, months and years, with focus returned on Escape', async ({
  page,
}) => {
  await fixture(page, 'single&expand&still');
  await pill(page).focus();
  await page.keyboard.press('Enter');
  await expect(day(page, '2024-02-29')).toBeFocused();
  await expect(page.getByRole('columnheader').first()).toHaveAccessibleName('Sunday');
  await page.keyboard.press('Home');
  await expect(day(page, '2024-02-25')).toBeFocused();
  await page.keyboard.press('End');
  await expect(day(page, '2024-03-02')).toBeFocused();
  await page.keyboard.press('PageUp');
  await expect(day(page, '2024-02-02')).toBeFocused();
  await page.keyboard.press('Shift+PageDown');
  await expect(day(page, '2025-02-02')).toBeFocused();
  await page.locator('.mp-cal-title').press('Enter');
  await expect(page.locator('[data-month="2025-02"]')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(day(page, '2025-06-02')).toBeFocused();
  await page.keyboard.press('Space');
  expect(await fieldData(page)).toEqual([['days', '2025-06-02']]);
  await page.keyboard.press('Escape');
  await expect(pill(page)).toBeFocused();
  await expect(page.locator('.mp-cal-flight')).toHaveCount(0);
});

test('a date range previews, orders reversed endpoints, and blocks invalid dates inside the interval', async ({
  page,
}) => {
  await fixture(page, 'range');
  await pill(page).click();
  await expect(action(page, 'Unavailable')).toBeDisabled();
  await expect(action(page, 'Too long')).toBeDisabled();
  await expect(day(page, '2024-02-26')).toHaveAttribute('aria-disabled', 'true');
  await day(page, '2024-02-28').click();
  await day(page, '2024-02-25').hover();
  await expect(page.locator('.mp-cal-material[data-preview]')).toHaveCount(0);
  await day(page, '2024-02-25').click();
  await expect(page.getByRole('status')).toHaveText(/unavailable/i);
  await day(page, '2024-02-15').click();
  await expect(page.getByRole('status')).toHaveText(/at most 5/);
  await action(page, 'Next month').click();
  await day(page, '2024-03-02').hover();
  await expect(page.locator('.mp-cal-material')).toHaveAttribute('data-preview', 'true');
  await expect(page.locator('.mp-cal-days [data-calendar-join]').first()).toBeAttached();
  expect(await fieldData(page)).toEqual([]);
  await day(page, '2024-03-02').click();
  await action(page, 'Cancel').click();
  await expect(pill(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(calls(page)).toHaveText('[]');
  await pill(page).click();
  await action(page, 'Next month').click();
  await day(page, '2024-03-02').click();
  await action(page, 'Previous month').click();
  await day(page, '2024-02-27').click();
  await action(page, 'Apply').click();
  expect(await fieldData(page)).toEqual([
    ['start', '2024-02-27'],
    ['end', '2024-03-02'],
  ]);
  await pill(page).click();
  await action(page, 'Clear').click();
  await page.keyboard.press('Escape');
  expect(await fieldData(page)).toHaveLength(2);
  await pill(page).click();
  await action(page, 'Clear').click();
  await action(page, 'Apply').click();
  expect(await fieldData(page)).toEqual([]);
});

test('range material connects adjacent days but never wraps a weekly row', async ({ page }) => {
  await fixture(page, 'instant&inline');
  await day(page, '2024-02-23').click();
  await day(page, '2024-02-26').click();
  await expect(page.locator('.mp-cal-day[data-in-range]')).toHaveCount(4);
  await expect(page.locator('.mp-cal-day[data-endpoint]')).toHaveCount(2);
  await expect(page.locator('[data-calendar-join]')).toHaveCount(2);
  expect(await fieldData(page)).toEqual([
    ['days', '2024-02-23'],
    ['days', '2024-02-26'],
  ]);
  await action(page, 'Last 7 days').click();
  expect(await fieldData(page)).toEqual([
    ['days', '2024-02-23'],
    ['days', '2024-02-29'],
  ]);
  await expect(action(page, 'Next month')).toBeDisabled();
});

test('multiple dates span months, enforce limits and leave pending values out of the form', async ({
  page,
}) => {
  await fixture(page, 'multiple');
  await pill(page).click();
  await expect(action(page, 'Weekdays')).toBeDisabled();
  await day(page, '2024-02-29').click();
  await action(page, 'Next month').click();
  await day(page, '2024-03-01').click();
  await day(page, '2024-03-02').click();
  await expect(page.getByRole('status')).toHaveText(/up to 3 dates/);
  expect(await fieldData(page)).toEqual([['days', '2024-02-28']]);
  await action(page, 'Remove Feb 28, 2024').click();
  await action(page, 'Apply').click();
  expect(await fieldData(page)).toEqual([
    ['days', '2024-02-29'],
    ['days', '2024-03-01'],
  ]);
  await action(page, 'Reset form').click();
  await expect.poll(() => fieldData(page)).toEqual([['days', '2024-02-28']]);
  await expect(pill(page)).toContainText('Feb 28');
  await action(page, 'Toggle disabled').click();
  await expect(pill(page)).toBeDisabled();
  expect(await fieldData(page)).toEqual([]);
});

test('multiple dates keep the next pointer target still near the popup collision boundary', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await fixture(page, 'multiple&empty&locale=zh-CN');
  await page.addStyleTag({ content: '.mp-calendar { position: fixed; top: 535px; left: 165px; }' });
  await pill(page).click();
  const popup = page.locator('.mp-cal-popup');
  await expect(popup).toBeVisible();
  await expect.poll(() => popup.evaluate((el) => el.style.getPropertyValue('--mp-cal-unfold'))).toBe('1');
  await popup.evaluate(async (el) => {
    await document.fonts.ready;
    await Promise.all(el.getAnimations().map((animation) => animation.finished));
  });
  const target = day(page, '2024-02-05');
  const start = (await target.boundingBox())!;
  const side = await popup.getAttribute('data-side');
  await day(page, '2024-02-02').click();
  await expect(page.locator('.mp-cal-list button')).toHaveCount(1);
  // Aim at the original day, even while the selection changes.
  const movement = await target.evaluate(async (el, original) => {
    let distance = 0;
    for (let i = 0; i < 12; i++) {
      await new Promise(requestAnimationFrame);
      const { x, y } = el.getBoundingClientRect();
      distance = Math.max(distance, Math.hypot(x - original.x, y - original.y));
    }
    return distance;
  }, start);
  expect(movement).toBeLessThan(1);
  await page.mouse.click(start.x + start.width / 2, start.y + start.height / 2);
  await expect(page.locator('.mp-cal-list button')).toHaveCount(2);
  for (const date of ['06', '07', '08', '09']) await day(page, '2024-02-' + date).click();
  await expect(page.locator('.mp-cal-list button')).toHaveCount(6);
  await expect(popup).toHaveAttribute('data-side', side!);
  expect(Math.abs((await target.boundingBox())!.y - start.y)).toBeLessThan(1);
  await action(page, '应用').click();
  expect((await fieldData(page)).map(([, value]) => value)).toEqual(
    ['02', '05', '06', '07', '08', '09'].map((date) => '2024-02-' + date),
  );
});

test('a narrow RTL selection scrolls only its dates, including keyboard removal and limit feedback', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await fixture(page, 'multiple&empty&rtl&dark&still');
  await pill(page).click();
  const target = day(page, '2024-02-13');
  const start = (await target.boundingBox())!;
  const list = page.locator('.mp-cal-list');
  const chips = list.getByRole('button');
  for (const date of ['02', '03', '04', '05', '06', '07']) await day(page, '2024-02-' + date).click();
  await expect(chips).toHaveCount(6);
  await expect(chips.last()).toBeInViewport({ ratio: 0.98 });
  await expect(page.locator('.mp-cal-selection .mp-scroll-area__edge--start')).toHaveAttribute(
    'data-visible',
    'true',
  );
  expect(await list.evaluate((node) => node.scrollLeft)).toBeLessThan(0);
  await day(page, '2024-02-08').click();
  await expect(page.getByRole('status')).toContainText('up to 6 dates');
  expect(Math.abs((await target.boundingBox())!.y - start.y)).toBeLessThan(1);
  await chips.last().press('Enter');
  await expect(chips).toHaveCount(5);
  await expect(chips.last()).toBeFocused();
  await expect(chips.last()).toBeInViewport({ ratio: 0.98 });
  await action(page, 'Cancel').click();
  expect(await fieldData(page)).toEqual([]);
});

test('a controlled field respects rejection, disabled state, reset and external updates', async ({
  page,
}) => {
  await fixture(page, 'controlled');
  await pill(page).press('Enter');
  await expect(day(page, '2024-02-28')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(pill(page)).toContainText('Feb 28');
  await expect(calls(page)).toHaveText('["2024-02-29"]');
  expect(await fieldData(page)).toEqual([['days', '2024-02-28']]);
  await action(page, 'Accept changes').click();
  await pill(page).click();
  await day(page, '2024-02-29').click();
  await action(page, 'Reset form').click();
  await expect(pill(page)).toContainText('Feb 29');
  expect(await fieldData(page)).toEqual([['days', '2024-02-29']]);
});

test('changing the allowed window prevents stale endpoints from being submitted', async ({ page }) => {
  await fixture(page, 'expired');
  await action(page, 'Submit form').click();
  await expect(page.getByRole('alert')).toContainText('at most 3');
  await expect(pill(page)).toBeFocused();
  expect(await fieldData(page)).toEqual([]);
  await pill(page).press('Enter');
  await day(page, '2024-02-28').press('Enter');
  await day(page, '2024-02-29').press('Enter');
  await action(page, 'Submit form').click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByTestId('submits')).toHaveText('1');
  expect(await fieldData(page)).toEqual([
    ['days', '2024-02-28'],
    ['days', '2024-02-29'],
  ]);
});

test('immediate multiple choice keeps the panel open and returns keyboard focus after tag removal', async ({
  page,
}) => {
  await fixture(page, 'multiple&instant');
  await pill(page).press('Enter');
  await day(page, '2024-02-29').press('Enter');
  await expect(pill(page)).toHaveAttribute('aria-expanded', 'true');
  expect(await fieldData(page)).toHaveLength(2);
  await action(page, 'Remove Feb 28, 2024').press('Enter');
  await expect(action(page, 'Remove Feb 29, 2024')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(day(page, '2024-02-29')).toBeFocused();
  expect(await fieldData(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(pill(page)).toBeFocused();
});

test('a custom relative choice keeps its clock marker on reapply and clears it on a manual edit', async ({
  page,
}) => {
  await fixture(page, 'custom');
  await pill(page).press('Enter');
  await action(page, 'Latest').click();
  await action(page, 'Apply').click();
  await expect(pill(page)).toHaveText('Last 15 min');
  await expect(pill(page)).toHaveAccessibleName(/11:30.+11:45/);
  await pill(page).click();
  await action(page, 'Apply').click();
  const range = { start: '2024-02-29T11:30', end: '2024-02-29T11:45', endIsNow: true };
  await expect(calls(page)).toHaveText(JSON.stringify([range, range]));
  await pill(page).click();
  await page.getByRole('spinbutton').last().press('ArrowDown');
  await action(page, 'Apply').click();
  await expect(calls(page)).toHaveText(
    JSON.stringify([range, range, { start: range.start, end: '2024-02-29T11:44' }]),
  );
});

test('required values, including a field associated by form id, block submission and focus the visible button', async ({
  page,
}) => {
  await fixture(page, 'required');
  await action(page, 'Submit form').click();
  await expect(page.getByRole('alert')).toContainText('Appointment');
  await expect(pill(page)).toBeFocused();
  await expect(page.getByTestId('submits')).toHaveText('0');
  await pill(page).click();
  await day(page, '2024-02-28').click();
  await action(page, 'Submit form').click();
  await expect(page.getByTestId('submits')).toHaveText('1');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await fieldData(page)).toEqual([['days', '2024-02-28']]);
});

test('manual time ranges validate incomplete text, clock order and bounds without submitting an outer form', async ({
  page,
}) => {
  await fixture(page, 'hours');
  await pill(page).click();
  const fields = page.getByRole('spinbutton');
  const apply = action(page, 'Apply');
  await expect(apply).toBeDisabled();
  await expect(action(page, 'Full day')).toBeDisabled();
  await fields.first().pressSequentially('0930');
  await expect(fields.nth(0)).toHaveValue('09');
  await expect(fields.nth(1)).toHaveValue('30');
  await fields.nth(2).pressSequentially('0815');
  await expect(page.getByRole('status')).toContainText(/End time/);
  await expect(apply).toBeDisabled();
  await fields.nth(2).press('End');
  await expect(fields.nth(2)).toHaveValue('23');
  await expect(page.getByRole('status')).toContainText(/allowed/);
  await fields.nth(2).fill('10');
  await fields.nth(3).press('ArrowUp');
  await expect(fields.nth(3)).toHaveValue('16');
  await fields.nth(3).press('Enter');
  await expect(apply).toBeFocused();
  await expect(page.getByTestId('submits')).toHaveText('0');
  await apply.press('Enter');
  expect(await fieldData(page)).toEqual([
    ['days', '09:30'],
    ['days', '10:16'],
  ]);
});

test('clock-only values support seconds, paste, single digit normalization and keyboard wrapping', async ({
  page,
}) => {
  await fixture(page, 'second');
  await pill(page).press('Enter');
  const fields = page.getByRole('spinbutton');
  await expect(fields).toHaveCount(3);
  await expect(fields.first()).toBeFocused();
  await fields.first().evaluate((el) => {
    const e = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(e, 'clipboardData', { value: { getData: () => '09:59:59' } });
    el.dispatchEvent(e);
  });
  await expect(fields.last()).toHaveValue('59');
  await fields.last().press('ArrowUp');
  await expect(fields.last()).toHaveValue('00');
  await fields.nth(1).fill('5');
  await fields.nth(1).press('Tab');
  await expect(fields.nth(1)).toHaveValue('05');
  await action(page, 'Apply').click();
  expect(await fieldData(page)).toEqual([['days', '09:05:00']]);
});

test('a malformed clock paste cannot partially replace a valid time or submit the form', async ({ page }) => {
  await fixture(page, 'second');
  await pill(page).press('Enter');
  const fields = page.getByRole('spinbutton');
  const paste = (text: string) =>
    fields.first().evaluate((el, value) => {
      const event = new Event('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'clipboardData', { value: { getData: () => value } });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    }, text);
  expect(await paste('090508')).toBe(true);
  await expect(fields.first()).toHaveValue('09');
  expect(await paste('12:76:99')).toBe(true);
  await expect(page.getByRole('status')).toContainText('Time unchanged');
  await expect(fields.first()).toHaveValue('09');
  await expect(fields.nth(1)).toHaveValue('05');
  await expect(fields.last()).toHaveValue('08');
  await paste('8:45:07');
  await expect(fields.first()).toHaveValue('08');
  await expect(fields.nth(1)).toHaveValue('45');
  await fields.last().fill('4');
  await fields.last().press('Enter');
  await expect(action(page, 'Apply')).toBeFocused();
  await expect(page.getByTestId('submits')).toHaveText('0');
  await action(page, 'Apply').press('Enter');
  expect(await fieldData(page)).toEqual([['days', '08:45:04']]);
});

test('required multiple selection rejects empty shortcuts and leaves the last accepted value in the form', async ({
  page,
}) => {
  await fixture(page, 'required-multiple');
  await pill(page).click();
  await expect(action(page, 'Empty')).toBeDisabled();
  await day(page, '2024-02-28').click();
  await expect(action(page, 'Apply')).toBeDisabled();
  await expect(page.getByRole('status')).toContainText('Choose a date');
  expect(await fieldData(page)).toEqual([['days', '2024-02-28']]);
  await day(page, '2024-02-29').click();
  await action(page, 'Apply').click();
  expect(await fieldData(page)).toEqual([['days', '2024-02-29']]);
});

test('the quick menu returns a clock snapshot, and custom ranges keep editable seconds', async ({ page }) => {
  await fixture(page, 'menu');
  await pill(page).press('Enter');
  await expect(action(page, 'Last 15 min')).toBeFocused();
  await expect(page.getByRole('grid')).toHaveCount(0);
  await action(page, 'Last 15 min').click();
  await expect(calls(page)).toHaveText(
    '[{"start":"2024-02-29T11:30:07","end":"2024-02-29T11:45:07","endIsNow":true}]',
  );
  await pill(page).click();
  await action(page, 'Custom range').click();
  await expect(page.getByRole('spinbutton')).toHaveCount(6);
  await expect(day(page, '2024-02-29')).toBeFocused();
  await page.getByRole('spinbutton').last().press('ArrowDown');
  await action(page, 'Apply').click();
  expect(await fieldData(page)).toEqual([
    ['days', '2024-02-29T11:30:07'],
    ['days', '2024-02-29T11:45:06'],
  ]);
  await expect(calls(page)).toHaveText(/"end":"2024-02-29T11:45:06"\}\]$/);
  await pill(page).click();
  await action(page, 'Custom range').click();
  await action(page, 'Quick select').click();
  await expect(action(page, 'Custom range')).toBeFocused();
});

test('date-time endpoints clip to the local allowed window and changes to a relative preset are manual', async ({
  page,
}) => {
  await fixture(page, 'manual');
  await pill(page).click();
  await expect(action(page, 'Last 7 days')).toBeDisabled();
  await expect(day(page, '2024-02-27')).toHaveAttribute('aria-disabled', 'true');
  await day(page, '2024-02-28').click();
  await day(page, '2024-02-29').click();
  const fields = page.getByRole('spinbutton');
  await expect(fields.first()).toHaveValue('10');
  await expect(fields.last()).toHaveValue('45');
  await expect(action(page, 'Apply')).toBeEnabled();
  await action(page, 'Last hour').click();
  expect(await fieldData(page)).toEqual([]);
  await fields.last().press('ArrowUp');
  await expect(action(page, 'Apply')).toBeDisabled();
  await fields.last().press('ArrowDown');
  await action(page, 'Apply').click();
  await expect(calls(page)).toHaveText('[{"start":"2024-02-29T10:45","end":"2024-02-29T11:45"}]');
});

test('cancelled resets and rapid close/reopen cannot leak a multiple draft', async ({ page }) => {
  await fixture(page, 'multiple&expand&cancelReset');
  await pill(page).click();
  await day(page, '2024-02-16').click();
  await page.keyboard.press('Escape');
  await pill(page).press('Enter');
  await expect(page.locator('.mp-cal-grid [aria-selected="true"]')).toHaveCount(1);
  await day(page, '2024-02-29').click();
  await action(page, 'Apply').click();
  await action(page, 'Reset form').click();
  await expect(pill(page)).toContainText('2 dates');
  expect(await fieldData(page)).toEqual([
    ['days', '2024-02-28'],
    ['days', '2024-02-29'],
  ]);
});

test('calendar gestures never select on cancellation, and a disabled middle day blocks keyboard previews', async ({
  page,
}) => {
  await fixture(page, 'range&inline');
  await day(page, '2024-02-28').dispatchEvent('pointerdown', {
    pointerId: 4,
    button: 0,
    pointerType: 'touch',
  });
  await day(page, '2024-02-28').dispatchEvent('pointercancel', { pointerId: 4, pointerType: 'touch' });
  await expect(page.locator('.mp-cal-grid [aria-selected=true]')).toHaveCount(0);
  await day(page, '2024-02-28').press('Enter');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.mp-cal-material')).toHaveAttribute('data-preview', 'true');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.mp-cal-material[data-preview]')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('unavailable');
  await page.keyboard.press('Escape');
  await expect(page.locator('.mp-cal-grid [aria-selected=true]')).toHaveCount(0);
  await expect(calls(page)).toHaveText('[]');
});

test('a nested RTL portal mirrors dates and keyboard direction, stays on-screen, and respects reduced motion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fixture(page, 'manual&locale=zh-CN&dark&rtl');
  await pill(page).press('Enter');
  const popup = page.locator('.mp-cal-popup');
  await expect(popup).toHaveAttribute('dir', 'rtl');
  await expect(popup).toHaveAttribute('data-mp-theme', 'dark');
  await page.keyboard.press('ArrowRight');
  await expect(day(page, '2024-02-28')).toBeFocused();
  await expect(page.locator('.mp-cal-flight')).toHaveCount(0);
  await action(page, '近 1 小时').click();
  const box = (await popup.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(box.y + box.height).toBeLessThanOrEqual(641);
  await expect(action(page, '应用')).toBeInViewport({ ratio: 0.95 });
  await action(page, '应用').click();
  await expect(pill(page)).toHaveAttribute('aria-expanded', 'false');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});

test('month, year and time popups expose accessible names in light and dark surfaces', async ({ page }) => {
  for (const scenario of ['single', 'hours&dark', 'manual&dark', 'multiple']) {
    await fixture(page, scenario + '&still');
    await pill(page).press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    const check = async () => {
      const { violations } = await new AxeBuilder({ page }).include('.mp-cal-popup').analyze();
      expect(violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])).toEqual([]);
    };
    await check();
    if (scenario === 'single') {
      await page.locator('.mp-cal-title').click();
      await check();
    }
  }
});
