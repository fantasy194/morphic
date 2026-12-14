import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

test.setTimeout(60_000);

const outlineTest = 'one outline separates through an exact concave bridge and rejoins when cleared';
const clockStart = new Date('2026-01-01T00:00:00Z');

test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.title === outlineTest) await page.clock.install({ time: clockStart });
  const response = await page.goto('/checks/composer.html');
  expect(response?.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test(outlineTest, async ({ page }, info) => {
  const stage = page.getByTestId('primary-stage');
  const input = page.getByRole('textbox', { name: 'Message', exact: true });
  const surface = stage.locator('.mp-composer__surface');
  await expect(surface).toHaveAttribute('data-mp-geometry', 'contained');
  await expect(page.getByRole('button', { name: 'Voice input' })).toBeEnabled();
  await stage.screenshot({ path: info.outputPath('composer-empty-light.png') });
  const bounds = await stage.boundingBox();
  if (!bounds) throw new Error('Composer stage is not measurable');
  // Keep every captured frame fixed while the locators and screenshot execute.
  await page.clock.pauseAt(new Date(+clockStart + 60_000));

  await input.fill('Hello, Morphic');
  await expect(page.getByRole('button', { name: 'Send message', exact: true }).first()).toBeEnabled();
  await page.clock.runFor(650);
  let progress = Number(await surface.getAttribute('data-mp-progress'));
  for (let frames = 0; progress <= 0.78 && frames < 40; frames += 1) {
    await page.clock.runFor(16);
    progress = Number(await surface.getAttribute('data-mp-progress'));
  }
  expect(progress).toBeGreaterThan(0.78);
  await expect(surface).toHaveAttribute('data-mp-geometry', 'fused');
  await expect(surface.locator('[data-mp-bridge]')).toHaveCount(1);
  const joinedPath = await surface.locator('path.mp-composer__shape').getAttribute('d');
  expect(joinedPath?.match(/ A/g)?.length).toBeGreaterThanOrEqual(5);
  await page.screenshot({ path: info.outputPath('composer-fused-light.png'), clip: bounds });
  await page.clock.runFor(2_500);
  await expect(surface).toHaveAttribute('data-mp-geometry', 'separate');
  await page.screenshot({ path: info.outputPath('composer-separated-light.png'), clip: bounds });

  await page.evaluate(() => {
    document.documentElement.dataset.mpTheme = 'dark';
  });
  await expect
    .poll(() =>
      surface.locator('path.mp-composer__shape').evaluate((element) => getComputedStyle(element).fill),
    )
    .toBe('rgb(41, 41, 50)');
  await page.screenshot({ path: info.outputPath('composer-separated-dark.png'), clip: bounds });
  await input.fill('');
  await expect(page.getByRole('button', { name: 'Voice input' })).toBeEnabled();
  await page.clock.runFor(500);
  await expect(surface).toHaveAttribute('data-mp-geometry', 'fused');
  await expect(surface.locator('[data-mp-bridge]')).toHaveCount(1);
  await page.clock.runFor(2_500);
  await expect(surface).toHaveAttribute('data-mp-geometry', 'contained');
  expect(Number(await surface.getAttribute('data-mp-progress'))).toBe(0);
  await expect
    .poll(() =>
      surface.locator('path.mp-composer__shape').evaluate((element) => getComputedStyle(element).fill),
    )
    .toBe('rgb(41, 41, 50)');
  await page.screenshot({ path: info.outputPath('composer-empty-dark.png'), clip: bounds });
});

test('keyboard and IME preserve multiline text and send only after composition', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Message', exact: true });
  await input.fill('One');
  await input.press('Shift+Enter');
  await input.pressSequentially('Two');
  await expect(input).toHaveValue('One\nTwo');
  const control = page.getByTestId('primary-stage').locator('.mp-composer__control');
  await expect
    .poll(() => control.evaluate((node) => node.getBoundingClientRect().height))
    .toBeGreaterThan(56);
  await expect(page.getByTestId('sent')).toHaveText('[]');

  await input.evaluate((node) => {
    node.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '拼' }));
    node.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        bubbles: true,
        cancelable: true,
        isComposing: true,
      }),
    );
  });
  await expect(page.getByTestId('sent')).toHaveText('[]');
  await input.evaluate((node) =>
    node.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '拼' })),
  );
  await input.press('Enter');
  await expect(page.getByTestId('sent')).toHaveText('["One\\nTwo"]');
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
});

