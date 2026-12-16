import { expect, test } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/tokens05.html');
  expect(response?.ok()).toBe(true);
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('tags add through a suggestion or Enter, keep focus and submit independent values', async ({ page }) => {
  const input = page.getByRole('combobox', { name: 'Task labels' });
  await input.focus();
  await expect(page.getByRole('listbox', { name: 'Suggestions' })).toBeVisible();
  await input.press('ArrowDown');
  await expect(input).toHaveAttribute('aria-activedescendant', /suggestions-0$/);
  await input.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove Docs' })).toBeVisible();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
  await input.fill('Custom label');
  await input.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove Custom label' })).toBeVisible();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByTestId('submitted')).toContainText('["tag","Design"]');
  await expect(page.getByTestId('submitted')).toContainText('["tag","Docs"]');
  await expect(page.getByTestId('submitted')).toContainText('["tag","Custom label"]');
  await page.getByRole('button', { name: 'Remove Docs' }).click();
  await expect(page.getByRole('button', { name: 'Remove Docs' })).toHaveCount(0);
  await expect(input).toBeFocused();
  await input.press('Backspace');
  await expect(page.getByRole('button', { name: 'Remove Custom label' })).toHaveCount(0);
});

test('rejected changes, duplicate tags, form reset and IME stay honest', async ({ page }) => {
  const rejected = page.getByRole('textbox', { name: 'Rejected labels' });
  await rejected.fill('New');
  await rejected.press('Enter');
  await expect(page.getByTestId('token-requests')).toHaveText('1');
  await expect(rejected).toHaveValue('New');
  await expect(page.getByRole('button', { name: 'Remove New' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Remove Fixed' }).click();
  await expect(page.getByRole('button', { name: 'Remove Fixed' })).toBeVisible();
  await expect(page.getByTestId('token-requests')).toHaveText('2');
  const input = page.getByRole('combobox', { name: 'Task labels' });
  await input.fill('design');
  await input.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove design', exact: true })).toHaveCount(0);
  await input.fill('新标签');
  await input.dispatchEvent('compositionstart');
  await input.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', isComposing: true, keyCode: 229 });
  await expect(page.getByRole('button', { name: 'Remove 新标签' })).toHaveCount(0);
  await input.dispatchEvent('compositionend');
  await input.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove 新标签' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel reset off' }).click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove 新标签' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel reset on' }).click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove 新标签' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Remove Design' })).toBeVisible();
});

test('required tags validate the committed collection instead of the pending draft', async ({ page }) => {
  const input = page.getByRole('combobox', { name: 'Task labels' });
  await page.getByRole('button', { name: 'Remove Design' }).click();
  await page.getByRole('button', { name: 'Remove Web' }).click();
  await input.fill('Docs');
  expect(await input.evaluate((element: HTMLInputElement) => element.checkValidity())).toBe(false);
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByTestId('submitted')).toBeEmpty();
  await input.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove Docs' })).toBeVisible();
  expect(await input.evaluate((element: HTMLInputElement) => element.checkValidity())).toBe(true);
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByTestId('submitted')).toContainText('["tag","Docs"]');
});

test('stepper preserves the text draft and supports fractional steps, range and form reset', async ({
  page,
}) => {
  const input = page.getByRole('spinbutton', { name: 'Estimate', exact: true });
  await expect(input).toHaveValue('8');
  await input.fill('9.5');
  await expect(input).toHaveAttribute('aria-valuenow', '9.5');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('10');
  await page.getByRole('button', { name: 'Increase estimate' }).click();
  await expect(input).toHaveValue('10.5');
  await input.fill('10.0');
  await input.focus();
  await input.press('ArrowLeft');
  const selection = await input.evaluate((element: HTMLInputElement) => element.selectionStart);
  await page.getByRole('button', { name: 'Increase estimate' }).hover();
  await expect(input).toHaveValue('10.0');
  expect(await input.evaluate((element: HTMLInputElement) => element.selectionStart)).toBe(selection);
  await input.fill('15');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(await input.evaluate((element: HTMLInputElement) => element.checkValidity())).toBe(false);
  await input.blur();
  await expect(input).toHaveValue('12');
  await expect(page.getByRole('button', { name: 'Increase estimate' })).toBeDisabled();
  await input.focus();
  await input.press('Home');
  await expect(input).toHaveValue('0');
  await expect(page.getByRole('button', { name: 'Decrease estimate' })).toBeDisabled();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByTestId('submitted')).toContainText('["estimate","0"]');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(input).toHaveValue('8');
});

