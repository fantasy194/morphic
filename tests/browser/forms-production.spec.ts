import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const response = await page.goto('/checks/forms-production.html');
  expect(response?.ok()).toBeTruthy();
});

async function paste(input: import('@playwright/test').Locator, text: string) {
  await input.evaluate((element, value) => {
    const data = new DataTransfer();
    data.setData('text/plain', value);
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data });
    // Firefox discards constructor-supplied clipboard data for synthetic
    // events. Expose the same DataTransfer on the event without changing the
    // assertions or relying on the system clipboard.
    Object.defineProperty(event, 'clipboardData', { value: data });
    element.dispatchEvent(event);
  }, text);
}

test('a trusted paste commits values from an isolated headless clipboard', async ({
  browserName,
  playwright,
}, testInfo) => {
  // On Windows, Playwright WebKit's isolated clipboard does not populate the
  // native paste event even for Playwright's own minimal copy/paste example.
  // The synthetic cases below still exercise the full component contract.
  test.skip(
    process.platform === 'win32' && browserName === 'webkit',
    'Headless WebKit on Windows supplies an empty native paste event',
  );
  const isolatedBrowser = await playwright[browserName].launch({ headless: true });
  try {
    const context = await isolatedBrowser.newContext({ baseURL: testInfo.project.use.baseURL });
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    if (browserName === 'webkit') await context.grantPermissions(['clipboard-read']);
    const page = await context.newPage();
    await page.goto('/checks/forms-production.html');
    const input = page.getByRole('textbox', { name: 'Controlled numbers' });
    await input.focus();
    await input.evaluate((element) => {
      element.addEventListener(
        'paste',
        (event) => {
          element.dataset.pasteTrusted = String(event.isTrusted);
          element.dataset.pasteText = event.clipboardData?.getData('text/plain') ?? '';
        },
        { once: true, capture: true },
      );
    });
    // Playwright 1.62+ isolates each headless browser's clipboard from the OS.
    await page.evaluate(() => navigator.clipboard.writeText('10,20'));
    await input.press('ControlOrMeta+V');
    await expect(input).toHaveAttribute('data-paste-trusted', 'true');
    await expect(input).toHaveAttribute('data-paste-text', '10,20');
    await expect(page.getByTestId('controlled-values')).toHaveText('["3","10","20"]');
    await expect(input).toHaveValue('');
  } finally {
    await isolatedBrowser.close();
  }
});

test('validates a whole pasted batch and keeps invalid text editable', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Controlled numbers' });
  await input.focus();
  await paste(input, '10, invalid\n30');
  await expect(input).toHaveValue('10, invalid,30');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('alert')).toHaveText('Invalid: invalid');
  expect(await input.evaluate((element: HTMLInputElement) => element.checkValidity())).toBe(false);
  await expect(page.getByTestId('controlled-values')).toHaveText('["3"]');
  await input.fill('10, 20');
  await input.press('Enter');
  await expect(input).toHaveValue('');
  await expect(page.getByTestId('controlled-values')).toHaveText('["3","10","20"]');
  expect(await input.evaluate((element: HTMLInputElement) => element.checkValidity())).toBe(true);
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(page.getByTestId('submitted')).toHaveText('[["number","3"],["number","10"],["number","20"]]');
  await expect(input).toHaveAttribute('aria-required', 'true');
});

test('controlled refusal and partial acceptance preserve the draft', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Controlled numbers' });
  const mode = page.getByLabel('Acceptance');
  await mode.selectOption('reject');
  await input.fill('7');
  await input.press(',');
  await expect(input).toHaveValue('7,');
  await expect(page.getByTestId('controlled-values')).toHaveText('["3"]');
  await input.selectText();
  await paste(input, '7,8,9');
  await expect(input).toHaveValue('7,8,9');
  await mode.selectOption('partial');
  await input.press('Enter');
  await expect(page.getByTestId('controlled-values')).toHaveText('["3","7","8"]');
  await expect(input).toHaveValue('7,8,9');
  await mode.selectOption('accept');
  await input.press('Enter');
  await expect(page.getByTestId('controlled-values')).toHaveText('["3","7","8","9"]');
  await expect(input).toHaveValue('');
});

