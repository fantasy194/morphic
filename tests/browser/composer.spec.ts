import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

test.setTimeout(60_000);

const outlineTest = 'one outline separates through an exact concave bridge and rejoins when cleared';
const exponentTest = 'superellipse exponents keep both bodies tangent in single and multiline composers';
const sweepTest = 'the curved fillet stays tangent throughout attachment and separation';
const clockStart = new Date('2026-01-01T00:00:00Z');

test.beforeEach(async ({ page }, testInfo) => {
  if ([outlineTest, exponentTest, sweepTest].includes(testInfo.title))
    await page.clock.install({ time: clockStart });
  const response = await page.goto('/checks/composer.html');
  expect(response?.ok()).toBe(true);
});

test(exponentTest, async ({ page }, info) => {
  const stage = page.getByTestId('primary-stage');
  const input = page.getByRole('textbox', { name: 'Message', exact: true });
  const exponent = page.getByRole('slider', { name: 'Corner exponent' });
  const surface = stage.locator('.mp-composer__surface');
  const control = stage.locator('.mp-composer__control');
  await page.clock.pauseAt(new Date(+clockStart + 60_000));

  const setExponent = async (n: number) => {
    await exponent.focus();
    await exponent.press('Home');
    for (let value = 2; value < n; value += 0.5) await exponent.press('ArrowRight');
    await expect(exponent).toHaveValue(String(n));
  };

  const measure = (n: number, expectBridge: boolean) =>
    stage.evaluate(
      (root, args) => {
        const svg = root.querySelector<SVGSVGElement>('.mp-composer__surface')!;
        const outline = svg.querySelector<SVGPathElement>('path.mp-composer__shape')!;
        const box = svg.viewBox.baseVal;
        const progress = Number(svg.dataset.mpProgress);
        const bodyWidth = box.width - 58 * progress;
        const radius = Math.min(28, box.height / 2, bodyWidth / 2);
        const diagonal = radius * (1 - 0.5 ** (1 / args.n));
        const total = outline.getTotalLength();
        const pointAt = (length: number) => outline.getPointAtLength(Math.max(0, Math.min(total, length)));
        const closest = (x: number, y: number) => {
          let best = 0;
          let distance = Infinity;
          const count = Math.max(1, Math.ceil(total / 0.35));
          for (let i = 0; i <= count; i++) {
            const position = (total * i) / count;
            const point = pointAt(position);
            const candidate = Math.hypot(point.x - x, point.y - y);
            if (candidate < distance) {
              best = position;
              distance = candidate;
            }
          }
          let low = Math.max(0, best - 0.5);
          let high = Math.min(total, best + 0.5);
          for (let i = 0; i < 22; i++) {
            const a = low + (high - low) / 3;
            const b = high - (high - low) / 3;
            const pa = pointAt(a);
            const pb = pointAt(b);
            if (Math.hypot(pa.x - x, pa.y - y) < Math.hypot(pb.x - x, pb.y - y)) high = b;
            else low = a;
          }
          const position = (low + high) / 2;
          const p = pointAt(position);
          return { position, error: Math.hypot(p.x - x, p.y - y) };
        };
        const diagonalError = closest(diagonal, diagonal).error;
        const bridge = svg.querySelector<SVGPathElement>('[data-mp-bridge]');
        if (!args.expectBridge)
          return { diagonalError, path: outline.getAttribute('d'), geometry: svg.dataset.mpGeometry };
        if (!bridge) throw new Error('Expected a bridge in the fused state');
        const values = bridge
          .getAttribute('d')!
          .match(/-?(?:\d+\.?\d*|\.\d+)/g)!
          .map(Number);
        const [ax, ay, , , , , , bx, by] = values;
        const from = closest(ax, ay);
        const to = closest(bx, by);
        const epsilon = 0.2;
        const beforeA = pointAt(from.position - epsilon);
        const atA = pointAt(from.position);
        const afterA = pointAt(from.position + epsilon);
        const a1 = { x: atA.x - beforeA.x, y: atA.y - beforeA.y };
        const a2 = { x: afterA.x - atA.x, y: afterA.y - atA.y };
        const tangentDot = (a1.x * a2.x + a1.y * a2.y) / (Math.hypot(a1.x, a1.y) * Math.hypot(a2.x, a2.y));
        const beforeB = pointAt(to.position - epsilon);
        const afterB = pointAt(to.position + epsilon);
        const tangent = { x: afterB.x - beforeB.x, y: afterB.y - beforeB.y };
        const radial = { x: bx - (box.width - 28), y: by - box.height / 2 };
        const radialDot =
          Math.abs(tangent.x * radial.x + tangent.y * radial.y) /
          (Math.hypot(tangent.x, tangent.y) * Math.hypot(radial.x, radial.y));
        return {
          diagonalError,
          tangentDot,
          radialDot,
          circleError: Math.abs(Math.hypot(radial.x, radial.y) - 22),
          endpointError: Math.max(from.error, to.error),
          geometry: svg.dataset.mpGeometry,
          path: outline.getAttribute('d'),
        };
      },
      { n, expectBridge },
    );

  const assertShape = async (n: number, fused: boolean) => {
    await setExponent(n);
    const geometry = await measure(n, fused);
    expect(geometry.diagonalError).toBeLessThan(0.1);
    expect(geometry.path).not.toMatch(/NaN|Infinity/);
    expect(geometry.geometry).toBe(fused ? 'fused' : 'contained');
    if (fused) {
      if (!('tangentDot' in geometry)) throw new Error('Missing tangency metrics');
      expect(geometry.endpointError).toBeLessThan(0.02);
      expect(geometry.tangentDot).toBeGreaterThan(0.995);
      expect(geometry.radialDot).toBeLessThan(0.025);
      expect(geometry.circleError).toBeLessThan(0.01);
      await expect(surface.locator('[data-mp-seam] path[data-mp-bridge][filter]')).toHaveCount(1);
    }
    return geometry.path;
  };
  const assertSeparated = async (n: number) => {
    await setExponent(n);
    const geometry = await measure(n, false);
    expect(geometry.geometry).toBe('separate');
    expect(geometry.diagonalError).toBeLessThan(0.1);
    expect(geometry.path).not.toMatch(/NaN|Infinity/);
    await expect(surface.locator('circle.mp-composer__shape')).toHaveAttribute('r', '22');
    const action = await stage.getByRole('button', { name: 'Send message' }).boundingBox();
    expect(action?.width).toBeCloseTo(44, 1);
    expect(action?.height).toBeCloseTo(44, 1);
  };

  const exponents = [2, 2.5, 3, 4.5, 5];
  const empty = [];
  for (const n of exponents) empty.push(await assertShape(n, false));
  expect(new Set(empty).size).toBe(exponents.length);
  await input.fill('One line');
  await page.clock.runFor(650);
  await expect(surface).toHaveAttribute('data-mp-geometry', 'fused');
  for (const n of exponents) {
    await assertShape(n, true);
    if (Number.isInteger(n))
      await stage.screenshot({ path: info.outputPath(`composer-${n}-single-joined.png`) });
  }
  await page.clock.runFor(2_500);
  for (const n of exponents) await assertSeparated(n);

  await input.fill('');
  await page.clock.runFor(2_500);
  await expect(surface).toHaveAttribute('data-mp-geometry', 'contained');
  await input.fill('One\nTwo\nThree\nFour\nFive');
  await expect.poll(() => control.evaluate((node) => node.getBoundingClientRect().height)).toBe(56);
  await page.clock.runFor(650);
  await expect
    .poll(() => control.evaluate((node) => node.getBoundingClientRect().height))
    .toBeGreaterThan(110);
  for (const n of exponents) {
    await assertShape(n, true);
    if (Number.isInteger(n))
      await stage.screenshot({ path: info.outputPath(`composer-${n}-multiline-joined.png`) });
  }
  await page.clock.runFor(2_500);
  for (const n of exponents) await assertSeparated(n);
  await stage.screenshot({ path: info.outputPath('composer-5-multiline-separated.png') });
  await page.evaluate(() => {
    document.documentElement.dataset.mpTheme = 'dark';
  });
  await stage.screenshot({ path: info.outputPath('composer-5-multiline-separated-dark.png') });
});

