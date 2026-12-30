// Verify a built preview or a deployed project site, including static guide URLs.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const base = new URL(process.argv[2] || 'http://127.0.0.1:4173/');
if (!base.pathname.endsWith('/')) base.pathname += '/';
const project = new URL('../', import.meta.url);
const { homepage, repository, version } = JSON.parse(
  await readFile(new URL('package.json', project), 'utf8'),
);
const tag = 'v' + version;
const installCommand = `npm install git+https://github.com/${repository.replace(/^github:/, '')}.git#${tag}`;
const browser = await chromium.launch();

try {
  const context = await browser.newContext({
    locale: 'en-US',
    colorScheme: 'light',
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
  });
  const get = async (path) => {
    const response = await context.request.get(new URL(path, base).href);
    assert.equal(response.status(), 200, path + ' HTTP ' + response.status());
    return response.body();
  };
  const index = await get('llms.txt');
  assert.deepEqual(index, await readFile(new URL('llms.txt', project)), 'llms.txt is stale');
  const links = Array.from(index.toString().matchAll(/\]\((https?:\/\/[^)]+)\)/g), (match) => match[1]);
  const catalog = JSON.parse(await readFile(new URL('site/catalog.json', project), 'utf8'));
  const roots = catalog.filter((item) => !item.family);
  // Resolve the file list locally, so a cached or partial Registry response
  // cannot remove a missing asset from the set this check expects.
  const registry = JSON.parse(await readFile(new URL('site-dist/r/registry.json', project), 'utf8'));
  const entries = registry.items.map(({ name }) => {
    assert.match(name, /^[a-z][a-z0-9-]*$/);
    return 'r/' + name + '.json';
  });
  assert.ok(links.length >= roots.length + 5);
  for (const item of roots)
    assert.ok(links.includes(homepage + 'docs/components/' + (item.component ?? item.name) + '.md'));
  const files = [
    'r/registry.json',
    'r/examples.json',
    'r/provenance.json',
    ...entries,
    'original.html',
    'morphic.svg',
    'index.md',
    ...catalog
      .filter((item) => item.family || item.component)
      .map((item) => 'docs/components/' + item.name + '.md'),
    ...links.map((link) => {
      assert.ok(link.startsWith(homepage), link);
      return link.slice(homepage.length);
    }),
  ];
  for (let i = 0; i < files.length; i += 4) {
    await Promise.all(
      files.slice(i, i + 4).map(async (file) => {
        const response = await get(file);
        const local = await readFile(new URL('site-dist/' + file, project));
        assert.equal(response.equals(local), true, file + ' differs from site-dist');
      }),
    );
  }
  await page.goto(base.href);
  const lab = page.getByTestId('lab');
  await lab.waitFor();
  // A production CSS transform can bake the ancestor's mode into a variable.
  // Compare actual paints, including a mode switch inside a palette boundary.
  const palettes = await page.evaluate(() => {
    const parent = document.createElement('div');
    const child = document.createElement('div');
    const reference = document.createElement('div');
    parent.append(child);
    document.body.append(parent, reference);
    const paint = (node) => {
      node.style.cssText =
        'background:var(--mp-bg);color:var(--mp-text);border-color:var(--mp-accent);outline-color:var(--mp-floating);border-left-color:var(--mp-primary,var(--mp-accent));border-right-color:var(--mp-primary-ink,var(--mp-accent-ink))';
      const style = getComputedStyle(node);
      return [
        style.backgroundColor,
        style.color,
        style.borderTopColor,
        style.outlineColor,
        style.borderLeftColor,
        style.borderRightColor,
      ];
    };
    const results = [];
    for (const palette of ['violet', 'blue', 'teal', 'aqua', 'cyan', 'amber', 'rose', 'slate']) {
      parent.dataset.mpPalette = reference.dataset.mpPalette = palette;
      for (const theme of ['light', 'dark']) {
        parent.dataset.mpTheme = theme === 'dark' ? 'light' : 'dark';
        child.dataset.mpTheme = reference.dataset.mpTheme = theme;
        results.push({ palette, theme, local: paint(child), direct: paint(reference) });
      }
    }
    parent.remove();
    reference.remove();
    return results;
  });
  for (const { palette, theme, local, direct } of palettes)
    assert.deepEqual(local, direct, 'Nested ' + palette + ' ' + theme + ' has different colors');
  assert.equal(new Set(palettes.map(({ local }) => local[0])).size, 16, 'Distinct palette backgrounds');
  await lab.press('Home');
  await page.waitForFunction(() => {
    const pair = document.querySelector('[data-testid="lab"]');
    return (
      pair?.getAttribute('aria-valuenow') === '0' &&
      pair.querySelectorAll('[data-mp-fusion-grip]').length === 1 &&
      pair.querySelectorAll('[data-mp-fusion] > circle').length === 1
    );
  });
  assert.equal(await page.getByRole('slider', { name: 'Distance', exact: true }).inputValue(), '0');
  await lab.press('End');
  await page.waitForFunction(() => {
    const grips = document.querySelectorAll('.mp-fusion-field__contact');
    return grips.length === 2 && Array.from(grips).every((node) => getComputedStyle(node).opacity === '1');
  });
  assert.equal(await lab.evaluate((node) => getComputedStyle(node).outlineStyle), 'none');
  await page.getByTestId('lab').locator('[data-mp-bridge]').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByTestId('lab').locator('[data-mp-bridge]').waitFor();
  const preset = page.getByRole('combobox', { name: 'Material' });
  await preset.click();
  await page.locator('.mp-select-sheet [data-mp-bridge]').waitFor();
  await page.getByRole('option', { name: 'Viscous' }).click();
  await page.locator('.mp-select-sheet').waitFor({ state: 'hidden' });
  assert.equal(await preset.textContent(), 'Viscous');
  assert.equal(await page.getByRole('slider', { name: 'Fusion blur' }).inputValue(), '7');
  await page.getByRole('link', { name: 'Components', exact: true }).click();
  await page.locator('.directory-index').waitFor();
  assert.deepEqual(await page.locator('.mast nav a').allTextContents(), [
    'Playground',
    'Components',
    'Showcase',
    'Docs',
  ]);
  assert.equal(await page.locator('.directory-index a').count(), roots.length);
  await page.getByRole('link', { name: /^Morphic Input/ }).click();
  await page.locator('.inputs-grid').waitFor();
  assert.equal(await page.locator('.inputs-grid .demo').count(), 6);
  await page.getByRole('button', { name: 'Clear task name' }).click();
  assert.equal(await page.getByRole('textbox', { name: 'Task name', exact: true }).inputValue(), '');
  await page.locator('a[href="#/components/data"]').click();
  await page.getByRole('table', { name: 'Project tasks' }).waitFor();
  assert.equal(await page.locator('.mast .version').textContent(), tag, 'Data page version is stale');
  assert.equal(await page.locator('tr[data-row-id]').count(), 8);
  await page.getByRole('button', { name: 'Clear selection' }).click();
  assert.equal(await page.locator('tr[data-selected]').count(), 0);
  const activity = page.getByRole('region', { name: 'Project activity', exact: true });
  const chart = activity.getByRole('slider', { name: 'Daily events' });
  await activity.getByRole('button', { name: /^Activity dates/ }).click();
  const dates = page.getByRole('dialog', { name: 'Activity dates' });
  await dates.getByRole('button', { name: 'Last 30 days' }).click();
  assert.equal(await chart.getAttribute('aria-valuemax'), '7', 'A draft changed the chart');
  await dates.getByRole('button', { name: 'Apply', exact: true }).click();
  await activity.locator('[role="slider"][aria-valuemax="30"]').waitFor();
  await page.getByRole('link', { name: 'Table API' }).click();
  await page.locator('[data-example="MorphicTable"]').waitFor();
  await page.goto(new URL('#/components/Calendar', base).href);
  const datePill = page.locator('.preview .mp-cal-trigger');
  await datePill.press('Enter');
  await page.locator('.preview .mp-cal-title').press('Enter');
  await page.locator('.preview .mp-cal-month').first().waitFor();
  assert.equal(await page.locator('.preview .mp-cal-month').count(), 12);
  await page.keyboard.press('Escape');
  await page.locator('.preview .mp-cal-trigger:focus[aria-expanded="false"]').waitFor();
  await page.goto(new URL('#/components/Calendar/quick', base).href);
  await page.getByRole('button', { name: /^Log window/ }).click();
  await page.getByRole('button', { name: 'Last 15 min', exact: true }).click();
  await page.locator('[data-example="CalendarQuick"] .mp-cal-trigger[data-mp-tooltip-trigger]').waitFor();
  assert.match(await datePill.getAttribute('aria-label'), /\d{2}:\d{2}:\d{2}/);
  assert.equal(await datePill.getAttribute('title'), null);
  await page.goto(new URL('#/components/FieldLabel', base).href);
  const labels = page.locator('.preview [data-example="FieldLabel"]');
  const projectInput = labels.locator('input.mp-input[name="project"]');
  await labels.locator('label[for]').filter({ hasText: 'Project name' }).click();
  assert.equal(await projectInput.evaluate((node) => node === document.activeElement && node.required), true);
  assert.equal(await labels.locator('.mp-checkbox__root[role="checkbox"]').count(), 2);
  assert.equal(await labels.getByRole('checkbox', { name: 'Search' }).isChecked(), true);
  const notes = labels.getByRole('checkbox', { name: 'Notes' });
  assert.equal(await notes.isChecked(), false);
  await notes.press('Space');
  assert.equal(await notes.isChecked(), true);
  const exampleSource = page.locator('.detail > .mp-code-block pre code').filter({ hasText: '<Checkbox' });
  await exampleSource.waitFor();
  assert.match(await exampleSource.textContent(), /<Input\b/);
  assert.doesNotMatch(await exampleSource.textContent(), /<input\b/);
  await page.goto(new URL('#/components/Input/loading', base).href);
  const query = page.getByRole('textbox', { name: 'Find tasks' });
  await page.locator('.preview [data-mp-glide-wave]').waitFor();
  assert.equal(await query.getAttribute('aria-busy'), 'true');
  await query.press('Escape');
  assert.equal(await query.getAttribute('aria-busy'), null);
  await query.press('Enter');
  await page.locator('.preview [data-mp-glide-wave]').waitFor();
  await page.goto(new URL('#/components/Input/compact', base).href);
  const preview = page.locator('.preview .demo');
  const search = preview.getByRole('searchbox', { name: 'Search' });
  await search.fill('Release check');
  assert.equal(await search.getAttribute('size'), '18');
  assert.equal((await search.boundingBox()).height, 32);
  await preview.getByRole('switch', { name: 'Compact layout' }).press('Space');
  assert.equal((await search.boundingBox()).height, 48);
  assert.equal(await search.inputValue(), 'Release check');
  await page.goto(new URL('#/components/Switch/compact', base).href);
  await preview.getByRole('switch', { name: 'Line numbers' }).press('Space');
  await preview.locator('.mp-code-block code:not([data-mp-code-lines])').waitFor();
  await page.goto(new URL('#/components/RadioGroup/compact', base).href);
  const list = preview.getByRole('radio', { name: 'List' });
  await list.click();
  await preview.getByRole('switch', { name: 'Show as segments' }).press('Space');
  await preview.locator('.mp-radio-group--compact').waitFor();
  assert.equal(await list.getAttribute('aria-checked'), 'true');
  assert.equal((await list.boundingBox()).height, 32);
  const sidebar = page.locator('.sidebar .links');
  await sidebar.getByRole('link', { name: 'Surface', exact: true }).click();
  await sidebar.getByRole('link', { name: 'Link', exact: true }).press('Enter');
  await page.waitForURL('**/#/components/Link');
  await sidebar.locator('a[aria-current="page"] .mp-navigation__indicator').waitFor();
  assert.equal(
    await sidebar.evaluate((index) => {
      const target = index.querySelector('a[aria-current="page"]').getBoundingClientRect();
      const box = index.getBoundingClientRect();
      return target.left - box.left >= 6 && box.right - target.right >= 6;
    }),
    true,
    'The sidebar has no room for the moving selection',
  );
  await page.goto(new URL('#/components/Input/endAction', base).href);
  const task = page.getByRole('textbox', { name: 'New task' });
  await task.fill('Verify release');
  await page.getByRole('switch', { name: 'clearable' }).click();
  assert.equal(await task.inputValue(), 'Verify release');
  await page.getByRole('button', { name: 'Add task' }).click();
  assert.equal(await task.inputValue(), '');
  assert.match(await page.locator('.preview output').textContent(), /Verify release/);
  await page.getByRole('radio', { name: 'Basic', exact: true }).click();
  await page.locator('.preview [data-example="Input"] [data-mp-body]').first().waitFor({ state: 'attached' });
  await page.goto(new URL('#/components/Button', base).href);
  const action = page.getByRole('button', { name: 'Bookmark', exact: true });
  const initialWidth = (await action.boundingBox()).width;
  await action.click();
  const saved = page.getByRole('button', { name: 'Remove bookmark', exact: true });
  await saved.waitFor();
  await page.waitForFunction(() => !document.querySelector('.preview [data-mp-resizing]'));
  assert.ok((await saved.boundingBox()).width > initialWidth, 'Button did not grow with its label');
  await page.goto(new URL('#/showcase/studio', base).href);
  const field = page.locator('.studio-playlist').getByRole('textbox', { name: 'Playlist name' });
  await field.fill('Night shift');
  await page.locator('.studio-inspector').getByRole('radio', { name: 'Compact' }).click();
  assert.equal((await field.boundingBox()).height, 32);
  assert.equal(await field.inputValue(), 'Night shift');
  await page.goto(new URL('#/components/Input/group', base).href);
  await page.getByRole('radio', { name: 'Install', exact: true }).click();
  const install = page.getByRole('region', { name: 'Install source' });
  assert.ok(
    (await install.locator('pre').first().textContent()).includes(new URL('r/input-group.json', base).href),
  );
  assert.ok(
    (await install.locator('pre').last().textContent()).includes('@/components/ui/morphic/input-group'),
  );
  await page.goto(new URL('#/components/Button/magnetic', base).href);
  await page.locator('.preview [data-example="MagneticButton"]').waitFor();
  await page.goto(new URL('#/components/ChatComposer', base).href);
  const draft = page.locator('.preview .mp-composer__input');
  await draft.fill('First line\nSecond line\nThird line');
  await page.waitForFunction(
    () => document.querySelector('.preview .mp-composer__control')?.clientHeight === 104,
  );
  const wash = page.locator('.preview .mp-focus-contour__wash');
  await wash.waitFor();
  assert.ok(await wash.evaluate((element) => Number(getComputedStyle(element).opacity) > 0));
  assert.equal(await page.locator('.preview .mp-focus-contour__mark').count(), 0);
  assert.deepEqual(
    await draft.evaluate((node) => {
      const style = getComputedStyle(node);
      return [node === document.activeElement, style.filter, style.transform, style.outlineStyle];
    }),
    [true, 'none', 'none', 'none'],
  );
  await draft.fill('');
  await page.waitForFunction(
    () => document.querySelector('.preview .mp-composer__control')?.clientHeight === 56,
  );
  await page.getByRole('link', { name: 'Showcase' }).click();
  await page.getByRole('button', { name: /Solar Radio/ }).click();
  await page.getByRole('heading', { name: 'Solar Radio' }).waitFor();
  assert.equal(await page.locator('.mix-count .mp-rolling-sr').textContent(), '183,604');
  await page.getByRole('link', { name: 'Docs', exact: true }).click();
  await page.getByRole('heading', { name: 'Get started' }).waitFor();
  await page.getByRole('heading', { name: 'Type and icons' }).waitFor();
  assert.match(await page.locator('.guide').textContent(), /export default function Level/);
  assert.equal(
    await page.getByLabel('Terminal code', { exact: true }).textContent(),
    installCommand,
    'The default installation must use the displayed Git tag',
  );
  await page.getByRole('radio', { name: 'jsDelivr' }).click();
  await page.waitForURL('**/#/docs/cdn');
  assert.equal(
    await page.getByLabel('cdn.html code', { exact: true }).textContent(),
    (await readFile(new URL('docs/cdn.html', project), 'utf8')).trimEnd(),
    'The copied browser example must match the standalone file',
  );
  assert.equal(await page.getByRole('link', { name: 'Open example' }).getAttribute('href'), './cdn.html');
  await page.getByRole('radio', { name: 'GitHub' }).click();
  await page.waitForURL('**/#/docs/git');
  assert.equal(
    await page.getByLabel('Terminal code', { exact: true }).textContent(),
    installCommand,
    'The Git command must pin the matching tag',
  );
  await page.goto(new URL('#/docs', base).href);
  await page.getByRole('radio', { name: 'GitHub', checked: true }).waitFor();
  await page.getByRole('button', { name: 'Color theme', exact: true }).click();
  const contour = page.locator('.mp-popover-outline__line');
  await contour.waitFor({ state: 'attached' });
  await page.waitForFunction(() => {
    const outline = document.querySelector('.mp-popover-outline__line');
    return outline && outline.getAttribute('d') && getComputedStyle(outline).stroke !== 'none';
  });
  assert.equal(await contour.evaluate((path) => getComputedStyle(path).strokeWidth), '1px');
  await page.getByRole('button', { name: 'Teal', exact: true }).click();
  await page.getByRole('radio', { name: 'Dark', exact: true }).click();
  const themed = page.locator('html[data-mp-palette="teal"][data-mp-theme="dark"]:not([data-theme-reveal])');
  await themed.waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'Get started' }).waitFor();
  await themed.waitFor();
  assert.deepEqual(errors, []);
  console.log(
    base.href +
      ' verified ' +
      tag +
      ', palette persistence, focus, complete fusion, sidebar travel, floating outline, FieldLabel composition, Input loading and actions, compact controls, Button labels, six input patterns, composer resizing, project tasks, activity filters, calendar, playlist, Git and jsDelivr guides and ' +
      links.length +
      ' llms.txt links, studio controls and ' +
      entries.length +
      ' Registry items.',
  );
} finally {
  await browser.close();
}
