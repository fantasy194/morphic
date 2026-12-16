import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  expect((await page.goto('/checks/composer-unified.html'))?.ok()).toBe(true);
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
});

test('adding and removing suggestions retains the editor, draft, selection and form reset', async ({
  page,
}) => {
  const stage = page.getByTestId('uncontrolled');
  const field = stage.getByRole('textbox', { name: 'Draft' });
  const toggle = stage.getByRole('button', { name: 'Toggle suggestions' });
  await field.fill('Keep this text');
  await field.focus();
  await field.evaluate((input: HTMLTextAreaElement) => {
    input.setSelectionRange(5, 9);
    (window as Window & { originalDraft?: HTMLTextAreaElement }).originalDraft = input;
  });
  await toggle.evaluate((button: HTMLButtonElement) => button.click());
  await expect(stage.getByRole('button', { name: 'Insert idea' })).toBeVisible();
  expect(
    await field.evaluate(
      (input) => input === (window as Window & { originalDraft?: HTMLTextAreaElement }).originalDraft,
    ),
  ).toBe(true);
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('Keep this text');
  expect(
    await field.evaluate((input: HTMLTextAreaElement) => [input.selectionStart, input.selectionEnd]),
  ).toEqual([5, 9]);
  await toggle.evaluate((button: HTMLButtonElement) => button.click());
  await expect(stage.getByRole('button', { name: 'Insert idea' })).toHaveCount(0);
  expect(
    await field.evaluate(
      (input) => input === (window as Window & { originalDraft?: HTMLTextAreaElement }).originalDraft,
    ),
  ).toBe(true);
  await expect(field).toBeFocused();
  expect(
    await field.evaluate((input: HTMLTextAreaElement) => [input.selectionStart, input.selectionEnd]),
  ).toEqual([5, 9]);

  const nativeReset = await page.locator('#draft-form').evaluate((form: HTMLFormElement) => {
    form.reset();
    return new FormData(form).get('draft');
  });
  expect(nativeReset).toBe('Initial draft');
  await page.clock.runFor(50);
  await expect(field).toHaveValue('Initial draft');
  await stage.getByRole('button', { name: 'Focus draft by ref' }).click();
  await expect(field).toBeFocused();
});

test('disabling suggestions cancels an in-flight insertion and the same editor remains usable', async ({
  page,
}) => {
  const stage = page.getByTestId('uncontrolled');
  const field = stage.getByRole('textbox', { name: 'Draft' });
  const toggle = stage.getByRole('button', { name: 'Toggle suggestions' });
  await field.fill('Existing draft');
  await field.focus();
  await field.evaluate((input: HTMLTextAreaElement) => {
    input.setSelectionRange(9, 14);
    (window as Window & { originalDraft?: HTMLTextAreaElement }).originalDraft = input;
  });
  await toggle.evaluate((button: HTMLButtonElement) => button.click());
  await stage.getByRole('button', { name: 'Insert idea' }).click();
  await page.clock.runFor(100);
  await expect(stage.locator('[data-mp-prompt-flight]')).toHaveCount(1);
  await toggle.evaluate((button: HTMLButtonElement) => button.click());
  await page.clock.runFor(4_000);
  await expect(field).toHaveValue('Existing draft');
  await expect(stage.locator('[data-mp-prompt-flight]')).toHaveCount(0);
  expect(
    await field.evaluate(
      (input) => input === (window as Window & { originalDraft?: HTMLTextAreaElement }).originalDraft,
    ),
  ).toBe(true);

  await toggle.evaluate((button: HTMLButtonElement) => button.click());
  await stage.getByRole('button', { name: 'Insert idea' }).click();
  for (let i = 0; i < 50 && (await field.inputValue()) !== 'Existing new idea'; i++) {
    await page.clock.runFor(100);
  }
  await expect(field).toHaveValue('Existing new idea');
  await expect(field).toBeFocused();
  expect(
    await field.evaluate((input: HTMLTextAreaElement) => [input.selectionStart, input.selectionEnd]),
  ).toEqual([17, 17]);
});