test(sweepTest, async ({ page }, info) => {
  const stage = page.getByTestId('primary-stage');
  const input = page.getByRole('textbox', { name: 'Message', exact: true });
  const exponent = page.getByRole('slider', { name: 'Corner exponent' });
  const surface = stage.locator('.mp-composer__surface');
  const control = stage.locator('.mp-composer__control');
  await page.clock.pauseAt(new Date(+clockStart + 60_000));
  const exponents = [2, 2.5, 3, 3.5, 4.5, 5];
  for (const text of ['Single line', 'One\nTwo\nThree\nFour\nFive']) {
    await input.fill('');
    await page.clock.runFor(2_500);
    await input.fill(text);

    for (const checkpoint of [0.2, 0.35, 0.52, 0.7, 0.84, 0.92]) {
      let progress = Number(await surface.getAttribute('data-mp-progress'));
      for (let step = 0; progress < checkpoint && step < 120; step++) {
        await page.clock.runFor(32);
        progress = Number(await surface.getAttribute('data-mp-progress'));
      }
      expect(progress).toBeGreaterThanOrEqual(checkpoint);
      const liveHeight = await control.evaluate((node) => node.getBoundingClientRect().height);
      const expectedHeight = text.includes('\n') ? 56 + 88 * progress : 56;
      expect(Math.abs(liveHeight - expectedHeight)).toBeLessThan(0.25);
      // Freeze the same spring frame for each profile. Changing the exponent
      // must neither restart nor advance the handoff to the send action.
      for (const n of exponents) {
        await exponent.fill(String(n));
        expect(Number(await surface.getAttribute('data-mp-progress'))).toBe(progress);
        await expect(surface).toHaveAttribute('data-mp-geometry', 'fused');
        const result = await stage.evaluate((root, power) => {
          const svg = root.querySelector<SVGSVGElement>('.mp-composer__surface')!;
          const outline = svg.querySelector<SVGPathElement>('path.mp-composer__shape')!;
          const bridge = svg.querySelector<SVGPathElement>('[data-mp-bridge]')!;
          const values = bridge
            .getAttribute('d')!
            .match(/-?(?:\d+\.?\d*|\.\d+)/g)!
            .map(Number);
          const [ax, ay, , , , , , bx, by] = values;
          const next = bridge.getPointAtLength(0.1);
          const tangent = { x: next.x - ax, y: next.y - ay };
          const width = svg.viewBox.baseVal.width;
          const height = svg.viewBox.baseVal.height;
          const approximateBodyWidth = width - 58 * Number(svg.dataset.mpProgress);
          const r = Math.min(28, height / 2, approximateBodyWidth / 2);
          const bodyX = Number(outline.getAttribute('d')!.match(/H\s*(-?(?:\d+\.?\d*|\.\d+))/)![1]);
          const bodyWidth = bodyX + r;
          const side = ay >= r - 0.01;
          const u = Math.max(0, (ax - (bodyWidth - r)) / r);
          const v = Math.max(0, (r - ay) / r);
          const normal = side ? { x: 1, y: 0 } : { x: u ** (power - 1), y: -(v ** (power - 1)) };
          const tangentError =
            Math.abs(normal.x * tangent.x + normal.y * tangent.y) /
            (Math.hypot(normal.x, normal.y) * Math.hypot(tangent.x, tangent.y));
          const shapeError = side ? Math.abs(ax - bodyWidth) : Math.abs(u ** power + v ** power - 1);
          const circleError = Math.abs(Math.hypot(bx - (width - 28), by - height / 2) - 22);
          const bounds = outline.getBBox();
          return {
            tangentError,
            shapeError,
            circleError,
            rightError: Math.abs(bounds.x + bounds.width - (width - 6)),
          };
        }, n);
        const location = `n=${n}, progress=${progress}, multiline=${text.includes('\n')}`;
        expect(result.tangentError, location).toBeLessThan(0.04);
        expect(result.shapeError, location).toBeLessThan(0.005);
        expect(result.circleError, location).toBeLessThan(0.01);
        expect(result.rightError, location).toBeLessThan(0.3);
        if (n === 5 && [0.2, 0.52, 0.84, 0.92].includes(checkpoint)) {
          await stage.screenshot({
            path: info.outputPath(
              `composer-5-${text.includes('\n') ? 'multiline' : 'single'}-${checkpoint}.png`,
            ),
          });
        }
      }
    }
    await page.clock.runFor(2_500);
    for (const n of exponents) {
      await exponent.fill(String(n));
      await expect(surface).toHaveAttribute('data-mp-geometry', 'separate');
    }
  }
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
  expect(joinedPath?.match(/ A/g)?.length).toBeGreaterThanOrEqual(3);
  expect(joinedPath?.match(/ C/g)?.length).toBeGreaterThanOrEqual(8);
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
  await expect(softSurface.locator('feGaussianBlur')).toHaveAttribute('stdDeviation', '1.6');
  await expect(softSurface.locator('[data-mp-bridge]')).toHaveCount(1);
  await expect(softSurface.locator('[data-mp-seam] path[data-mp-bridge][filter]')).toHaveCount(1);
  await expect(soft.locator('..').locator('.mp-composer__action svg')).not.toHaveAttribute('filter');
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