test('controlled refusal, disabled state, voice and attachment remain honest', async ({ page }) => {
  const frozen = page.getByRole('textbox', { name: 'Rejected draft' });
  await frozen.fill('Changed');
  await expect(frozen).toHaveValue('Fixed');
  await expect(page.getByTestId('rejected-changes')).not.toHaveText('0');
  await frozen.press('Enter');
  await expect(frozen).toHaveValue('Fixed');
  await expect(page.getByText('Message not sent. Please try again.')).toBeVisible();
  await expect(frozen).toHaveAttribute('aria-describedby', /mp-composer-error-/);
  const retained = page.getByRole('textbox', { name: 'Refused clear' });
  await retained.press('Enter');
  await expect(retained).toHaveValue('Parent retains');
  await expect(page.getByTestId('clear-requests')).toHaveText('1');
  const replaced = page.getByRole('textbox', { name: 'Replaced draft' });
  await replaced.press('Enter');
  await expect(replaced).toHaveValue('Follow-up');

  const disabled = page.getByRole('textbox', { name: 'Disabled draft' });
  await expect(disabled).toBeDisabled();
  await expect(disabled.locator('..').getByRole('button', { name: 'Send message' })).toBeDisabled();
  await expect(disabled.locator('..').getByRole('button', { name: 'Add attachment' })).toBeDisabled();

  await page.getByRole('button', { name: 'Voice input' }).click();
  await expect(page.getByTestId('voice')).toHaveText('1');
  await page.getByRole('button', { name: 'Add prompt' }).click();
  await expect(page.getByRole('textbox', { name: 'Message', exact: true })).toHaveValue('prompt');
  await expect(page.getByRole('button', { name: 'Voice input' })).toHaveCount(0);
  await expect(
    page
      .getByRole('textbox', { name: 'Async draft' })
      .locator('..')
      .getByRole('button', { name: 'Voice input' }),
  ).toHaveCount(0);
});

test('pending sends cannot duplicate or erase a newer draft and failed sends stay editable', async ({
  page,
}) => {
  const input = page.getByRole('textbox', { name: 'Async draft' });
  await input.fill('First');
  await input.press('Enter');
  await expect(page.getByTestId('async-sent')).toHaveText('First');
  await expect(page.getByTestId('attempts')).toHaveText('1');
  await expect(input.locator('..').getByRole('button', { name: 'Sending message' })).toBeDisabled();
  await input.fill('Edited while sending');
  await input.press('Enter');
  await expect(page.getByTestId('attempts')).toHaveText('1');
  await page.getByRole('button', { name: 'Accept send' }).click();
  await expect(input).toHaveValue('Edited while sending');

  await input.press('Enter');
  await expect(page.getByTestId('attempts')).toHaveText('2');
  await page.getByRole('button', { name: 'Reject send' }).click();
  await expect(input).toHaveValue('Edited while sending');
  await expect(input.locator('../..').getByText('Message not sent. Please try again.')).toBeVisible();
  await input.fill('Retry');
  await expect(input.locator('../..').getByText('Message not sent. Please try again.')).toHaveCount(0);
  await input.press('Enter');
  await expect(page.getByTestId('attempts')).toHaveText('3');
  await page.getByRole('button', { name: 'Fail send' }).click();
  await expect(input).toHaveValue('Retry');
  await expect(input.locator('../..').getByText('Message not sent. Please try again.')).toBeVisible();
});

test('resolving after unmount does not clear the host draft', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Async draft' });
  await input.fill('Waiting');
  await input.press('Enter');
  await expect(page.getByTestId('async-sent')).toHaveText('Waiting');
  await page.getByRole('button', { name: 'Unmount async composer' }).click();
  await expect(input).toHaveCount(0);
  await page.getByRole('button', { name: 'Accept send' }).click();
  await expect(page.getByTestId('async-draft')).toHaveText('Waiting');
});

