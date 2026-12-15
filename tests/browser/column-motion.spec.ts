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

async function measure(zone: Locator) {
  return zone.evaluate((node) => {
    const viewport = node.querySelector<HTMLElement>('.mp-table-column-viewport')!;
    const contents = node.querySelector<HTMLElement>('.mp-table-column-controls')!;
    const arrow = node.querySelector<HTMLElement>('.mp-table-column-chevron')!;
    const text = node.querySelector<HTMLElement>('.mp-table-order-select .mp-select-name')!;
    return {
      group: node.getBoundingClientRect().height,
      height: viewport.getBoundingClientRect().height,
      target: contents.getBoundingClientRect().height,
      arrow: getComputedStyle(arrow).transform,
      text: [getComputedStyle(text).transform, getComputedStyle(text).filter],
    };
  });
}

test('the real table opens and closes with continuous height and an unscaled content layer', async ({
  page,
}) => {
  await open(page, '/#/components/data', '.mp-table-group-zone');
  const zone = page.locator('.mp-table-group-zone').first();
  const toggle = zone.getByRole('button', { name: 'Reorder columns' });
  const choice = zone.getByRole('combobox', { name: 'Column to move' });
  const start = await measure(zone);
  expect(start.height).toBe(0);
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(choice).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect((await measure(zone)).height).toBeCloseTo(start.height, 1);
  await page.clock.runFor(80);
  const opening = await measure(zone);
  expect(opening.height).toBeGreaterThan(0);
  expect(opening.height).toBeLessThan(opening.target);
  expect(opening.group - start.group).toBeCloseTo(opening.height, 1);
  expect(opening.arrow).not.toBe(start.arrow);
  expect(opening.text).toEqual(['none', 'none']);
  await page.clock.runFor(1000);
  const end = await measure(zone);
  expect(end.height).toBeCloseTo(end.target, 1);
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  const viewport = zone.locator('.mp-table-column-viewport');
  await expect(viewport).toHaveAttribute('aria-hidden', 'true');
  await expect(viewport).toHaveAttribute('inert', '');
  await expect(viewport).toHaveCSS('pointer-events', 'none');
  await page.clock.runFor(80);
  const closing = await measure(zone);
  expect(closing.height).toBeGreaterThan(0);
  expect(closing.height).toBeLessThan(end.height);
  expect(closing.text).toEqual(['none', 'none']);
  await page.clock.runFor(1000);
  expect((await measure(zone)).height).toBe(0);
  await zone
    .locator('.mp-table-order-select .mp-select-trigger')
    .evaluate((element: HTMLElement) => element.focus());
  await expect(toggle).toBeFocused();
  expect(await page.pageErrors()).toEqual([]);
});

test('reversing a live spring is continuous and Done returns focus to its opener', async ({ page }) => {
  await open(page, '/#/components/data', '.mp-table-group-zone');
  const zone = page.locator('.mp-table-group-zone').first();
  const toggle = zone.getByRole('button', { name: 'Reorder columns' });
  await toggle.click();
  await page.clock.runFor(80);
  const opened = await measure(zone);
  await toggle.click();
  const reversed = await measure(zone);
  expect(reversed.height).toBeCloseTo(opened.height, 1);
  expect(reversed.arrow).toBe(opened.arrow);
  // A spring keeps its velocity briefly after reversal before moving back.
  await page.clock.runFor(96);
  const closing = await measure(zone);
  expect(closing.height).toBeLessThan(opened.height);
  await toggle.click();
  expect((await measure(zone)).height).toBeCloseTo(closing.height, 1);
  await page.clock.runFor(1000);
  const settled = await measure(zone);
  expect(settled.height).toBeCloseTo(settled.target, 1);
  await zone.getByRole('button', { name: 'Done' }).click();
  await expect(toggle).toBeFocused();
  await expect(zone.locator('.mp-table-column-viewport')).toHaveAttribute('inert', '');
});

