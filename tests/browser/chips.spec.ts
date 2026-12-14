import { expect, test, type Locator } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

const button = (group: Locator, name: string) => group.getByRole('button', { name, exact: true });

test('controlled and uncontrolled groups expose real multiple selection and respect rejected changes', async ({
  page,
}) => {
  await page.goto('/checks/chips.html');
  const controlled = page.getByRole('group', { name: 'Controlled filters', exact: true });
  await expect(controlled).toHaveAttribute('data-geometry', 'true');
  await expect(button(controlled, 'Alpha')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(controlled, 'Bravo')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(controlled, 'Charlie')).toHaveAttribute('aria-pressed', 'false');
  await expect(button(controlled, 'Delta')).toBeDisabled();
  await expect(controlled.locator('[data-mp-chip-bridge]')).toHaveCount(1);

  // A cancelled pointer sequence never commits a selection on pointer down.
  await button(controlled, 'Alpha').dispatchEvent('pointerdown', { pointerId: 41, button: 0 });
  await button(controlled, 'Alpha').dispatchEvent('pointercancel', { pointerId: 41, button: 0 });
  await expect(button(controlled, 'Alpha')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('controlled-changes')).toHaveText('0');

  await button(controlled, 'Alpha').click();
  await expect(button(controlled, 'Alpha')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('controlled-value')).toHaveText('bravo');
  await expect(controlled.locator('[data-mp-chip-bridge]')).toHaveCount(0);
  await button(controlled, 'Bravo').focus();
  await page.keyboard.press('Space');
  await expect(button(controlled, 'Bravo')).toHaveAttribute('aria-pressed', 'false');
  await expect(button(controlled, 'Bravo')).toBeFocused();
  await expect(page.getByTestId('controlled-changes')).toHaveText('2');
  await button(controlled, 'Delta').evaluate((element: HTMLButtonElement) => element.click());
  await expect(page.getByTestId('controlled-changes')).toHaveText('2');

  const uncontrolled = page.getByRole('group', { name: 'Uncontrolled filters' });
  await button(uncontrolled, 'Charlie').click();
  await expect(button(uncontrolled, 'Charlie')).toHaveAttribute('aria-pressed', 'true');
  await button(uncontrolled, 'Bravo').click();
  await expect(button(uncontrolled, 'Bravo')).toHaveAttribute('aria-pressed', 'false');
  await expect(button(uncontrolled, 'Alpha')).toHaveAttribute('aria-pressed', 'true');

  const rejected = page.getByRole('group', { name: 'Rejected filters' });
  await button(rejected, 'Bravo').click();
  await expect(page.getByTestId('rejected-changes')).toHaveText('1');
  await expect(button(rejected, 'Bravo')).toHaveAttribute('aria-pressed', 'false');
  await expect(rejected.locator('[data-mp-chip-bridge]')).toHaveCount(0);
  const disabled = page.getByRole('group', { name: 'Disabled group' });
  await expect(button(disabled, 'Alpha')).toBeDisabled();
  await expect(button(disabled, 'Bravo')).toBeDisabled();
  await expect(button(page.getByRole('group', { name: 'Icon filters' }), 'Nearby')).toBeVisible();
});