test('native form reset and reduced motion keep the correct state', async ({ page }) => {
  const formDraft = page.getByRole('textbox', { name: 'Form draft' });
  await formDraft.fill('Changed');
  const formValues = await page.locator('#composer-reset').evaluate((element) => {
    const form = element as HTMLFormElement;
    form.reset();
    return Object.fromEntries(new FormData(form).entries());
  });
  expect(formValues).toEqual({ message: 'Original' });
  await expect(formDraft).toHaveValue('Original');

  const reduced = page.getByRole('textbox', { name: 'Reduced draft' });
  await reduced.fill('Still');
  await expect(reduced.locator('..').locator('.mp-composer__surface')).toHaveAttribute(
    'data-mp-geometry',
    'separate',
  );
  const sharp = page.getByRole('textbox', { name: 'Sharp draft' });
  await sharp.fill('Sharp');
  const sharpSurface = sharp.locator('..').locator('.mp-composer__surface');
  await expect.poll(() => sharpSurface.getAttribute('data-mp-geometry')).toBe('fused');
  await expect(sharpSurface.locator('[data-mp-bridge]')).toHaveCount(0);
  const soft = page.getByRole('textbox', { name: 'Soft draft' });
  await soft.fill('Soft');
  const softSurface = soft.locator('..').locator('.mp-composer__surface');
  await expect.poll(() => softSurface.getAttribute('data-mp-geometry')).toBe('fused');
  await expect(softSurface.locator('feGaussianBlur')).toHaveAttribute('stdDeviation', '1.5');
  await expect(softSurface.locator('[data-mp-bridge]')).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const primary = page.getByRole('textbox', { name: 'Message', exact: true });
  await primary.fill('OS preference');
  await expect(primary.locator('..').locator('.mp-composer__surface')).toHaveAttribute(
    'data-mp-geometry',
    'separate',
  );
});

test.describe('touch', () => {
  test.use({ hasTouch: true });
  test('the optional action and send work on a touch device', async ({ page }) => {
    const input = page.getByRole('textbox', { name: 'Message', exact: true });
    await page.getByRole('button', { name: 'Add prompt' }).tap();
    await expect(input).toHaveValue('prompt');
    await page.getByRole('button', { name: 'Send message', exact: true }).first().tap();
    await expect(page.getByTestId('sent')).toHaveText('["prompt"]');
    await expect(input).toHaveValue('');
  });
});

