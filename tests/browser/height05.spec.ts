import { expect, test, type Locator, type Page } from '@playwright/test';

async function open(page: Page, path: string, selector: string) {
  const start = new Date('2026-01-01T00:00:00Z');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: start });
  await page.goto(path);
  await page.locator(selector).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(new Date(+start + 60_000));
}

async function metrics(input: Locator) {
  const result = await input.evaluate((node: HTMLTextAreaElement) => {
    const control = node.closest('.mp-composer__control')!;
    const bounds = control.getBoundingClientRect();
    const svg = control.querySelector<SVGSVGElement>('.mp-composer__surface')!;
    const button = control.querySelector('.mp-composer__action')!.getBoundingClientRect();
    const style = getComputedStyle(node);
    return {
      height: bounds.height,
      shape: svg.viewBox.baseVal.height,
      inset: bounds.height - node.getBoundingClientRect().height,
      center: button.top + button.height / 2 - bounds.top - bounds.height / 2,
      action: [button.width, button.height],
      text: [style.lineHeight, style.fontSize, style.transform, style.filter],
      cursor: node.selectionStart,
      scroll: node.scrollTop,
    };
  });
  expect(Math.abs(result.shape - result.height)).toBeLessThan(0.1);
  expect(result.inset).toBeCloseTo(12, 1);
  expect(Math.abs(result.center)).toBeLessThan(0.1);
  expect(result.action).toEqual([44, 44]);
  expect(result.text).toEqual(['24px', '15px', 'none', 'none']);
  return result;
}

test('the public Chat Composer grows on a soft wrap and settles when the draft is cleared', async ({
  page,
}) => {
  await open(page, '/#/components/ChatComposer', '.preview .mp-composer');
  const input = page.locator('.preview textarea');
  const attach = page.getByRole('button', { name: 'Add suggested prompt' });
  expect((await metrics(input)).height).toBe(56);
  await attach.click();
  await page.clock.runFor(1000);
  expect((await metrics(input)).height).toBe(56);
  for (let count = 0; count < 3; count++) {
    await attach.click();
    if (await input.evaluate((node: HTMLTextAreaElement) => node.scrollHeight > 44)) break;
  }
  await page.clock.runFor(80);
  const mid = await metrics(input);
  expect(mid.height).toBeGreaterThan(56);
  expect(mid.height).toBeLessThan(80);
  await page.clock.runFor(1000);
  expect((await metrics(input)).height).toBe(80);
  await input.fill('');
  await page.clock.runFor(96);
  const closing = await metrics(input);
  expect(closing.height).toBeGreaterThan(56);
  expect(closing.height).toBeLessThan(80);
  await page.clock.runFor(1000);
  expect((await metrics(input)).height).toBe(56);
  expect(await page.pageErrors()).toEqual([]);
});

test('repeated prompts reveal the accepted line and keep in-place replacements literal', async ({ page }) => {
  await page.goto('/#/components/inputs');
  const field = page.getByRole('textbox', { name: 'Project prompt' });
  const blockers = page.getByRole('button', { name: 'Summarize blockers' });
  const summary = page.getByRole('button', { name: 'Draft a summary' });
  const lines: string[] = [];
  for (const suggestion of [blockers, summary, blockers, summary, blockers]) {
    await suggestion.click();
    lines.push(
      suggestion === blockers
        ? 'Summarize blockers in the current iteration'
        : 'Draft a summary of this iteration',
    );
    await expect(field).toHaveValue(lines.join('\n'));
    await expect(field).toBeFocused();
    if (lines.length >= 4) {
      await expect
        .poll(() =>
          field.evaluate((el: HTMLTextAreaElement) => {
            if (el.scrollHeight <= el.clientHeight || el.selectionStart !== el.value.length) return Infinity;
            return Math.abs(el.scrollHeight - el.clientHeight - el.scrollTop);
          }),
        )
        .toBeLessThanOrEqual(1);
    }
  }

  await field.fill('First: replace me. Last.');
  await field.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(7, 17));
  await expect(field).toHaveJSProperty('selectionStart', 7);
  await summary.click();
  await expect(field).toHaveValue('First: Draft a summary of this iteration. Last.');

  await field.fill('Already separated.\n');
  await blockers.click();
  await expect(field).toHaveValue('Already separated.\nSummarize blockers in the current iteration');
});

