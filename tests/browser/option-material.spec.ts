import { expect, test, type Locator, type Page } from '@playwright/test';

async function paint(target: Locator, pseudo: '::before' | '::after' = '::before') {
  return target.evaluate((element, pseudoElement) => {
    const style = getComputedStyle(element, pseudoElement);
    const matrix = new DOMMatrixReadOnly(style.transform);
    return {
      content: style.content,
      background: style.backgroundColor,
      opacity: Number(style.opacity),
      scaleX: matrix.a,
      scaleY: matrix.d,
    };
  }, pseudo);
}

async function hold(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error('The target must be visible before pressing it.');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  return box;
}

test('Select moves one highlight and presses its paint without changing the shared transform', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/checks/overlays.html');
  const trigger = page.getByRole('combobox', { name: 'Theme' });
  await trigger.click();
  await expect
    .poll(() =>
      page
        .locator('.mp-select-popup')
        .evaluate((node) => Number(getComputedStyle(node).getPropertyValue('--mp-reveal'))),
    )
    .toBeGreaterThan(0.99);
  const dark = page.getByRole('option', { name: 'Dark', exact: true });
  await dark.hover();
  await expect(dark).toHaveAttribute('data-highlighted', '');
  const highlight = dark.locator('.mp-select-highlight');
  await expect(highlight).toHaveCount(1);
  expect((await paint(dark)).content).toBe('none');
  expect((await paint(highlight)).background).not.toBe('rgba(0, 0, 0, 0)');
  await expect(highlight).toHaveAttribute('data-mp-phase', /expand|travel|contract/);
  await expect(highlight).not.toHaveAttribute('data-mp-phase', /./, { timeout: 5000 });

  const transform = await highlight.evaluate((node) => getComputedStyle(node).transform);
  const bounds = await hold(page, dark);
  await expect.poll(async () => (await paint(highlight)).scaleY).toBeLessThan(0.97);
  expect(await highlight.evaluate((node) => getComputedStyle(node).transform)).toBe(transform);
  expect(await dark.boundingBox()).toEqual(bounds);
  await page.mouse.up();
  await expect(trigger).toHaveText('Dark');

  await page.evaluate(() => document.documentElement.style.setProperty('--mp-feedback', '0'));
  await trigger.click();
  await expect
    .poll(() =>
      page
        .locator('.mp-select-popup')
        .evaluate((node) => Number(getComputedStyle(node).getPropertyValue('--mp-reveal'))),
    )
    .toBeGreaterThan(0.99);
  await dark.hover();
  const zeroHighlight = dark.locator('.mp-select-highlight');
  await expect(zeroHighlight).not.toHaveAttribute('data-mp-phase', /./, { timeout: 5000 });
  await hold(page, dark);
  await expect.poll(async () => (await paint(zeroHighlight)).scaleY).toBeCloseTo(1, 3);
  await page.mouse.up();
});

test('both menu layouts use one highlighted material with press and keyboard focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/checks/overlays.html');
  for (const [triggerName, firstName, secondName] of [
    ['Quick actions', 'Note', 'Image'],
    ['More actions', 'Action 1', 'Action 2'],
  ]) {
    const trigger = page.getByRole('button', { name: triggerName, exact: true });
    await trigger.focus();
    await page.keyboard.press('Enter');
    const first = page.getByRole('menuitem', { name: firstName, exact: true });
    const second = page.getByRole('menuitem', { name: secondName, exact: true });
    await expect(first).toBeFocused();
    await expect(first).toHaveAttribute('data-highlighted', '');
    await expect.poll(async () => (await paint(first)).opacity).toBeCloseTo(1, 2);
    expect(await first.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    expect((await paint(first)).background).not.toBe('rgba(0, 0, 0, 0)');
    if (triggerName === 'Quick actions') {
      const disabled = page.getByRole('menuitem', { name: 'Unavailable', exact: true });
      await expect(disabled).toHaveAttribute('aria-disabled', 'true');
      await expect(disabled).not.toHaveAttribute('data-highlighted');
      expect((await paint(disabled)).opacity).toBe(0);
    }
    await page.keyboard.press('ArrowDown');
    await expect(second).toBeFocused();
    expect((await paint(second, '::after')).content).not.toBe('none');
    await expect.poll(async () => (await paint(first)).opacity).toBeCloseTo(0, 2);
    await expect.poll(async () => (await paint(second)).opacity).toBeCloseTo(1, 2);
    const bounds = await hold(page, second);
    await expect.poll(async () => (await paint(second)).scaleY).toBeLessThan(0.97);
    expect(await second.boundingBox()).toEqual(bounds);
    await page.mouse.up();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  }
});