test('bridge paths use exact arcs and connect adjacent selected chips only on the same row', async ({
  page,
}) => {
  await page.goto('/checks/chips.html');
  const group = page.getByRole('group', { name: 'Wrapped filters' });
  await expect(group).toHaveAttribute('data-geometry', 'true');
  const expectedCount = () =>
    group.locator('button').evaluateAll(
      (buttons) =>
        buttons.slice(0, -1).filter((button, index) => {
          const first = button.getBoundingClientRect();
          const second = buttons[index + 1].getBoundingClientRect();
          return Math.abs(first.top + first.height / 2 - second.top - second.height / 2) < 1;
        }).length,
    );
  const paths = group.locator('[data-mp-chip-bridge]');
  await expect(paths).toHaveCount(await expectedCount());
  expect(await expectedCount()).toBeGreaterThan(0);
  expect(await expectedCount()).toBeLessThan(4);
  for (const path of await paths.all()) {
    await expect(path).toHaveAttribute('d', /^M.+ A.+ 0 0 0 .+ L.+ A.+ 0 0 0 .+ Z$/);
    await expect(path).toHaveAttribute('filter', /^url\(#mp-chip-blur-/);
    const endpoints = await path.evaluate((element) => ({
      from: element.getAttribute('data-from'),
      to: element.getAttribute('data-to'),
    }));
    const first = group.locator(
      `button:nth-of-type(${['alpha', 'bravo', 'charlie', 'delta', 'echo'].indexOf(endpoints.from!) + 1})`,
    );
    const second = group.locator(
      `button:nth-of-type(${['alpha', 'bravo', 'charlie', 'delta', 'echo'].indexOf(endpoints.to!) + 1})`,
    );
    const [a, b] = await Promise.all([first.boundingBox(), second.boundingBox()]);
    expect(Math.abs(a!.y + a!.height / 2 - (b!.y + b!.height / 2))).toBeLessThan(1);
  }
  await expect(group.locator('svg.mp-filter-chip-paint text, svg.mp-filter-chip-paint button')).toHaveCount(
    0,
  );
  await expect(group.getByRole('button', { pressed: true })).toHaveCount(5);

  await page.getByRole('button', { name: 'Make wide' }).click();
  await expect.poll(async () => paths.count()).toBe(await expectedCount());
  expect(await expectedCount()).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Make narrow' }).click();
  await expect.poll(async () => paths.count()).toBe(await expectedCount());
});

test('the measured bridge follows a live direction change without connecting other chips', async ({
  page,
}) => {
  await page.goto('/checks/chips.html');
  const group = page.getByRole('group', { name: 'Controlled filters', exact: true });
  const path = group.locator('[data-mp-chip-bridge]');
  await expect(path).toHaveCount(1);
  const offset = () =>
    group.evaluate((element) => {
      const [first, second] = Array.from(element.querySelectorAll<HTMLButtonElement>('button'));
      const bridge = element.querySelector<SVGPathElement>('[data-mp-chip-bridge]')!.getBoundingClientRect();
      const a = first.getBoundingClientRect();
      const b = second.getBoundingClientRect();
      const left = a.left < b.left ? a : b;
      const right = a.left < b.left ? b : a;
      return Math.abs(bridge.left + bridge.width / 2 - (left.right + right.left) / 2);
    });
  await expect.poll(offset).toBeLessThan(1);
  await page.locator('main').evaluate((element) => {
    element.setAttribute('dir', 'rtl');
  });
  await expect.poll(offset).toBeLessThan(1);
  await expect(path).toHaveAttribute('data-from', 'alpha');
  await expect(path).toHaveAttribute('data-to', 'bravo');
});

test('blur is local to the bridge and reduced motion snaps the geometry', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/chips.html');
  const group = page.getByRole('group', { name: 'Controlled filters', exact: true });
  const path = group.locator('[data-mp-chip-bridge]');
  await expect(path).toHaveCount(1);
  await expect(path).toHaveAttribute('filter', /^url\(/);
  await page.getByRole('button', { name: 'Toggle blur' }).click();
  await expect(path).not.toHaveAttribute('filter');
  await button(group, 'Bravo').click();
  await expect(path).toHaveCount(0);
  await button(group, 'Bravo').click();
  await expect(path).toHaveCount(1);
  await expect(path).not.toHaveAttribute('filter');
  await page.getByRole('button', { name: 'Toggle blur' }).click();
  await expect(path).toHaveAttribute('filter', /^url\(/);
  await page.getByRole('button', { name: 'Toggle radius' }).click();
  await expect(path).toHaveAttribute('d', / A3 3 0 0 0 /);
  const gap = await group.locator('button').evaluateAll((buttons) => {
    const first = buttons[0].getBoundingClientRect();
    const second = buttons[1].getBoundingClientRect();
    return second.left - first.right;
  });
  expect(gap).toBeLessThan(3);
});

test('deselection narrows the fillet and briefly softens the separating neck', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/checks/chips.html');
  const group = page.getByRole('group', { name: 'Controlled filters', exact: true });
  await expect(group.locator('[data-mp-chip-bridge]')).toHaveCount(1);
  const samples = await group.evaluate(async (element) => {
    const read = () => {
      const path = element.querySelector<SVGPathElement>('[data-mp-chip-bridge]');
      const d = path?.getAttribute('d') ?? '';
      const radius = Number(d.match(/\bA([\d.e+-]+)/)?.[1] ?? 0);
      const blur = Number(
        path?.parentElement?.querySelector('feGaussianBlur')?.getAttribute('stdDeviation') ?? 0,
      );
      return { radius, blur, exists: Boolean(path) };
    };
    const initial = read();
    const frames = [];
    element.querySelectorAll<HTMLButtonElement>('button')[1].click();
    for (let index = 0; index < 50; index++) {
      await new Promise(requestAnimationFrame);
      frames.push(read());
      if (!frames.at(-1)?.exists) break;
    }
    return { initial, frames };
  });
  expect(samples.initial.radius).toBeGreaterThan(0);
  expect(
    samples.frames.some((frame) => frame.radius > 0 && frame.radius < samples.initial.radius * 0.9),
  ).toBe(true);
  expect(samples.frames.some((frame) => frame.blur > samples.initial.blur)).toBe(true);
  expect(samples.frames.at(-1)?.exists).toBe(false);
  await expect(button(group, 'Bravo')).toHaveAttribute('aria-pressed', 'false');
});

test('rapidly reversing a selection finishes at the latest confirmed state', async ({ page }) => {
  await page.goto('/checks/chips.html');
  const group = page.getByRole('group', { name: 'Controlled filters', exact: true });
  const bravo = button(group, 'Bravo');
  const path = group.locator('[data-mp-chip-bridge]');
  await expect(path).toHaveCount(1);
  await bravo.click();
  await expect(bravo).toHaveAttribute('aria-pressed', 'false');
  await bravo.click();
  await expect(bravo).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(async () => {
      if ((await path.count()) === 0) return 0;
      const d = await path.getAttribute('d');
      return Number(d?.match(/\bA([\d.e+-]+)/)?.[1] ?? 0);
    })
    .toBe(16);
  await expect(path).toHaveCount(1);
});

test('the example filters its sample data and rolls the real match count', async ({ page }) => {
  await page.goto('/checks/chips.html');
  const example = page.getByTestId('places-demo');
  const filters = example.getByRole('group', { name: 'Place filters' });
  const count = example.locator('.mp-rolling-sr');
  await expect(count).toHaveText('3');
  await expect(example.getByText('Little Fern')).toBeVisible();
  await button(filters, 'Quiet').click();
  await expect(count).toHaveText('1');
  await expect(example.getByText('Little Fern')).toBeVisible();
  await button(filters, 'Outdoor').click();
  await expect(count).toHaveText('2');
  await expect(example.getByText('Window Seat')).toBeVisible();
});

test('both themes stay usable at narrow widths and the group passes accessibility checks', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto('/checks/chips.html');
  await expect(page.getByRole('group', { name: 'Controlled filters', exact: true })).toHaveAttribute(
    'data-geometry',
    'true',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await expect(
    button(
      page.getByRole('group', { name: 'Long label' }),
      'A very long filter label that stays within its container',
    ),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('chips-light.png'), fullPage: true });
  const lightReport = await new AxeBuilder({ page }).analyze();
  expect(
    lightReport.violations.map((violation) => [violation.id, violation.nodes.map((node) => node.target)]),
  ).toEqual([]);
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(page.locator('main')).toHaveAttribute('data-mp-theme', 'dark');
  await page.screenshot({ path: testInfo.outputPath('chips-dark.png'), fullPage: true });
  const report = await new AxeBuilder({ page }).analyze();
  expect(
    report.violations.map((violation) => [violation.id, violation.nodes.map((node) => node.target)]),
  ).toEqual([]);
});