test('line breaks can reverse a live spring, preserve the selection and stay within the scroll cap', async ({
  page,
}) => {
  await open(page, '/checks/composer.html', '.mp-composer');
  const input = page.getByRole('textbox', { name: 'Form draft' });
  await input.focus();
  await input.press('End');
  await input.press('Shift+Enter');
  await page.clock.runFor(80);
  const a = await metrics(input);
  expect(a.height).toBeGreaterThan(56);
  expect(a.height).toBeLessThan(80);
  expect(a.cursor).toBe(9);
  await input.fill('1\n2\n3\n4');
  expect((await metrics(input)).height).toBeCloseTo(a.height, 1);
  await page.clock.runFor(96);
  const b = await metrics(input);
  expect(b.height).toBeGreaterThan(a.height);
  expect(b.height).toBeLessThan(128);
  await input.fill('1');
  expect((await metrics(input)).height).toBeCloseTo(b.height, 1);
  await page.clock.runFor(1000);
  expect((await metrics(input)).height).toBe(56);

  await input.fill('line\n'.repeat(35));
  await page.clock.runFor(1000);
  expect((await metrics(input)).height).toBe(144);
  await input.evaluate((node: HTMLTextAreaElement) => {
    node.setSelectionRange(20, 20);
    node.scrollTop = 72;
  });
  await input.press('q');
  await page.clock.runFor(300);
  const editing = await metrics(input);
  expect(editing.cursor).toBe(21);
  expect(editing.scroll).toBeGreaterThan(0);
  expect(editing.scroll).toBeLessThan(160);
  await page.getByRole('button', { name: 'Reset draft' }).click();
  // The form reconciles its cancelable reset in a separate task, before the spring starts.
  await page.clock.runFor(1);
  await expect(input).toHaveValue('Original');
  await expect(input).toHaveCSS('overflow-y', 'hidden');
  await page.clock.runFor(96);
  expect((await metrics(input)).height).toBeLessThan(144);
  expect((await metrics(input)).height).toBeGreaterThan(56);
  await page.clock.runFor(1000);
  await expect(input).toHaveValue('Original');
  expect(await metrics(input)).toMatchObject({ height: 56, scroll: 0 });
});

test('reduced motion applies the final height immediately, including when enabled during a resize', async ({
  page,
}) => {
  await open(page, '/checks/composer.html', '.mp-composer');
  const reduced = page.getByRole('textbox', { name: 'Reduced draft' });
  await reduced.fill('A\nB\nC');
  expect((await metrics(reduced)).height).toBe(104);
  await reduced.fill('');
  expect((await metrics(reduced)).height).toBe(56);
  const normal = page.getByRole('textbox', { name: 'Form draft' });
  await normal.fill('A\nB\nC');
  await page.clock.runFor(64);
  expect((await metrics(normal)).height).toBeLessThan(104);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await metrics(normal)).height).toBe(104);
  await normal.fill('');
  expect((await metrics(normal)).height).toBe(56);
  await page.clock.runFor(1000);
  expect((await metrics(normal)).height).toBe(56);
});

test('a wrapped token row retargets only the viewport, leaving the actual tags and input unscaled', async ({
  page,
}) => {
  await open(page, '/checks/tokens05.html', '.mp-liquid-tokens');
  const input = page.getByLabel('Slow labels', { exact: true });
  const field = page.locator('.mp-liquid-tokens__field').filter({ has: input });
  const size = () =>
    field.evaluate((el) => ({
      field: el.getBoundingClientRect().height,
      row: el.querySelector('.mp-liquid-tokens__row')!.getBoundingClientRect().height,
      transform: getComputedStyle(el.querySelector('input')!).transform,
    }));
  const before = await size();
  await input.fill('Design '.repeat(20).trim());
  await input.press('Enter');
  await page.clock.runFor(220);
  const during = await size();
  expect(during.row).toBeGreaterThan(before.row);
  expect(during.field).toBeGreaterThan(before.field);
  expect(during.field).toBeLessThan(during.row + 16);
  expect(during.transform).toBe('none');
  await page.clock.runFor(3600);
  const after = await size();
  expect(after.field).toBeCloseTo(after.row + 16, 1);
  await input.press('Backspace');
  await page.clock.runFor(6400);
  expect((await size()).field).toBeCloseTo(before.field, 1);
  await expect(input).toBeFocused();
  expect(await page.pageErrors()).toEqual([]);
});
