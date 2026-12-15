import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/slider05.html');
  expect(response?.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('native keyboard controls, labels and decimal readouts follow the accepted value', async ({ page }) => {
  const input = page.getByRole('slider', { name: 'Attraction' });
  await expect(input).toHaveAttribute('type', 'range');
  await expect(input).toHaveAttribute('aria-valuetext', '20 %');
  await input.focus();
  await input.press('ArrowRight');
  await expect(input).toHaveValue('25');
  await expect(page.getByTestId('accepted')).toHaveText('25');
  await expect(input).toHaveAttribute('aria-valuetext', '25 %');
  await input.press('Home');
  await expect(input).toHaveValue('0');
  await input.press('End');
  await expect(input).toHaveValue('100');
  const damping = page.getByRole('slider', { name: 'Damping' });
  await expect(damping).toHaveValue('0.76');
  const visible = damping
    .locator('xpath=ancestor::div[contains(@class,"mp-slider")][last()]')
    .locator('.mp-slider__value');
  await expect(visible.locator('.mp-rolling-sr')).toHaveText('0.76');
  await damping.focus();
  await damping.press('ArrowUp');
  await expect(damping).toHaveValue('0.77');
  await expect(visible.locator('.mp-rolling-sr')).toHaveText('0.77');
  const noOutput = page.getByRole('slider', { name: 'Private readout' });
  await expect(
    noOutput
      .locator('xpath=ancestor::div[contains(@class,"mp-slider")][last()]')
      .locator('.mp-slider__value'),
  ).toHaveCount(0);
});

test('controlled refusal keeps both the real thumb and the material at the accepted value', async ({
  page,
}) => {
  const input = page.getByRole('slider', { name: 'Rejected' });
  await input.focus();
  await input.press('ArrowRight');
  await expect(page.getByTestId('rejected')).toHaveText('1');
  await expect(input).toHaveValue('30');
  await expect(input).toHaveCSS('--mp-slider-fill', '30%');
  const box = (await input.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(async () => Number(await page.getByTestId('rejected').textContent())).toBeGreaterThan(1);
  await expect(input).toHaveValue('30');
  await expect(input).toHaveCSS('--mp-slider-fill', '30%');
});

test('pointer cancellation and Escape restore the starting value', async ({ page }) => {
  const input = page.getByRole('slider', { name: 'Attraction' });
  await input.evaluate((node) =>
    node.addEventListener('pointerdown', (event) => {
      node.dataset.pointerId = String(event.pointerId);
    }),
  );
  const box = (await input.boundingBox())!;
  const at = (fraction: number) => ({
    x: box.x + 7.5 + (box.width - 15) * fraction,
    y: box.y + box.height / 2,
  });
  await input.focus();
  await page.mouse.move(at(0.2).x, at(0.2).y);
  await page.mouse.down();
  await page.mouse.move(at(0.75).x, at(0.75).y, { steps: 6 });
  await expect.poll(async () => Number(await input.inputValue())).toBeGreaterThan(50);
  const pointerId = Number(await input.getAttribute('data-pointer-id'));
  expect(pointerId).toBeGreaterThan(0);
  await input.dispatchEvent('pointercancel', {
    pointerId,
    pointerType: 'mouse',
    isPrimary: true,
    bubbles: true,
  });
  await expect(input).toHaveValue('20');
  await page.mouse.up();
  await expect(input).toHaveValue('20');
  await page.mouse.move(at(0.2).x, at(0.2).y);
  await page.mouse.down();
  await page.mouse.move(at(0.7).x, at(0.7).y, { steps: 4 });
  await expect.poll(async () => Number(await input.inputValue())).toBeGreaterThan(50);
  await input.press('Escape');
  await expect(input).toHaveValue('20');
  await page.mouse.move(at(0.8).x, at(0.8).y, { steps: 4 });
  await page.mouse.up();
  await expect(input).toHaveValue('20');
  await input.press('ArrowRight');
  await expect(input).toHaveValue('25');
});

test('uncontrolled inputs submit and restore defaults, including linked and cancelled forms', async ({
  page,
}) => {
  const distance = page.getByRole('slider', { name: 'Distance' });
  const uneven = page.getByRole('slider', { name: 'Uneven steps' });
  await expect(distance).toHaveValue('30');
  await expect(uneven).toHaveValue('6');
  await distance.focus();
  await distance.press('End');
  await uneven.focus();
  await uneven.press('End');
  await expect(uneven).toHaveValue('9');
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByTestId('submission')).toContainText('["distance","100"]');
  await expect(page.getByTestId('submission')).toContainText('["uneven","9"]');
  await page.getByRole('button', { name: 'Cancel reset off' }).click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(distance).toHaveValue('100');
  await page.getByRole('button', { name: 'Cancel reset on' }).click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(distance).toHaveValue('30');
  await expect(uneven).toHaveValue('6');
  const external = page.getByRole('slider', { name: 'External value' });
  await external.focus();
  await external.press('End');
  await page.getByRole('button', { name: 'Submit outside' }).click();
  await expect(page.getByTestId('submission')).toContainText('["external","10"]');
  await page.getByRole('button', { name: 'Reset outside' }).click();
  await expect(external).toHaveValue('4');
});

test('the thumb response follows shared feedback and reduced-motion settings', async ({ page }) => {
  const input = page.getByRole('slider', { name: 'Attraction' });
  await input.hover();
  await page.mouse.down();
  await expect
    .poll(async () =>
      Number(await input.evaluate((node) => getComputedStyle(node).getPropertyValue('--mp-slider-press'))),
    )
    .toBeGreaterThan(0.2);
  expect(await input.evaluate((node) => getComputedStyle(node).transform)).toBe('none');
  await page.mouse.up();
  await page.getByRole('button', { name: 'Reduced motion off' }).click();
  await input.hover();
  await page.mouse.down();
  await expect(input).toHaveCSS('--mp-slider-press', '0');
  await page.mouse.up();
  await page.getByRole('button', { name: 'Disabled off' }).click();
  await expect(input).toBeDisabled();
});

test('compact layout stays accessible at narrow widths and in both themes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const theme of ['light', 'dark']) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const results = await new AxeBuilder({ page }).include('main').analyze();
    expect(results.violations).toEqual([]);
    if (theme === 'light') await page.getByRole('button', { name: 'Toggle theme' }).click();
  }
});