test('long drafts stay bounded and usable at a narrow width', async ({ page }, info) => {
  await page.setViewportSize({ width: 260, height: 850 });
  const input = page.getByRole('textbox', { name: 'Message', exact: true });
  await input.fill('Long message '.repeat(100));
  const stage = page.getByTestId('primary-stage');
  const control = stage.locator('.mp-composer__control');
  await expect
    .poll(() => control.evaluate((node) => node.getBoundingClientRect().height))
    .toBeGreaterThan(100);
  await expect
    .poll(async () => Number(await stage.locator('.mp-composer__surface').getAttribute('data-mp-progress')))
    .toBeGreaterThan(0.7);
  await expect(stage.locator('.mp-composer__surface')).toHaveAttribute('data-mp-geometry', 'fused');
  const tangency = await stage.locator('[data-mp-bridge]').evaluate((node) => {
    const path = node as SVGPathElement;
    const values = path
      .getAttribute('d')!
      .match(/-?(?:\d+\.?\d*|\.\d+)/g)!
      .map(Number);
    const [ax, ay, radius, , , , , bx, by] = values;
    const centerX = ax + radius;
    const angle = Math.atan2(by - ay, bx - centerX);
    const length = radius * (Math.PI - angle);
    const start = path.getPointAtLength(0.1);
    const beforeEnd = path.getPointAtLength(Math.max(0, length - 0.1));
    const tangent = { x: bx - beforeEnd.x, y: by - beforeEnd.y };
    const box = path.ownerSVGElement!.viewBox.baseVal;
    const radial = { x: bx - (box.width - 28), y: by - box.height / 2 };
    const dot = Math.abs(tangent.x * radial.x + tangent.y * radial.y);
    return {
      sideDeviation: Math.abs(start.x - ax) / 0.1,
      circleDeviation: dot / (Math.hypot(tangent.x, tangent.y) * Math.hypot(radial.x, radial.y)),
    };
  });
  expect(tangency.sideDeviation).toBeLessThan(0.06);
  expect(tangency.circleDeviation).toBeLessThan(0.06);
  await stage.screenshot({ path: info.outputPath('composer-long-fused-260.png') });
  await expect
    .poll(() => control.evaluate((node) => node.getBoundingClientRect().height))
    .toBeLessThanOrEqual(144);
  await expect
    .poll(() => stage.locator('.mp-composer__surface').getAttribute('data-mp-geometry'))
    .toBe('separate');
  const path = await stage.locator('path.mp-composer__shape').getAttribute('d');
  expect(path).not.toMatch(/NaN|Infinity/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(260);
  await expect(stage.getByRole('button', { name: 'Send message' })).toBeVisible();
  await stage.screenshot({ path: info.outputPath('composer-long-260.png') });
  await input.press('Enter');
  await expect(input).toHaveValue('');
});

test('multiline field resizes when available width changes', async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 850 });
  const input = page.getByRole('textbox', { name: 'Message', exact: true });
  const control = page.getByTestId('primary-stage').locator('.mp-composer__control');
  await input.fill('A line with a few words that wraps as the container changes size.');
  const wideHeight = await control.evaluate((node) => node.getBoundingClientRect().height);
  await page.setViewportSize({ width: 260, height: 850 });
  await expect
    .poll(() => control.evaluate((node) => node.getBoundingClientRect().height))
    .toBeGreaterThan(wideHeight);
  await expect(input).toHaveValue('A line with a few words that wraps as the container changes size.');
});

test('narrow widths and both themes remain usable and accessible', async ({ page }, info) => {
  const stage = page.getByTestId('primary-stage');
  const input = page.getByRole('textbox', { name: 'Message', exact: true });
  for (const width of [260, 320, 430]) {
    await page.setViewportSize({ width, height: 850 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate((name) => {
        document.documentElement.dataset.mpTheme = name;
      }, theme);
      await input.fill('A message');
      await expect
        .poll(() => stage.locator('.mp-composer__surface').getAttribute('data-mp-geometry'))
        .toBe('separate');
      await expect
        .poll(async () =>
          Number(await stage.locator('.mp-composer__surface').getAttribute('data-mp-progress')),
        )
        .toBe(1);
      await expect(stage.locator('circle.mp-composer__shape')).toHaveCount(1);
      await expect(input).toBeVisible();
      await expect(page.getByRole('button', { name: 'Send message', exact: true }).first()).toBeEnabled();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await stage.screenshot({ path: info.outputPath(`composer-${width}-${theme}.png`) });
    }
  }
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
});

test('the changing outline stays inside the field and follows the send disk on every sampled frame', async ({
  page,
}) => {
  const stage = page.getByTestId('primary-stage');
  const input = page.getByRole('textbox', { name: 'Message', exact: true });
  const sample = async () =>
    stage.evaluate(async (root) => {
      const svg = root.querySelector<SVGSVGElement>('.mp-composer__surface')!;
      const frames = [];
      const start = performance.now();
      do {
        await new Promise(requestAnimationFrame);
        const path = svg.querySelector<SVGPathElement>('path.mp-composer__shape')!;
        const box = path.getBBox();
        const p = Number(svg.dataset.mpProgress);
        const width = svg.viewBox.baseVal.width;
        const offset = box.x + box.width - (width - 6);
        if (svg.dataset.mpGeometry === 'fused') frames.push({ p, offset });
        if (p > 0.68) break;
      } while (performance.now() - start < 1000);
      return frames;
    });
  await input.fill('A short draft');
  const frames = await sample();
  expect(frames.some((frame) => frame.p < 0.35)).toBe(true);
  for (const frame of frames) expect(Math.abs(frame.offset)).toBeLessThan(0.3);
});
