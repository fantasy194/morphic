import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  const response = await page.goto('/checks/prompt05.html');
  expect(response?.ok()).toBe(true);
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
});

test('the suggestion travels to a true tangent before the current selection is inserted', async ({
  page,
}) => {
  const stage = page.getByTestId('accepted');
  const field = stage.getByRole('textbox', { name: 'Draft' });
  const suggestion = stage.getByRole('button', { name: 'Summarize blockers' });
  await field.focus();
  await field.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(7, 14));
  const originalBox = await field.boundingBox();
  await suggestion.click();
  const visual = stage.locator('[data-mp-prompt-flight]');
  await expect(visual).toHaveAttribute('data-mp-prompt-flight', 'travel');
  await expect(field).toHaveValue('Review pending work');
  await expect(field).toBeFocused();
  await page.clock.runFor(180);
  await expect(field).toHaveValue('Review pending work');
  const duringBox = await field.boundingBox();
  expect(duringBox).toEqual(originalBox);
  expect(await field.evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([
    7, 14,
  ]);
  await expect(visual).not.toHaveAttribute('filter');
  await expect(field).toHaveCSS('filter', 'none');

  let hasBridge = false;
  for (let i = 0; i < 40; i++) {
    await page.clock.runFor(40);
    if ((await visual.locator('path[data-mp-bridge]').count()) > 0) {
      hasBridge = true;
      break;
    }
  }
  expect(hasBridge).toBe(true);
  const values = await visual.locator('path[data-mp-bridge]').getAttribute('d');
  expect(values).not.toMatch(/NaN|Infinity/);
  const geometry = await visual.locator('path[data-mp-bridge]').evaluate((node) => {
    const path = node as SVGPathElement;
    const values = path
      .getAttribute('d')!
      .match(/-?(?:\d+\.?\d*|\.\d+)/g)!
      .map(Number);
    const [ax, ay, r, , , , , bx, by] = values;
    const [cx, cy] = (() => {
      const art = path.closest('svg')!;
      const surface = art.querySelector<SVGPathElement>('.mp-ai-composer__material')!;
      const box = surface.getBBox();
      const matrix = surface.transform.baseVal.consolidate()!.matrix;
      return [box.x + box.width / 2 + matrix.e, box.y + box.height / 2 + matrix.f];
    })();
    const first = path.getPointAtLength(0.08);
    const tangent = [first.x - ax, first.y - ay];
    const radial = [ax - cx, ay - cy];
    const radialDot =
      Math.abs(tangent[0] * radial[0] + tangent[1] * radial[1]) /
      (Math.hypot(...tangent) * Math.hypot(...radial));
    const angle = Math.atan2(ay - (by - r), ax - bx);
    const nearLine = path.getPointAtLength(r * (Math.PI / 2 - angle) - 0.08);
    const lineDot = Math.abs(by - nearLine.y) / Math.hypot(bx - nearLine.x, by - nearLine.y);
    return { r, bx, by, radialDot, lineDot };
  });
  expect(geometry.r).toBeGreaterThan(0);
  expect(geometry.radialDot).toBeLessThan(0.03);
  expect(geometry.lineDot).toBeLessThan(0.03);
  await page.clock.runFor(4_000);
  await expect(field).toHaveValue('Review blocked tasks work');
  await expect(stage.getByTestId('accepted-list')).toHaveText('["blockers"]');
  await expect(visual).toHaveCount(0);
  expect(await field.evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([
    20, 20,
  ]);
});

test('typing, Escape, external replacement and form reset cancel pending work', async ({ page }) => {
  const stage = page.getByTestId('accepted');
  const field = stage.getByRole('textbox', { name: 'Draft' });
  const button = stage.getByRole('button', { name: 'Summarize blockers' });
  await field.focus();
  await button.click();
  await page.clock.runFor(160);
  await field.fill('Keep my own text');
  await page.clock.runFor(2_000);
  await expect(field).toHaveValue('Keep my own text');
  await expect(stage.getByTestId('accepted-list')).toHaveText('[]');
  await field.focus();
  await field.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(6, 6));
  await button.click();
  await page.clock.runFor(160);
  await field.press('ArrowLeft');
  await page.clock.runFor(2_000);
  await expect(field).toHaveValue('Keep my own text');
  expect(await field.evaluate((el: HTMLTextAreaElement) => el.selectionStart)).toBe(5);
  await button.click();
  await page.clock.runFor(160);
  await field.press('Escape');
  await page.clock.runFor(2_000);
  await expect(field).toHaveValue('Keep my own text');
  await button.click();
  await page.clock.runFor(160);
  await page.setViewportSize({ width: 980, height: 800 });
  await page.clock.runFor(2_000);
  await expect(field).toHaveValue('Keep my own text');
  await expect(stage.locator('[data-mp-prompt-flight]')).toHaveCount(0);
  await button.click();
  await page.clock.runFor(160);
  await stage.getByRole('button', { name: 'Replace externally' }).click();
  await page.clock.runFor(2_000);
  await expect(field).toHaveValue('External replacement');

  const form = page.getByTestId('form');
  const original = form.getByRole('textbox', { name: 'Form draft' });
  await original.fill('Changed');
  await form.getByRole('button', { name: 'Summarize blockers' }).click();
  await page.clock.runFor(160);
  await page.locator('#prompt-form').evaluate((node: HTMLFormElement) => node.reset());
  await page.clock.runFor(2_000);
  await expect(original).toHaveValue('Initial');
  await expect(form.locator('[data-mp-prompt-flight]')).toHaveCount(0);
  expect(
    await page.locator('#prompt-form').evaluate((node: HTMLFormElement) => new FormData(node).get('prompt')),
  ).toBe('Initial');
});

