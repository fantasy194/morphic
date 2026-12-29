import { test, expect, type Page, type Locator } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expectSettledDigits } from './rolling-digits';

const rows = (p: Page) => p.locator('tr[data-row-id]');
const row = (p: Page, id: string) => p.locator('tr[data-row-id="' + id + '"]');
const button = (p: Page | Locator, name: string) => p.getByRole('button', { name, exact: true });
const check = (p: Page | Locator, name: string) => p.getByRole('checkbox', { name, exact: true });
async function open(p: Page) {
  await p.goto('/#/components/data');
  await expect(rows(p)).toHaveCount(8);
}
async function controlled(p: Page) {
  await p.goto('/checks/data05.html');
  await expect(p.locator('html')).toHaveAttribute('data-ready', 'true');
  await expect(p.locator('html')).not.toHaveAttribute('data-hydration-error', /.+/);
}
async function noOverflow(p: Page) {
  await expect
    .poll(() => p.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(1);
}
async function audit(page: Page) {
  const violations = (await new AxeBuilder({ page }).analyze()).violations;
  expect(violations.map((v) => [v.id, v.nodes[0]?.target])).toEqual([]);
}
test('selecting adjacent rows joins only contiguous records and batch changes use stable IDs', async ({
  page,
}) => {
  await open(page);
  const all = check(page, 'Select visible rows');
  const selected = page.locator('.mp-data-dock .mp-rolling-sr');
  await expect(all).toHaveAttribute('aria-checked', 'mixed');
  await expect(row(page, 'MT-141')).toHaveAttribute('data-join-next', 'true');
  await expect(row(page, 'MT-140')).toHaveAttribute('data-join-prev', 'true');
  await expect(row(page, 'MT-137')).not.toHaveAttribute('data-join-prev', 'true');
  await button(page, 'Details for MT-141').click();
  await expect(row(page, 'MT-141')).not.toHaveAttribute('data-join-next', 'true');
  await button(page, 'Details for MT-141').click();
  await expect(row(page, 'MT-141')).toHaveAttribute('data-join-next', 'true');
  await check(page, 'Select MT-140').press('Space');
  await expect(selected).toHaveText('2');
  await button(page, 'Page 2').click();
  await expect(page.getByText('2 selected outside view')).toBeVisible();
  await expect(all).not.toBeChecked();
  await all.click();
  await expect(selected).toHaveText('10');
  await all.click();
  await expect(selected).toHaveText('2');
  await button(page, 'Complete').click();
  await button(page, 'Page 1').click();
  for (const id of ['MT-141', 'MT-137'])
    await expect(row(page, id).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  await expect(row(page, 'MT-140').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  await button(page, 'Clear selection').press('Enter');
  await expect(all).toBeFocused();
  await expect(all).not.toBeChecked();
  await expect(button(page, 'Clear selection')).toHaveCount(0);
});
test('search, facet pills and quick counts compose, with escape, clear and a keyboard path', async ({
  page,
}) => {
  await open(page);
  const query = page.getByRole('searchbox', { name: 'Search Project tasks' });
  await button(page, 'Task').press('/');
  await expect(query).toBeFocused();
  await query.fill('qa');
  await expect(rows(page)).toHaveCount(6);
  await expect(page.getByRole('radio', { name: 'Blocked 1' })).toBeVisible();
  await page.getByRole('radio', { name: 'Blocked 1' }).click();
  await expect(rows(page)).toHaveCount(1);
  await query.press('Escape');
  await expect(query).toHaveValue('');
  await expect(rows(page)).toHaveCount(3);
  await button(page, 'Filters').click();
  await expect(button(page, 'Clear filters')).toHaveClass(/mp-button--compact/);
  await check(page, 'Design').click();
  await check(page, 'High').click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Filters (2)' })).toBeFocused();
  await expect(page.getByText('No rows match these filters.')).toBeVisible();
  await button(page, 'Remove Team · Design').press('Enter');
  await expect(button(page, 'Remove Priority · High')).toBeFocused();
  await expect(rows(page)).toHaveCount(2);
  await button(page, 'Remove Priority · High').press('Space');
  await expect(query).toBeFocused();
  await expect(rows(page)).toHaveCount(3);
  await query.fill('impossible search');
  await expect(button(page, 'Clear search and filters')).toHaveClass(/mp-button--compact/);
  await button(page, 'Clear search and filters').click();
  await expect(query).toBeFocused();
  await expect(rows(page)).toHaveCount(8);
  await expect(page.getByRole('radio', { name: 'All 24' })).toBeChecked();
  const quick = page.locator('.mp-data-quick');
  await expect(quick.locator('.mp-selection-surface')).toHaveAttribute('data-moving', 'false');
  await expectSettledDigits(quick, [24, 8, 6, 3, 7]);
});
test('task names edit in place, validate, cancel, commit and record activity', async ({ page }) => {
  await open(page);
  const first = row(page, 'MT-142');
  const edit = button(first, 'Edit Task · MT-142');
  const field = first.getByRole('textbox', { name: 'Task · MT-142' });
  await first.getByText('Map the sign-up flow').dblclick();
  await expect(field).toBeFocused();
  await field.fill('  ');
  await field.press('Enter');
  await expect(first.getByRole('alert')).toContainText('Enter a task name');
  await field.press('Escape');
  await expect(edit).toBeFocused();
  await expect(first).toContainText('Map the sign-up flow');
  await edit.press('F2');
  await field.fill('Review the entry page');
  await field.press('Enter');
  await expect(first).toContainText('Review the entry page');
  await expect(edit).toBeFocused();
  await button(page, 'Details for MT-142').press('Enter');
  await expect(page.getByText('Renamed to Review the entry page')).toBeVisible();
  await button(page, 'Reset tasks').click();
  await expect(first).toContainText('Map the sign-up flow');
  await expect(page.locator('.mp-data-detail')).toHaveCount(0);
});
test('sort cycle, keyboard reordering and pointer grouping keep the same selection', async ({ page }) => {
  await open(page);
  await button(page, 'Points').click();
  await expect(page.locator('th[aria-sort]')).toHaveAttribute('aria-sort', 'ascending');
  await expect(rows(page).first().locator('[data-column="points"]')).toHaveText('2');
  await button(page, 'Points').click();
  await expect(rows(page).first().locator('[data-column="points"]')).toHaveText('8');
  await button(page, 'Points').click();
  await expect(page.locator('th[aria-sort]')).toHaveCount(0);
  await button(page, 'Move Team column').press('Enter');
  await button(page, 'Move column earlier').press('Enter');
  await expect(page.locator('th[data-mp-column-id]').first()).toHaveAttribute('data-mp-column-id', 'team');
  await page.keyboard.press('Escape');
  await expect(button(page, 'Move Team column')).toBeFocused();
  const zone = page.locator('.mp-table-group-zone');
  // Focus returns immediately, while the header is still moving up with the closing panel.
  await expect(zone.locator('.mp-table-column-viewport')).toHaveCSS('height', '0px');
  const start = await button(page, 'Move Team column').boundingBox();
  const end = await zone.boundingBox();
  if (!start || !end) throw Error('Missing column controls');
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x + start.width / 2, end.y + end.height / 2, { steps: 8 });
  await expect(zone).toHaveAttribute('data-mp-group-preview', '');
  await expect(page.locator('.mp-data-group')).toHaveCount(0);
  await page.mouse.up();
  await expect(page.getByRole('combobox', { name: 'Group by column' })).toContainText('Team');
  await expect(page.locator('.mp-data-group').first()).toContainText('Design');
  await expect(page.locator('.mp-data-group .mp-rolling-sr').first()).toHaveText('6');
  await page.locator('.mp-data-group button').first().click();
  await expect(rows(page)).toHaveCount(2);
  await expect(page.locator('.mp-data-dock .mp-rolling-sr')).toHaveText('3');
  await expect(page.getByText('2 selected outside view')).toBeVisible();
});
test('row context actions update a single project and the keyboard can dismiss them', async ({ page }) => {
  await open(page);
  const first = row(page, 'MT-142');
  await first.locator('[data-column="team"]').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Advance 10%' }).click();
  await expect(first.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '75');
  await expect(row(page, 'MT-141').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '40');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await first.press('Shift+F10');
  await expect(page.getByRole('menuitem', { name: 'Reopen' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(first).toBeFocused();
  await button(first, 'Actions for MT-142').click();
  await page.getByRole('menuitem', { name: 'Complete' }).click();
  await expect(first.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  await expect(first.getByText('Done')).toBeVisible();
});
test('hydrated controlled state waits for acceptance, including mixed selection and rejected edits', async ({
  page,
}) => {
  await controlled(page);
  const log = page.getByTestId('requests');
  const all = check(page, 'Select visible rows');
  await all.click();
  await expect(log).toHaveText('two,one');
  await expect(all).toHaveJSProperty('indeterminate', true);
  await expect(check(page, 'Select one')).not.toBeChecked();
  await button(page, 'Next page').click();
  await expect(log).toContainText('"page":2');
  await expect(rows(page).first()).toHaveAttribute('data-row-id', 'one');
  await button(page, 'Score').click();
  await expect(log).toContainText('"column":"score"');
  await expect(page.locator('th[aria-sort]')).toHaveCount(0);
  await button(page, 'Archive').click();
  await expect(log).toHaveText('two');
  await button(page, 'Edit Task · one').click();
  const field = page.getByRole('textbox', { name: 'Task · one' });
  await field.fill('Keep my draft');
  await field.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Could not save');
  await expect(field).toHaveValue('Keep my draft');
  await button(page, 'Accept changes').click();
  await field.press('Enter');
  await expect(row(page, 'one')).toContainText('Keep my draft');
  await button(page, 'Next page').click();
  await expect(rows(page).first()).toHaveAttribute('data-row-id', 'three');
  await expect(page.locator('html')).not.toHaveAttribute('data-hydration-error', /.+/);
});
test('loading, error and empty states never expose stale row actions', async ({ page }) => {
  await controlled(page);
  for (const [mode, text] of [
    ['loading', 'Loading rows…'],
    ['failed', 'Unable to load tasks'],
    ['empty', 'No rows to display.'],
  ]) {
    await button(page, mode).click();
    await expect(page.getByText(text, { exact: true })).toBeVisible();
    await expect(page.locator('.mp-data-loading .mp-liquid-loader[aria-hidden="true"]')).toHaveCount(
      mode === 'loading' ? 1 : 0,
    );
    await expect(rows(page)).toHaveCount(0);
    await expect(check(page, 'Select visible rows')).toBeDisabled();
    await expect(button(page, 'Archive')).toHaveCount(0);
  }
  await button(page, 'reduced').click();
  await button(page, 'Details for one').click();
  await expect(page.getByRole('link', { name: 'Design icons details' })).toBeVisible();
  await button(page, 'Details for one').click();
  await expect(page.locator('.mp-data-detail')).toHaveCount(0);
});
test('all input examples and a grouped task table fit narrow screens, switch languages and pass axe', async ({
  page,
}) => {
  test.setTimeout(65_000);
  await page.setViewportSize({ width: 320, height: 840 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await open(page);
  await noOverflow(page);
  const status = page.getByRole('combobox', { name: 'Status', exact: true });
  await status.click();
  await page.getByRole('option', { name: /Blocked/ }).click();
  await expect(rows(page)).toHaveCount(3);
  const scroll = page.locator('.mp-data-scroll');
  await scroll.evaluate((el) => el.scrollTo(el.scrollWidth, 0));
  await button(page, 'Details for MT-139').click();
  await expect(page.getByText('Activity · MT-139')).toBeInViewport();
  await expect.poll(() => page.evaluate(() => window.scrollX)).toBe(0);
  await page.getByRole('searchbox').fill('no results');
  await expect(button(page, 'Clear search and filters')).toBeInViewport();
  await button(page, 'Clear search and filters').click();
  await button(page, '简体中文').click();
  await expect(page.getByRole('table', { name: '项目任务' })).toBeVisible();
  await page.getByRole('combobox', { name: '按列分组' }).click();
  await page.getByRole('option', { name: '团队' }).click();
  await expect(page.locator('.mp-data-group').first()).toContainText('设计');
  await noOverflow(page);
  await audit(page);
  await page.getByRole('link', { name: '体验输入组件' }).click();
  await expect(page.locator('.inputs-grid .demo')).toHaveCount(6);
  await expect(page.getByRole('textbox', { name: '任务名称' })).toBeVisible();
  await noOverflow(page);
  await audit(page);
  await button(page, 'English').click();
  await expect(page.getByRole('textbox', { name: 'Task name' })).toBeVisible();
});
test('playground feedback persists across pages, clamps at zero and respects reduced motion', async ({
  page,
}) => {
  await page.goto('/');
  const range = page.getByRole('slider', { name: 'Press feedback' });
  await range.press('End');
  await expect(range).toHaveValue('1.5');
  const trial = check(page, 'Try it');
  const before = await trial.boundingBox();
  const scale = (target: Locator) =>
    target.evaluate((e) => new DOMMatrixReadOnly(getComputedStyle(e, '::before').transform).a);
  await trial.focus();
  await page.keyboard.down('Space');
  await expect.poll(() => scale(trial)).toBeLessThan(0.96);
  expect(await trial.boundingBox()).toEqual(before);
  await page.keyboard.up('Space');
  await page.locator('.mast').getByRole('link', { name: 'Components', exact: true }).click();
  await page.getByRole('link', { name: /^Morphic Data/ }).click();
  await page.reload();
  await expect(page.locator('.mp-data')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mp-feedback')),
    )
    .toBe('1.5');
  const first = check(page, 'Select MT-142');
  const box = row(page, 'MT-142').locator('.mp-data-checkbox__box');
  await first.focus();
  await page.keyboard.down('Space');
  await expect.poll(() => scale(box)).toBeLessThan(0.85);
  await page.keyboard.up('Space');
  await expect(first).toBeChecked();
  await page.getByRole('link', { name: 'Playground', exact: true }).click();
  await range.press('Home');
  await expect(range).toHaveValue('0');
  await trial.focus();
  await page.keyboard.down('Space');
  await expect.poll(() => scale(trial)).toBeCloseTo(1, 3);
  await page.keyboard.up('Space');
  await button(page, 'Reset').click();
  await expect(range).toHaveValue('1');
  await page.getByRole('switch', { name: 'Reduce motion' }).click();
  await page.locator('.mast').getByRole('link', { name: 'Components', exact: true }).click();
  await page.getByRole('link', { name: /^Morphic Data/ }).click();
  await first.focus();
  await page.keyboard.down('Space');
  expect(await scale(box)).toBeCloseTo(1, 3);
  await page.keyboard.up('Space');
  await expect(first).toBeChecked();
});
test('selection removes every adjacent rule and leaves geometry intact in either theme', async ({ page }) => {
  const transparent = (locator: Locator) =>
    locator.evaluateAll(
      (nodes) =>
        nodes.length > 0 &&
        nodes.every((node) => {
          const s = getComputedStyle(node);
          return (
            parseFloat(s.borderBottomWidth) > 0 &&
            /^(transparent|rgba\(0, 0, 0, 0\))$/.test(s.borderBottomColor)
          );
        }),
    );
  const cells = (id: string) => row(page, id).locator('td');
  const heights = () =>
    rows(page).evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await open(page);
    await button(page, 'Reset tasks').click();
    const before = await heights();
    for (const id of ['MT-142', 'MT-141', 'MT-140', 'MT-138', 'MT-137'])
      expect(await transparent(cells(id)), id).toBe(true);
    expect(await transparent(cells('MT-139'))).toBe(false);
    await check(page, 'Select MT-142').click();
    expect(await transparent(page.locator('.mp-data-table thead th'))).toBe(true);
    await button(page, 'Details for MT-141').click();
    expect(await transparent(page.locator('.mp-data-detail-body'))).toBe(true);
    await button(page, 'Details for MT-141').click();
    await button(page, 'Clear selection').click();
    expect(await transparent(page.locator('.mp-data-table thead th'))).toBe(false);
    for (const id of ['MT-142', 'MT-141', 'MT-140', 'MT-138', 'MT-137'])
      expect(await transparent(cells(id)), id).toBe(false);
    expect(await heights()).toEqual(before);
  }
});

test('multiple quick values and refused filter removals retain their actual state and focus', async ({
  page,
}) => {
  await controlled(page);
  await button(page, 'One facet').click();
  const design = button(page, 'Remove Team · Design');
  await design.press('Enter');
  await expect(design).toBeFocused();
  await expect(page.getByTestId('requests')).toContainText('"filters":{}');
  await button(page, 'Two teams').click();
  await expect(page.getByRole('radio', { name: /2 values/ })).toBeChecked();
  const dev = button(page, 'Remove Team · Dev');
  await dev.press('Space');
  await expect(dev).toBeFocused();
  await expect(design).toHaveCount(1);
  await expect(page.getByTestId('requests')).toContainText('"kind":["Design"]');
  await page.setViewportSize({ width: 370, height: 820 });
  await expect(page.getByRole('combobox', { name: 'Team' })).toContainText('2 values');
  await noOverflow(page);
  await button(page, 'Accept changes').click();
  await dev.press('Enter');
  await expect(page.getByRole('searchbox')).toBeFocused();
  await expect(page.getByRole('combobox', { name: 'Team' })).toContainText('Design');
  await expect(dev).toHaveCount(0);
  await expect(rows(page).last()).toHaveAttribute('data-row-id', 'three');
});

test('pagination shows keyboard pressure before releasing a page', async ({ page }) => {
  await open(page);
  const next = button(page, 'Page 2');
  await next.focus();
  await page.keyboard.down('Space');
  await expect(next).toHaveAttribute('data-mp-feedback-pressed', '');
  await expect
    .poll(() => next.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el, '::before').transform).a))
    .toBeLessThan(0.98);
  await expect(button(page, 'Page 1')).toHaveAttribute('aria-current', 'page');
  await page.keyboard.up('Space');
  await expect(next).not.toHaveAttribute('data-mp-feedback-pressed', '');
  await expect(next).toHaveAttribute('aria-current', 'page');
});

test('a refused clear leaves keyboard focus in the batch dock', async ({ page }) => {
  await controlled(page);
  const clear = button(page, 'Clear selection');
  await clear.press('Enter');
  await expect(clear).toBeFocused();
  await expect(check(page, 'Select two')).toBeChecked();
  await button(page, 'Accept changes').click();
  await clear.press('Enter');
  await expect(clear).toHaveCount(0);
  await expect(check(page, 'Select visible rows')).toBeFocused();
});
test('column grips and column controls use the same keyboard material as pagination', async ({ page }) => {
  await open(page);
  for (const target of [button(page, 'Move Team column'), button(page, 'Reorder columns')]) {
    await target.focus();
    await page.keyboard.down('Space');
    await expect
      .poll(() =>
        target.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el, '::before').transform).a),
      )
      .toBeLessThan(0.99);
    await page.keyboard.up('Space');
    await page.keyboard.press('Escape');
    await expect(target).not.toHaveAttribute('data-mp-feedback-pressed', '');
  }
});

test('hidden drafts follow row and column IDs without taking focus on remount', async ({ page }) => {
  await controlled(page);
  await button(page, 'Accept changes').click();
  await button(page, 'Edit Task · one').click();
  const input = page.getByRole('textbox', { name: 'Task · one' });
  await input.fill('An unsaved change');
  await button(page, 'Next page').click();
  await expect(input).toHaveCount(0);
  await button(page, 'Previous page').click();
  await expect(input).toHaveValue('An unsaved change');
  await expect(input).not.toBeFocused();
  const grouping = page.getByRole('combobox', { name: 'Group by column' });
  await grouping.click();
  await page.getByRole('option', { name: 'Team', exact: true }).click();
  await expect(input).toHaveValue('An unsaved change');
  await expect(input).not.toBeFocused();
  const query = page.getByRole('searchbox');
  await query.fill('labels');
  await expect(input).toHaveCount(0);
  await query.fill('');
  await expect(query).toBeFocused();
  await expect(input).toHaveValue('An unsaved change');
  await input.press('Escape');
  await expect(row(page, 'one')).toContainText('Design icons');
  await button(page, 'Edit Task · one').click();
  await expect(input).toHaveValue('Design icons');
  await input.fill('Discard if the row is deleted');
  await button(page, 'empty').click();
  await button(page, 'ready').click();
  await expect(input).toHaveCount(0);
  await expect(row(page, 'one')).toContainText('Design icons');
});

test('pending cell edits settle correctly across pages, including a delayed refusal', async ({ page }) => {
  await controlled(page);
  await button(page, 'Accept changes').click();
  await button(page, 'Defer saves').click();
  await button(page, 'Edit Task · one').click();
  const input = page.getByRole('textbox', { name: 'Task · one' });
  await input.fill('Publish the new icons');
  await input.press('Enter');
  await button(page, 'Next page').click();
  await button(page, 'Previous page').click();
  await expect(input).toHaveJSProperty('readOnly', true);
  await button(page, 'Reject pending').click();
  await expect(page.getByRole('alert')).toContainText('Could not save');
  await expect(input).toHaveValue('Publish the new icons');
  await expect(input).not.toBeFocused();
  await input.press('Enter');
  await button(page, 'Next page').click();
  await button(page, 'Accept pending').click();
  await button(page, 'Previous page').click();
  await expect(row(page, 'one')).toContainText('Publish the new icons');
  await expect(input).toHaveCount(0);
});

test('a delayed save returns focus only when the restored editor still owns it', async ({ page }) => {
  await controlled(page);
  await button(page, 'Accept changes').click();
  await button(page, 'Defer saves').click();
  const input = page.getByRole('textbox', { name: 'Task · one' });
  const edit = button(page, 'Edit Task · one');
  const search = page.getByRole('searchbox');
  for (const focusInside of [true, false]) {
    await edit.click();
    await input.fill(focusInside ? 'Revisit icons' : 'Refine icons');
    await input.press('Enter');
    await button(page, 'Next page').click();
    await button(page, 'Previous page').click();
    await expect(input).toHaveJSProperty('readOnly', true);
    const active = focusInside ? input : search;
    await active.focus();
    await expect(active).toBeFocused();
    // Finish the simulated request without moving focus onto the fixture control.
    await button(page, 'Accept pending').evaluate((el: HTMLButtonElement) => el.click());
    await expect(input).toHaveCount(0);
    await expect(focusInside ? edit : search).toBeFocused();
  }
});

test('keyboard users can leave a row action menu in the original tab order', async ({ page }) => {
  await open(page);
  const name = 'Actions for MT-142';
  const trigger = button(page, name);
  const details = button(page, 'Details for MT-142');
  for (const key of ['Tab', 'Shift+Tab', 'Escape']) {
    await trigger.focus();
    await trigger.press('ArrowDown');
    const region = page.getByRole('region', { name, exact: true });
    const menu = region.getByRole('menu', { name, exact: true });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press(key);
    await expect(key === 'Tab' ? details : trigger).toBeFocused();
    await expect(menu).toBeHidden();
  }
});