test('resizing the open controls retargets their height without page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, '/#/components/data', '.mp-table-group-zone');
  const zone = page.locator('.mp-table-group-zone').first();
  await zone.getByRole('button', { name: 'Reorder columns' }).click();
  await page.clock.runFor(1000);
  const wide = await measure(zone);
  await page.setViewportSize({ width: 320, height: 900 });
  await page.clock.runFor(80);
  const narrow = await measure(zone);
  expect(narrow.target).toBeGreaterThan(wide.target);
  expect(narrow.height).toBeGreaterThanOrEqual(wide.height);
  expect(narrow.height).toBeLessThan(narrow.target);
  await page.clock.runFor(1000);
  const settled = await measure(zone);
  expect(settled.height).toBeCloseTo(settled.target, 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await expect(zone.getByRole('button', { name: 'Done' })).toBeVisible();
});

test('closing the controls also dismisses their portalled select menu', async ({ page }) => {
  await open(page, '/#/components/data', '.mp-table-group-zone');
  const zone = page.locator('.mp-table-group-zone').first();
  const toggle = zone.getByRole('button', { name: 'Reorder columns' });
  await toggle.click();
  await page.clock.runFor(1000);
  await zone.getByRole('combobox', { name: 'Column to move' }).click();
  await page.clock.runFor(500);
  await expect(page.getByRole('option', { name: 'Task', exact: true })).toBeVisible();
  await toggle.click();
  await expect(page.getByRole('option')).toHaveCount(0);
  await expect(zone.locator('.mp-table-column-viewport')).toHaveAttribute('inert', '');
  await expect(toggle).toBeFocused();
});

for (const phase of ['expanded', 'closing'] as const) {
  test(`a column can still be dragged into the ${phase} grouping region`, async ({ page }) => {
    await open(page, '/checks/columns05.html', '.fixture');
    const region = page.getByRole('region', { name: 'Task table', exact: true });
    const zone = region.locator('.mp-table-group-zone');
    await region.getByRole('button', { name: 'Reorder columns' }).click();
    await page.clock.runFor(1000);
    if (phase === 'closing') {
      await page.keyboard.press('Escape');
      await page.clock.runFor(48);
      const current = await measure(zone);
      expect(current.height).toBeGreaterThan(0);
      expect(current.height).toBeLessThan(current.target);
    }
    const source = await region.getByRole('button', { name: 'Move Status column' }).boundingBox();
    const target = await (phase === 'closing' ? zone.locator('.mp-table-group-main') : zone).boundingBox();
    if (!source || !target) throw new Error('Missing grouping drag target');
    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
    await page.mouse.down();
    if (phase === 'closing') await page.clock.runFor(120);
    await page.mouse.move(source.x + source.width / 2, target.y + target.height / 2, { steps: 8 });
    await expect(zone).toHaveAttribute('data-mp-group-preview', '');
    await expect(region.getByTestId('group')).toHaveText('none');
    await page.mouse.up();
    await expect(region.getByTestId('group')).toHaveText('status');
  });
}

test('provider and operating-system reduced motion switch height and arrow immediately', async ({ page }) => {
  await open(page, '/checks/columns05.html', '.fixture');
  const region = page.getByRole('region', { name: 'Task table', exact: true });
  const zone = region.locator('.mp-table-group-zone');
  const toggle = region.getByRole('button', { name: 'Reorder columns' });
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await toggle.click();
  let state = await measure(zone);
  expect(state.height).toBeCloseTo(state.target, 1);
  expect(state.arrow).toBe('matrix(-1, 0, 0, -1, 0, 0)');
  await toggle.click();
  expect((await measure(zone)).height).toBe(0);
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await toggle.click();
  await page.clock.runFor(64);
  state = await measure(zone);
  expect(state.height).toBeLessThan(state.target);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await measure(zone)).height).toBeCloseTo(state.target, 1);
  await toggle.click();
  expect((await measure(zone)).height).toBe(0);
});
