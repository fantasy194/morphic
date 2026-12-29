// Before release, serve only Morphic from disk. React still comes from the
// public import map. After release, exercise the unmodified Pages document.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from '@playwright/test';

const live = process.argv.includes('--live');
const engines = process.argv.includes('--all') ? [chromium, firefox, webkit] : [chromium];
const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root));
const { homepage, repository, version } = JSON.parse(await read('package.json'));
const prefix = `https://cdn.jsdelivr.net/gh/${repository.slice('github:'.length)}@v${version}/cdn/`;
const files = new Map();
for (const file of ['morphic.js', 'morphic.css', 'core.js']) {
  files.set(prefix + file, await read('cdn/' + file));
}
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const source = new URL('docs/cdn.html', root);
const example = live ? new URL('cdn.html', homepage) : source;

for (const engine of engines) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 820 } });
    const errors = [];
    const responses = new Map();
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('requestfailed', (request) => errors.push(request.url() + ' ' + request.failure()?.errorText));
    page.on('response', (response) => {
      if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
      if (files.has(response.url())) responses.set(response.url(), response);
    });
    if (!live) {
      await page.route('https://cdn.jsdelivr.net/gh/**', async (route) => {
        const url = route.request().url();
        if (!files.has(url)) return route.abort();
        return route.fulfill({
          body: files.get(url),
          contentType: url.endsWith('.css') ? 'text/css' : 'text/javascript',
          headers: { 'access-control-allow-origin': '*' },
        });
      });
    }
    const navigation = await page.goto(example.href, { timeout: 60_000 });
    if (live) {
      assert.equal(navigation.status(), 200);
      assert.equal(digest(await navigation.body()), digest(await read('docs/cdn.html')), 'Stale CDN example');
    }
    assert.deepEqual(errors, []);
    await page.getByRole('heading', { name: 'Audio settings' }).waitFor();
    const select = page.getByRole('combobox', { name: 'Output' });
    await select.click();
    await page.getByRole('option', { name: 'Headphones' }).click();
    assert.equal((await select.innerText()).trim(), 'Headphones');
    const slider = page.getByRole('slider', { name: 'Volume' });
    assert.equal(await slider.inputValue(), '65');
    await slider.press('ArrowRight');
    assert.equal(await slider.inputValue(), '66');
    await page.evaluate(() => (document.documentElement.dataset.mpTheme = 'dark'));
    assert.equal(
      await page.locator('.audio').evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(24, 33, 48)',
    );
    await select.press('Enter');
    await page.getByRole('option', { name: 'Studio speakers' }).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('listbox').waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    const neck = await page.evaluate(async (url) => {
      const { fillet } = await import(url);
      return fillet(0, 0, 20, 40, 0, 20, 8)?.neck;
    }, prefix + 'core.js');
    assert.ok(neck > 0);
    // Mount a second consumer through the example's unmodified import map.
    // Verify a new public export and native form data in the distributed bundle.
    await page.evaluate(async () => {
      const { createElement } = await import('react');
      const { createRoot } = await import('react-dom/client');
      const { Calendar } = await import('@fantasy194/morphic');
      const form = document.createElement('form');
      form.id = 'calendar-check';
      document.body.append(form);
      createRoot(form).render(
        createElement(Calendar, {
          mode: 'multiple',
          label: 'Review dates',
          locale: 'en-US',
          name: 'review',
          defaultMonth: '2024-02',
        }),
      );
    });
    await page.getByRole('button', { name: /^Review dates/ }).click();
    await page.locator('[data-date="2024-02-29"]').click();
    await page.locator('[data-date="2024-02-27"]').click();
    const reviewDates = () =>
      page.locator('#calendar-check').evaluate((form) => new FormData(form).getAll('review'));
    assert.deepEqual(await reviewDates(), []);
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    assert.deepEqual(await reviewDates(), ['2024-02-27', '2024-02-29']);
    // Check the additional component exports and nested palettes as a CDN
    // consumer would, without resolving any files from the local package.
    await page.evaluate(async () => {
      const { createElement: h } = await import('react');
      const { createRoot } = await import('react-dom/client');
      const {
        Button,
        Icon,
        TextTransition,
        SourceToast,
        Input,
        Switch,
        SegmentedControl,
        FusionField,
        MorphicProvider,
        InputGroup,
        InputGroupInput,
        InputGroupAddon,
        InputGroupText,
        buttonVariants,
        cn,
      } = await import('@fantasy194/morphic');
      const scope = document.createElement('div');
      scope.id = 'component-check';
      scope.dataset.mpPalette = 'aqua';
      scope.dataset.mpTheme = 'light';
      document.body.append(scope);
      createRoot(scope).render(
        h(
          'section',
          null,
          h(Button, null, h(Icon, { name: 'bell' }), h(TextTransition, null, 'Reminders')),
          h(
            MorphicProvider,
            { density: 'compact', mode: 'light', palette: 'teal' },
            h(
              InputGroup,
              null,
              h(InputGroupInput, { label: 'Playlist name', defaultValue: 'Moon' }),
              h(InputGroupAddon, { align: 'inline-end' }, h(InputGroupText, null, 'Draft')),
            ),
            h(
              'a',
              {
                href: '#component-check',
                className: cn(buttonVariants({ variant: 'outline' }), 'host-button'),
              },
              'Jump to controls',
            ),
          ),
          h(Input, {
            name: 'pending',
            label: 'Pending query',
            defaultValue: 'Edit me',
            density: 'compact',
            size: 18,
            loading: true,
          }),
          h(Switch, { size: 'compact', label: 'Wrap lines' }),
          h(SegmentedControl, {
            label: 'Layout',
            size: 'compact',
            items: [
              { value: 'grid', label: 'Grid' },
              { value: 'list', label: 'List' },
            ],
          }),
          h(FusionField, { label: 'Merged pair', minDistance: 0, defaultValue: 0 }),
          h(SourceToast, {
            items: [
              { id: '1', title: 'First' },
              { id: '2', title: 'Second' },
            ],
            onDismiss: () => {},
          }),
        ),
      );
    });
    const scope = page.locator('#component-check');
    const playlist = scope.getByRole('textbox', { name: 'Playlist name' });
    assert.equal((await playlist.boundingBox()).height, 32);
    await playlist.fill('Moonlight');
    assert.equal(await playlist.inputValue(), 'Moonlight');
    assert.equal(await scope.locator('.host-button').textContent(), 'Jump to controls');
    const query = scope.getByRole('textbox', { name: 'Pending query' });
    await scope.locator('[data-mp-glide-wave]').waitFor();
    assert.equal(await query.getAttribute('aria-busy'), 'true');
    assert.equal(await query.getAttribute('size'), '18');
    assert.equal((await query.boundingBox()).height, 32);
    await query.fill('Still editable');
    assert.equal(await query.inputValue(), 'Still editable');
    const compactSwitch = scope.getByRole('switch', { name: 'Wrap lines' });
    const track = await compactSwitch.evaluate((el) => {
      const style = getComputedStyle(el, '::before');
      return [style.width, style.height];
    });
    assert.deepEqual(track, ['32px', '18px']);
    await compactSwitch.press('Space');
    assert.equal(await compactSwitch.getAttribute('aria-checked'), 'true');
    const layout = scope.getByRole('radiogroup', { name: 'Layout' });
    assert.equal((await layout.boundingBox()).height, 32);
    await layout.getByRole('radio', { name: 'Grid' }).press('ArrowRight');
    await layout.locator('[role="radio"][aria-checked="true"]').filter({ hasText: 'List' }).waitFor();
    assert.equal(await scope.locator('[data-mp-fusion-grip]').count(), 1);
    assert.ok(
      await scope.evaluate((node) => getComputedStyle(node).getPropertyValue('--mp-floating-outline').trim()),
    );
    const button = scope.getByRole('button', { name: 'Reminders', exact: true });
    await button.locator('.mp-icon').waitFor();
    await scope.locator('.mp-source-stack-row[data-ready]').nth(1).waitFor();
    assert.equal(await scope.locator('.mp-source-stack-row').count(), 2);
    const fill = () =>
      button.locator('.mp-button__surface').evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(await fill(), 'rgb(0, 224, 225)');
    await scope.evaluate((el) => (el.dataset.mpPalette = 'cyan'));
    assert.equal(await fill(), 'rgb(19, 169, 189)');
    await scope.evaluate((el) => (el.dataset.mpTheme = 'dark'));
    assert.equal(await fill(), 'rgb(66, 186, 202)');
    for (const [url, expected] of files) {
      const response = responses.get(url);
      assert.ok(response?.ok(), 'Missing ' + url);
      assert.equal(digest(await response.body()), digest(expected), url);
    }
    assert.deepEqual(errors, []);
    console.log(
      `${engine.name()} verified ${example.href} and all three v${version} files (${live ? 'live' : 'local'}).`,
    );
  } finally {
    await browser.close();
  }
}