test('controlled reset remains authoritative across configuration and reduced motion', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const stage = page.getByTestId('controlled');
  const field = stage.getByRole('textbox', { name: 'Controlled draft' });
  await field.fill('Updated');
  await page
    .getByTestId('uncontrolled')
    .getByRole('button', { name: 'Toggle suggestions' })
    .evaluate((button: HTMLButtonElement) => button.click());
  const value = await page.locator('#controlled-form').evaluate((form: HTMLFormElement) => {
    form.reset();
    return new FormData(form).get('controlled');
  });
  expect(value).toBe('Updated');
  await page.clock.runFor(50);
  await expect(field).toHaveValue('Updated');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await field.focus();
  await field.evaluate((input: HTMLTextAreaElement) => input.setSelectionRange(7, 7));
  await stage.getByRole('button', { name: 'Insert idea' }).click();
  await expect(field).toHaveValue('Updatednew idea');
  await expect(stage.locator('[data-mp-prompt-flight]')).toHaveCount(0);
  await page.clock.resume();
  for (const theme of ['light', 'dark']) {
    await page.evaluate((mode) => (document.documentElement.dataset.mpTheme = mode), theme);
    await page.setViewportSize({ width: 320, height: 780 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const report = await new AxeBuilder({ page }).include('[data-testid="controlled"]').analyze();
    expect(report.violations).toEqual([]);
  }
  expect(errors).toEqual([]);
});

test('attachment and voice actions are optional and do not replace the editor', async ({ page }) => {
  const stage = page.getByTestId('uncontrolled');
  const field = stage.getByRole('textbox', { name: 'Draft' });
  await field.fill('Keep this');
  await field.focus();
  await field.evaluate((input: HTMLTextAreaElement) => {
    input.setSelectionRange(2, 5);
    (window as Window & { originalDraft?: HTMLTextAreaElement }).originalDraft = input;
  });
  await expect(stage.getByRole('button', { name: 'Add attachment' })).toHaveCount(0);
  await stage
    .getByRole('button', { name: 'Toggle actions' })
    .evaluate((button: HTMLButtonElement) => button.click());
  expect(
    await field.evaluate(
      (input) => input === (window as Window & { originalDraft?: HTMLTextAreaElement }).originalDraft,
    ),
  ).toBe(true);
  await expect(field).toBeFocused();
  expect(
    await field.evaluate((input: HTMLTextAreaElement) => [input.selectionStart, input.selectionEnd]),
  ).toEqual([2, 5]);
  await stage.getByRole('button', { name: 'Add attachment' }).click();
  await expect(stage.getByTestId('actions')).toHaveText('1 attachments, 0 voice');
  await field.fill('');
  await stage.getByRole('button', { name: 'Voice input' }).click();
  await expect(stage.getByTestId('actions')).toHaveText('1 attachments, 1 voice');
  await field.fill('Send this');
  await field.press('Enter');
  await expect(stage.getByTestId('sent')).toHaveText('Send this');
  await expect(field).toHaveValue('');
});

test('the surface grows and contracts smoothly when suggestions are enabled', async ({ page }) => {
  const stage = page.getByTestId('uncontrolled');
  const field = stage.getByRole('textbox', { name: 'Draft' });
  const toggle = stage.getByRole('button', { name: 'Toggle suggestions' });
  await field.fill('Short draft');
  await field.focus();
  await field.evaluate((input: HTMLTextAreaElement) => input.setSelectionRange(2, 6));
  const height = () => field.evaluate((input) => input.getBoundingClientRect().height);
  expect(await height()).toBeCloseTo(44, 0);
  await toggle.evaluate((button: HTMLButtonElement) => button.click());
  await page.clock.runFor(100);
  expect(await height()).toBeGreaterThan(44);
  expect(await height()).toBeLessThan(72);
  await page.clock.runFor(2_000);
  expect(await height()).toBeCloseTo(72, 0);
  await toggle.evaluate((button: HTMLButtonElement) => button.click());
  await page.clock.runFor(100);
  expect(await height()).toBeGreaterThan(44);
  expect(await height()).toBeLessThan(72);
  await page.clock.runFor(2_000);
  expect(await height()).toBeCloseTo(44, 0);
  expect(
    await field.evaluate((input: HTMLTextAreaElement) => [input.selectionStart, input.selectionEnd]),
  ).toEqual([2, 6]);
  expect(
    await field.evaluate((input) => [getComputedStyle(input).transform, getComputedStyle(input).filter]),
  ).toEqual(['none', 'none']);
});