test('IME and the original no-separator behavior retain their native drafts', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Controlled numbers' });
  await input.focus();
  await input.dispatchEvent('compositionstart');
  await input.fill('6');
  await input.dispatchEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: true });
  await expect(input).toHaveValue('6');
  await expect(page.getByTestId('controlled-values')).toHaveText('["3"]');
  await input.dispatchEvent('compositionend');
  await input.press('Enter');
  await expect(page.getByTestId('controlled-values')).toHaveText('["3","6"]');

  const old = page.getByRole('textbox', { name: 'Unconfigured labels' });
  await old.fill('one,two');
  await expect(old).toHaveValue('one,two');
  await old.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove one,two' })).toBeVisible();
});

test('late acceptance leaves newer edits intact and separator characters stay literal', async ({ page }) => {
  const input = page.getByRole('textbox', { name: 'Controlled numbers' });
  await page.getByLabel('Acceptance').selectOption('reject');
  await input.fill('4,5');
  await input.press('Enter');
  await input.fill('new draft');
  await page.getByRole('button', { name: 'Accept previous request' }).click();
  await expect(page.getByTestId('controlled-values')).toHaveText('["3","4","5"]');
  await expect(input).toHaveValue('new draft');

  const special = page.getByRole('textbox', { name: 'Special separators' });
  await paste(special, 'a-b]c[d\\e');
  for (const token of ['a', 'b', 'c', 'd', 'e']) {
    await expect(page.getByRole('button', { name: `Remove ${token}`, exact: true })).toBeVisible();
  }
  await special.fill('leftBADright');
  await special.evaluate((element: HTMLInputElement) => element.setSelectionRange(4, 7));
  await special.press('-');
  await expect(page.getByRole('button', { name: 'Remove left', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove right', exact: true })).toBeVisible();
  const canceled = page.getByRole('textbox', { name: 'Canceled paste' });
  await paste(canceled, 'x,y');
  await expect(canceled).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Remove x', exact: true })).toHaveCount(0);
});

test('local suggestions guard stale results and respect host refusal', async ({ page }) => {
  const group = page.getByRole('region', { name: 'Suggestion example', exact: true });
  const input = group.getByRole('textbox', { name: 'Project name' });
  await input.fill('Draft');
  await group.getByRole('switch', { name: 'Simulate failure' }).click();
  await group.getByRole('button', { name: 'Generate suggestion' }).click();
  await input.fill('Edited');
  await page.waitForTimeout(850);
  await expect(input).toHaveValue('Edited');
  await expect(group.getByRole('status')).toBeEmpty();

  await group.getByRole('button', { name: 'Generate suggestion' }).click();
  await expect(group.getByRole('status')).toHaveText('Could not generate a suggestion. Try again.');
  await group.getByRole('switch', { name: 'Simulate failure' }).click();
  await group.getByRole('button', { name: 'Generate suggestion' }).click();
  await expect(group.getByRole('status')).toHaveText('Suggestion: Edited Studio');
  await group.getByRole('switch', { name: 'Accept proposal' }).click();
  await group.getByRole('button', { name: 'Use suggestion' }).click();
  await expect(input).toHaveValue('Edited');
  await expect(group.getByRole('status')).toContainText('The host declined the proposal.');
  await group.getByRole('switch', { name: 'Accept proposal' }).click();
  await group.getByRole('button', { name: 'Use suggestion' }).click();
  await expect(input).toHaveValue('Edited Studio');
});

test('both languages remain usable in narrow, dark and reduced-motion settings', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.getByRole('button', { name: 'Toggle reduced motion' }).click();
  const chinese = page.getByRole('region', { name: 'Chinese examples' });
  await expect(chinese.getByRole('textbox', { name: '编号' })).toBeVisible();
  await expect(chinese.getByRole('textbox', { name: '项目名称' })).toBeVisible();
  await expect(chinese.getByText('必填')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  for (const input of await chinese.locator('input:not([type="hidden"])').all()) {
    await expect(input).toHaveCSS('transform', 'none');
  }
});