test('pagination puts hover and pressure on the current ink instead of a second surface', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/checks/parts05.html');
  const nav = page.getByRole('region', { name: 'Accepted pages' }).getByRole('navigation');
  const current = nav.getByRole('button', { name: 'Page 1', exact: true });
  await current.hover();
  expect((await paint(current)).background).toBe('rgba(0, 0, 0, 0)');
  await expect
    .poll(() =>
      current
        .locator('.mp-data-page-ink')
        .evaluate((node) => new DOMMatrixReadOnly(getComputedStyle(node).transform).a),
    )
    .toBeGreaterThan(1.02);

  const next = nav.getByRole('button', { name: 'Page 2', exact: true });
  await next.hover();
  expect((await paint(next)).background).not.toBe('rgba(0, 0, 0, 0)');
  await hold(page, next);
  await expect.poll(async () => (await paint(next)).scaleX).toBeLessThan(0.97);
  await page.mouse.up();
  await expect(next).toHaveAttribute('aria-current', 'page');
  expect((await paint(next)).background).toBe('rgba(0, 0, 0, 0)');
  await expect(next.locator('.mp-data-page-indicator')).toHaveAttribute(
    'data-mp-phase',
    /expand|travel|contract/,
  );

  await page.evaluate(() => document.documentElement.style.setProperty('--mp-feedback', '0'));
  await next.hover();
  await expect
    .poll(() =>
      next
        .locator('.mp-data-page-ink')
        .evaluate((node) => new DOMMatrixReadOnly(getComputedStyle(node).transform).a),
    )
    .toBeCloseTo(1, 3);
});

test('reduced motion and forced colors keep menu and selection states usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/overlays.html');
  await page.getByRole('combobox', { name: 'Theme' }).click();
  const dark = page.getByRole('option', { name: 'Dark', exact: true });
  await dark.hover();
  const highlight = dark.locator('.mp-select-highlight');
  await hold(page, dark);
  expect((await paint(highlight)).scaleY).toBeCloseTo(1, 3);
  await page.mouse.up();

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Use reduced motion' }).click();
  const trigger = page.getByRole('combobox', { name: 'Theme' });
  await trigger.click();
  await dark.hover();
  const providerHighlight = dark.locator('.mp-select-highlight');
  await hold(page, dark);
  expect((await paint(providerHighlight)).scaleY).toBeCloseTo(1, 3);
  await page.mouse.up();

  await page.getByRole('button', { name: 'Use full motion' }).click();
  await page.evaluate(() => document.documentElement.style.setProperty('--mp-feedback', '0'));
  const zeroMenu = page.getByRole('button', { name: 'More actions' });
  await zeroMenu.click();
  const zeroItem = page.getByRole('menuitem', { name: 'Action 2' });
  await zeroItem.hover();
  await hold(page, zeroItem);
  await expect.poll(async () => (await paint(zeroItem)).scaleY).toBeCloseTo(1, 3);
  await page.mouse.up();

  await page.emulateMedia({ forcedColors: 'active' });
  const menu = page.getByRole('button', { name: 'More actions' });
  await menu.focus();
  await page.keyboard.press('Enter');
  const item = page.getByRole('menuitem', { name: 'Action 1' });
  await expect(item).toBeFocused();
  await expect(item).toHaveAttribute('data-highlighted', '');
  expect(await item.evaluate((node) => getComputedStyle(node).outlineStyle)).not.toBe('none');
  expect((await paint(item)).background).toMatch(/rgba\(\d+, \d+, \d+, 0\)/);
});