test('controlled and disabled steppers do not report an unaccepted visual value', async ({ page }) => {
  const input = page.getByRole('spinbutton', { name: 'Rejected estimate' });
  await input.fill('5');
  await expect(input).toHaveValue('4');
  await expect(page.getByTestId('step-requests')).toHaveText('1');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('4');
  await expect(page.getByTestId('step-requests')).toHaveText('2');
  await expect(page.getByRole('spinbutton', { name: 'Disabled estimate' })).toBeDisabled();
  await expect(page.getByRole('spinbutton', { name: 'Read-only estimate' })).toHaveAttribute('readonly', '');
  await expect(page.getByRole('textbox', { name: 'Disabled labels' })).toBeDisabled();
  await expect(page.getByRole('textbox', { name: 'Read-only labels' })).toHaveAttribute('readonly', '');
  await expect(page.getByRole('button', { name: 'Remove Keep' })).toHaveCount(0);
});

test('number composition commits only after the input method finishes', async ({ page }) => {
  const input = page.getByRole('spinbutton', { name: 'Estimate', exact: true });
  const increase = page.getByRole('button', { name: 'Increase estimate' });
  await input.focus();
  await input.dispatchEvent('compositionstart');
  await input.evaluate((element: HTMLInputElement) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(element, '12');
    element.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        data: '12',
        inputType: 'insertCompositionText',
        isComposing: true,
      }),
    );
  });
  await expect(input).toHaveValue('12');
  await expect(increase).toBeEnabled();
  await input.dispatchEvent('compositionend', { data: '12' });
  await expect(increase).toBeDisabled();
  await expect(input).toHaveAttribute('aria-valuenow', '12');
});

test('a small radius and a slow spring still let an accepted neighboring tag connect', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Slow labels' });
  const group = input.locator('xpath=ancestor::div[contains(@class,"mp-liquid-tokens")][last()]');
  await input.fill('Two');
  await input.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove Two' })).toBeVisible();
  await expect(group.locator('[data-mp-token-bridge]')).toHaveCount(1, { timeout: 5000 });
});

test('the tag connection follows direction changes and never crosses wrapped rows', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Slow labels' });
  const group = input.locator('xpath=ancestor::div[contains(@class,"mp-liquid-tokens")][last()]');
  const viewport = group.locator('.mp-liquid-tokens__viewport');
  const bridge = group.locator('[data-mp-token-bridge]');
  await group.evaluate((element) => (element.style.width = '320px'));
  await input.fill('Two');
  await input.press('Enter');
  await expect(bridge).toHaveCount(1, { timeout: 5000 });

  const geometry = () =>
    group.evaluate((element) => {
      const [first, second] = Array.from(element.querySelectorAll<HTMLElement>('[data-mp-token]'));
      const a = first.getBoundingClientRect();
      const b = second.getBoundingClientRect();
      const path = element.querySelector<SVGPathElement>('[data-mp-token-bridge]')?.getBoundingClientRect();
      const left = a.left < b.left ? a : b;
      const right = a.left < b.left ? b : a;
      return {
        firstX: a.left,
        secondX: b.left,
        rowDistance: Math.abs(a.top + a.height / 2 - b.top - b.height / 2),
        bridgeOffset: path ? Math.abs(path.left + path.width / 2 - (left.right + right.left) / 2) : Infinity,
      };
    });
  expect((await geometry()).firstX).toBeLessThan((await geometry()).secondX);
  await viewport.evaluate((element) => element.setAttribute('dir', 'rtl'));
  await expect
    .poll(async () => {
      const result = await geometry();
      return result.firstX > result.secondX && result.bridgeOffset < 1;
    })
    .toBe(true);

  // A narrow field wraps the two tags onto separate lines. The live pulse
  // must not connect their unrelated edges during or after the height spring.
  await group.evaluate((element) => (element.style.width = '80px'));
  await expect.poll(async () => (await geometry()).rowDistance).toBeGreaterThan(1);
  await expect(bridge).toHaveCount(0);
  await input.fill('Three');
  await input.press('Enter');
  const crossedRows = await group.evaluate(async (element) => {
    const end = performance.now() + 500;
    do {
      if (element.querySelector('[data-mp-token-bridge]')) return true;
      await new Promise(requestAnimationFrame);
    } while (performance.now() < end);
    return false;
  });
  expect(crossedRows).toBe(false);
  await expect(bridge).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Remove Three' })).toBeVisible();
  await expect(input).toBeFocused();
});