test('a long insertion grows the textarea while the bridge keeps its original pixel coordinates', async ({
  page,
}) => {
  const stage = page.getByTestId('long');
  const field = stage.getByRole('textbox', { name: 'Long draft' });
  const initialHeight = await field.evaluate((node) => node.getBoundingClientRect().height);
  await stage.getByRole('button', { name: 'Insert detailed prompt' }).click();
  for (let i = 0; i < 45; i++) {
    await page.clock.runFor(40);
    if ((await field.inputValue()).length > 0) break;
  }
  expect((await field.inputValue()).length).toBeGreaterThan(200);
  await page.clock.runFor(96);
  const midHeight = await field.evaluate((node) => node.getBoundingClientRect().height);
  expect(midHeight).toBeGreaterThan(initialHeight);
  expect(midHeight).toBeLessThan(132);
  const plane = stage.locator('.mp-ai-composer__flight');
  await expect(plane).toHaveAttribute('data-mp-prompt-flight', 'merge');
  const proportions = await plane.evaluate((node) => {
    const svg = node as SVGSVGElement;
    const box = svg.getBoundingClientRect();
    return [box.width / svg.viewBox.baseVal.width, box.height / svg.viewBox.baseVal.height];
  });
  expect(proportions[0]).toBeCloseTo(1, 2);
  expect(proportions[1]).toBeCloseTo(1, 2);
  await page.clock.runFor(4_000);
  await expect(plane).toHaveCount(0);
  expect(await field.evaluate((node) => node.getBoundingClientRect().height)).toBe(132);
});

test('a controlled rejection preserves the field and returns the suggestion', async ({ page }) => {
  const stage = page.getByTestId('refused');
  const field = stage.getByRole('textbox', { name: 'Refused' });
  await field.focus();
  await field.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(2, 2));
  await stage.getByRole('button', { name: 'Summarize blockers' }).click();
  await page.clock.runFor(3_000);
  await expect(field).toHaveValue('Held');
  await expect(stage.getByTestId('rejected-count')).toHaveText('1');
  await expect(stage.getByTestId('rejected-inserted')).toHaveText('0');
  await expect(stage.locator('.mp-ai-composer__announcement')).toHaveText('Suggestion was not inserted.');
  await expect(stage.locator('[data-mp-prompt-flight]')).toHaveCount(0);
});