test('only the material moves and joins, honoring reduced motion and global corners', async ({ page }) => {
  const input = page.getByRole('combobox', { name: 'Task labels' });
  const tokens = input.locator('xpath=ancestor::div[contains(@class,"mp-liquid-tokens")][last()]');
  await input.fill('Docs');
  await input.press('Enter');
  await expect(tokens.locator('[data-mp-token-bridge]')).toHaveCount(1, { timeout: 2000 });
  const clear = page.getByRole('button', { name: 'Remove Docs' });
  expect(await clear.evaluate((node) => getComputedStyle(node).transform)).toBe('none');
  expect(await input.evaluate((node) => getComputedStyle(node).filter)).toBe('none');
  const stepper = page.getByRole('spinbutton', { name: 'Estimate', exact: true });
  const control = stepper.locator('xpath=ancestor::div[contains(@class,"mp-magnetic-stepper__control")]');
  const svg = control.locator('.mp-magnetic-stepper__paint');
  await control.hover();
  await expect.poll(async () => Number(await svg.getAttribute('data-mp-progress'))).toBeGreaterThan(0.7);
  await expect(svg.locator('[data-mp-bridge]')).toHaveCount(2);
  expect(await stepper.evaluate((node) => getComputedStyle(node).transform)).toBe('none');
  const increase = page.getByRole('button', { name: 'Increase estimate' });
  const paintScale = () =>
    increase.evaluate((button) => new DOMMatrix(getComputedStyle(button, '::before').transform).a);
  await page.evaluate(() => document.documentElement.style.setProperty('--mp-feedback', '0'));
  await increase.hover();
  await page.mouse.down();
  await page.waitForTimeout(120);
  expect(await paintScale()).toBeCloseTo(1, 3);
  await page.mouse.up();
  await page.evaluate(() => document.documentElement.style.setProperty('--mp-feedback', '1'));
  await page.mouse.down();
  await page.waitForTimeout(120);
  expect(await paintScale()).toBeLessThan(0.98);
  expect(await increase.locator('svg').evaluate((node) => getComputedStyle(node).transform)).toBe('none');
  await page.mouse.up();
  await page.getByRole('slider', { name: 'Corner exponent' }).fill('5');
  await expect(stepper).toHaveCSS('--mp-corner-scale', '0.4');
  await page.getByRole('button', { name: 'Reduced motion off' }).click();
  await input.fill('Mobile');
  await input.press('Enter');
  await expect(tokens.locator('[data-mp-token-bridge]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Remove Mobile' })).toBeVisible();
});

test('narrow layouts, themes and labels pass accessibility checks', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const theme of ['light', 'dark']) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const results = await new AxeBuilder({ page }).include('main').analyze();
    expect(results.violations).toEqual([]);
    if (theme === 'light') await page.getByRole('button', { name: 'Toggle theme' }).click();
  }
});