test('composition, readonly limits, disabled and unmount do not insert a pending prompt', async ({
  page,
}) => {
  const stage = page.getByTestId('accepted');
  const field = stage.getByRole('textbox', { name: 'Draft' });
  await field.focus();
  await field.dispatchEvent('compositionstart');
  await stage.getByRole('button', { name: 'Summarize blockers' }).dispatchEvent('click');
  await page.clock.runFor(2_000);
  await expect(field).toHaveValue('Review pending work');
  await field.dispatchEvent('compositionend');
  await stage.getByRole('button', { name: 'Toggle disabled' }).click();
  await expect(stage.getByRole('button', { name: 'Summarize blockers' })).toBeDisabled();
  await stage.getByRole('button', { name: 'Toggle disabled' }).click();
  await field.focus();
  await stage.getByRole('button', { name: 'Draft a summary' }).click();
  await page.clock.runFor(160);
  await stage.getByRole('button', { name: 'Unmount' }).click();
  await page.clock.runFor(2_000);
  await expect(stage.getByTestId('accepted-list')).toHaveText('[]');

  const limited = page.getByTestId('limited');
  await limited.getByRole('button', { name: 'Summarize blockers' }).click();
  await expect(limited.getByRole('textbox', { name: 'Limited' })).toHaveValue('1234');
  await expect(limited.getByRole('status')).toHaveText('Suggestion was not inserted.');
  const readonly = page.getByTestId('readonly');
  await expect(readonly.getByRole('textbox', { name: 'Read only' })).toHaveAttribute('readonly', '');
  await expect(readonly.getByRole('button', { name: 'Summarize blockers' })).toBeDisabled();
});

test('a second suggestion replaces the pending flight without inserting the first', async ({ page }) => {
  const stage = page.getByTestId('accepted');
  const field = stage.getByRole('textbox', { name: 'Draft' });
  await field.focus();
  await field.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(0, el.value.length));
  await stage.getByRole('button', { name: 'Summarize blockers' }).click();
  await page.clock.runFor(160);
  await stage.getByRole('button', { name: 'Draft a summary' }).click();
  await page.clock.runFor(4_000);
  await expect(field).toHaveValue('iteration summary');
  await expect(stage.getByTestId('accepted-list')).toHaveText('["summary"]');
});

test('hover and press move the material while keeping the label and hit target fixed', async ({ page }) => {
  // CSS transitions run on the compositor clock, which is separate from the
  // fake animation clock used to inspect the flying SVG in the other tests.
  await page.clock.resume();
  const stage = page.getByTestId('accepted');
  const button = stage.getByRole('button', { name: 'Summarize blockers' });
  const icon = button.locator('svg');
  const buttonBox = await button.boundingBox();
  const iconBox = await icon.boundingBox();
  const scale = () =>
    button.evaluate((node) => {
      const transform = getComputedStyle(node, '::before').transform;
      return transform === 'none' ? 1 : new DOMMatrixReadOnly(transform).a;
    });
  await button.hover();
  await expect.poll(scale).toBeGreaterThan(1.005);
  expect(await button.boundingBox()).toEqual(buttonBox);
  expect(await icon.boundingBox()).toEqual(iconBox);
  await page.mouse.down();
  await expect.poll(scale).toBeLessThan(0.995);
  expect(await button.boundingBox()).toEqual(buttonBox);
  expect(await icon.boundingBox()).toEqual(iconBox);
  await page.mouse.move(1, 1);
  await page.mouse.up();

  await stage.evaluate((node) => node.style.setProperty('--mp-feedback', '0'));
  await button.hover();
  await expect.poll(scale).toBeCloseTo(1, 2);
  const reduced = page.getByTestId('reduced').getByRole('button', { name: 'Summarize blockers' });
  await reduced.hover();
  expect(await reduced.evaluate((node) => getComputedStyle(node, '::before').transform)).toBe('none');
});

test('reduced motion inserts immediately by keyboard and stays usable across themes', async ({ page }) => {
  const stage = page.getByTestId('reduced');
  const field = stage.getByRole('textbox', { name: 'Reduced' });
  await field.focus();
  await field.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(2, 2));
  const button = stage.getByRole('button', { name: 'Summarize blockers' });
  await button.focus();
  await button.press('Enter');
  await expect(field).toHaveValue('A blocked tasks');
  await expect(field).toBeFocused();
  await expect(stage.locator('[data-mp-prompt-flight]')).toHaveCount(0);
  await page.clock.resume();
  for (const theme of ['light', 'dark']) {
    await page.evaluate((name) => (document.documentElement.dataset.mpTheme = name), theme);
    await page.setViewportSize({ width: 320, height: 780 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const results = await new AxeBuilder({ page }).include('[data-testid="reduced"]').analyze();
    expect(results.violations).toEqual([]);
  }
});
