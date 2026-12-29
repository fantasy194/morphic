import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import catalog from '../../site/catalog.json' with { type: 'json' };
import { expectSettledDigits } from './rolling-digits';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('material presets retune live components and blur can be removed independently', async ({ page }) => {
  await page.goto('/');
  const preset = page.getByRole('combobox', { name: 'Material' });
  const lab = page.getByTestId('lab');
  const blur = page.getByRole('slider', { name: 'Fusion blur' });
  await expect(preset).toHaveText('Balanced');
  await expect(lab.locator('[data-mp-seam]')).toHaveCount(1);
  await preset.click();
  await page.getByRole('option', { name: 'Viscous' }).click();
  await expect(preset).toHaveText('Viscous');
  await expect(blur).toHaveValue('7');
  await expect(page.getByRole('slider', { name: 'Damping' })).toHaveValue('0.89');
  await expect(lab).toHaveAttribute('aria-valuenow', '102');
  await blur.press('Home');
  await expect(preset).toHaveText('Custom');
  await expect(lab.locator('[data-mp-seam]')).toHaveCount(0);
  await expect(lab.locator('[data-mp-bridge]')).toHaveCount(1);
  await expect(preset.locator('[data-mp-seam]')).toHaveCount(0);
  await page.getByRole('button', { name: 'View code' }).click();
  await expect(page.getByRole('dialog').locator('code')).toContainText('fusionBlur={0}');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(blur).toHaveValue('4');
  await expect(preset).toHaveText('Balanced');
});

test('preview slow motion leaves the Select trigger fixed and respects the system preference', async ({
  page,
}) => {
  await page.clock.install({ time: 0 });
  await page.goto('/#/components/Select');
  await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  const slow = page.getByRole('switch', { name: 'Slow motion' });
  await slow.click();
  await page.clock.runFor(700);
  const field = page.getByRole('combobox', { name: 'Audio output' });
  const start = (await field.boundingBox())!;
  await field.click();
  const sheet = page.locator('.mp-select-positioner:not([hidden]) .mp-select-sheet');
  await page.clock.runFor(208);
  const extent = Number(await sheet.getAttribute('data-extent'));
  expect(extent).toBeGreaterThan(0);
  expect(extent).toBeLessThan(0.8);
  await page.clock.runFor(1100);
  await expect(sheet).toHaveAttribute('data-extent', '1.000');
  const end = (await field.boundingBox())!;
  expect(Math.abs(start.y - end.y)).toBeLessThan(1);
  const rect = (await sheet.boundingBox())!;
  const stage = (await page.locator('.preview').boundingBox())!;
  expect(stage.y + stage.height).toBeGreaterThanOrEqual(rect.y + rect.height - 1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(slow).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.clock.runFor(64);
  await expect(field).toBeFocused();
  await expect(sheet).toBeHidden();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(slow).toBeVisible();
  await field.click();
  await page.clock.runFor(160);
  expect(Number(await sheet.getAttribute('data-extent'))).toBeLessThan(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(slow).toHaveCount(0);
  await expect(sheet).toHaveAttribute('data-extent', '1.000');
});

test('lab switches renderers, cancels a drag, and exports the current material', async ({
  page,
  context,
  browserName,
}) => {
  await page.goto('/');
  const lab = page.getByTestId('lab');
  const bridge = lab.locator('[data-mp-bridge]');
  await expect(bridge).toHaveCount(1);
  await lab.press('End');
  await expect(lab).toHaveAttribute('aria-valuenow', '215');
  await expect(bridge).toHaveCount(0);
  await lab.press('Home');
  await expect(lab).toHaveAttribute('aria-valuenow', '0');
  await expect(lab.locator('[data-mp-fusion-grip]')).toHaveCount(1);
  await expect(bridge).toHaveCount(0);
  await lab.press('Shift+ArrowRight');
  await expect(lab).toHaveAttribute('aria-valuenow', '10');
  await expect(bridge).toHaveCount(1);
  await page.getByRole('radio', { name: 'Filter' }).click();
  await expect(bridge).toHaveCount(0);
  await expect(lab.locator('g[filter]')).toHaveCount(1);
  await expect(lab.locator('g[filter] text')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hide fields' }).click();
  await expect(lab.locator('.mp-fusion-field__orbits')).toHaveCount(0);
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(lab).toHaveAttribute('aria-valuenow', '102');
  await expect(bridge).toHaveCount(1);
  await expect(lab.locator('.mp-fusion-field__orbits')).toHaveCount(1);

  const bounds = (await lab.boundingBox())!;
  const x = bounds.x + bounds.width * 0.65;
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 88, y, { steps: 4 });
  await expect(lab).not.toHaveAttribute('aria-valuenow', '102');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(lab).toHaveAttribute('aria-valuenow', '102');

  await page.getByRole('slider', { name: 'Stiffness' }).press('End');
  const open = page.getByRole('button', { name: 'View code' });
  await open.click();
  const modal = page.getByRole('dialog');
  await expect(modal).toHaveAccessibleName('Motion settings');
  await expect(modal.locator('code')).toContainText('stiffness={560}');
  await expect(modal.locator('code')).toContainText(
    '<FusionField label="Drag distance" defaultValue={102} renderer="geometry" showFields',
  );
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await modal.getByRole('button', { name: 'Copy' }).click();
    await expect(modal.getByRole('button', { name: 'Copied' })).toBeVisible();
    const pasted = await page.evaluate(() => navigator.clipboard.readText());
    expect(pasted.replace(/\r\n/g, '\n')).toBe(await modal.locator('code').textContent());
  }
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
});

test('locale, theme and reduced motion survive navigation and reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Dark mode' }).click();
  await page.getByRole('switch', { name: 'Reduce motion' }).click();
  await page.getByRole('button', { name: 'Step' }).click();
  await expect(page.getByTestId('lab').locator('[data-mp-bridge]')).toHaveCount(0);
  await page.getByRole('button', { name: '简体中文' }).click();
  await page.getByRole('link', { name: '文档', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('快速开始');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await expect(page.locator('html')).toHaveAttribute('data-mp-theme', 'dark');
  await page.getByRole('link', { name: '动效实验室' }).click();
  await expect(page.getByRole('switch', { name: '减少动效' })).toBeChecked();
  await page.getByRole('switch', { name: '减少动效' }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.getByRole('switch', { name: '系统已减少动效' })).toBeDisabled();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.getByRole('switch', { name: '减少动效' })).not.toBeChecked();
});

test('all live examples have source, public types and a working Markdown link', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/#/components/LiquidSlider');
  const field = page.getByRole('searchbox');
  await field.fill('number');
  await field.press('Enter');
  await expect(page).toHaveURL(/RollingNumber$/);
  await page.setViewportSize({ width: 360, height: 762 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const root of catalog.filter((item) => !item.family)) {
    const id = root.component ?? root.name;
    await page.getByRole('combobox', { name: 'Choose a component' }).click();
    await page
      .getByRole('option', {
        name: root.title ?? id.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^AI(?=[A-Z])/, 'AI '),
        exact: true,
      })
      .click();
    const examples = [root, ...catalog.filter((item) => item.family === root.name)];
    for (const { name, component, example, exampleKey } of examples) {
      if (example) {
        const group = page.getByRole('radiogroup', { name: 'Choose an example' });
        await expect(group.getByRole('radio')).toHaveCount(examples.length);
        const choice = group.getByRole('radio', { name: example.en, exact: true });
        if (exampleKey) await choice.click();
        await expect(choice).toBeChecked();
      }
      await expect(page).toHaveURL(
        new RegExp('#/components/' + id + (exampleKey ? '/' + exampleKey : '') + '$'),
      );
      const demo = page.locator(`[data-example="${name}"]`);
      await expect(demo).toBeVisible();
      const systemControls = await demo.evaluate((root) =>
        Array.from(
          root.querySelectorAll<HTMLElement>(
            'input[type=checkbox],input[type=radio],input[type=range],select,progress,[title]',
          ),
        )
          .filter((node) => {
            // Base UI uses both 1px inputs and fully clipped range inputs.
            const { width, height } = node.getBoundingClientRect();
            const style = getComputedStyle(node);
            return (
              width > 1 &&
              height > 1 &&
              style.visibility !== 'hidden' &&
              style.opacity !== '0' &&
              style.clipPath !== 'inset(50%)' &&
              (node.hasAttribute('title') || style.appearance !== 'none')
            );
          })
          .map((node) => node.outerHTML.slice(0, 140)),
      );
      expect(systemControls, name).toEqual([]);
      await expect(page.locator('.detail > .mp-code-block pre code')).toContainText('@fantasy194/morphic');
      await page.getByRole('radio', { name: 'API', exact: true }).click();
      await expect(page.locator('.detail > .mp-code-block pre code')).toContainText(component ?? name);
      const href = `./docs/components/${id}.md`;
      await expect(page.locator('link[rel=alternate]')).toHaveAttribute('href', href);
      const response = await page.request.get(href);
      expect(response.ok()).toBeTruthy();
      expect(await response.text()).toContain('## TypeScript API');
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        name,
      ).toBeLessThanOrEqual(0);
      await page.getByRole('radio', { name: 'Example', exact: true }).click();
    }
  }
});

test('segment reset respects form owner, controlled values and preventDefault', async ({ page }) => {
  await page.goto('/checks/selection.html');
  const group = (name: string) => page.getByRole('radiogroup', { name });
  await group('Period').getByRole('radio', { name: 'Day' }).press('ArrowRight');
  await expect(group('Period').getByRole('radio', { name: 'Full month' })).toBeChecked();
  await group('Controlled').getByText('Full month').click();
  await group('External').getByText('Day').click();
  await group('Refused').getByText('Full month').click();
  const reset = (cancel: boolean) =>
    page.locator('form').evaluate((form: HTMLFormElement, cancel) => {
      if (cancel) form.addEventListener('reset', (event) => event.preventDefault(), { once: true });
      form.reset();
      return Object.fromEntries(new FormData(form));
    }, cancel);
  expect(await reset(true)).toMatchObject({
    period: 'long',
    controlled: 'long',
    linked: 'short',
    refused: 'short',
  });
  expect(await reset(false)).toMatchObject({
    period: 'short',
    controlled: 'long',
    linked: 'long',
    refused: 'short',
  });
  await expect(group('Period').getByRole('radio', { name: 'Day' })).toBeChecked();
  await expect(group('External').getByRole('radio', { name: 'Full month' })).toBeChecked();
});

test('disabled tabs accept focus without activation and switching keeps a draft', async ({ page }) => {
  await page.goto('/checks/selection.html');
  await page.getByRole('textbox').fill('A draft');
  const edit = page.getByRole('tab', { name: 'Edit', exact: true });
  const preview = page.getByRole('tab', { name: 'Preview' });
  const disabled = page.getByRole('tab', { name: 'Unavailable' });
  await edit.press('ArrowRight');
  await expect(disabled).toBeFocused();
  await disabled.press('Enter');
  await expect(edit).toHaveAttribute('aria-selected', 'true');
  await disabled.press('ArrowRight');
  await expect(preview).toBeFocused();
  await expect(edit).toHaveAttribute('aria-selected', 'true');
  await preview.press('Enter');
  await expect(page.getByRole('tabpanel')).toHaveText('Preview panel');
  await edit.click();
  await expect(page.getByRole('textbox')).toHaveValue('A draft');
});

test('cover, digits and stagger move together and still match the last choice after rapid changes', async ({
  page,
}) => {
  await page.goto('/#/showcase');
  const sun = page.getByRole('button', { name: /Solar Radio/ });
  await expect(sun).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const frames = await sun.evaluate(async (button) => {
    const read = () => {
      const cover = document.querySelector<HTMLElement>('.mix-header .mix-cover')!;
      const items = Array.from(document.querySelectorAll<HTMLElement>('.mix-track')).map((item) =>
        Number(item.parentElement!.style.opacity),
      );
      const wheels = Array.from(document.querySelectorAll<HTMLElement>('.mp-rolling-track'));
      return {
        width: cover.getBoundingClientRect().width,
        opacity: items,
        moving: wheels.some((el) => el.style.transform !== 'translateY(-1em)'),
        count: document.querySelector('.mix-count .mp-rolling-sr')!.textContent,
        flipping: Boolean(cover.style.getPropertyValue('--mp-flip')),
      };
    };
    const before = read();
    button.click();
    const frames = [];
    for (let i = 0; i < 45; i++) {
      await new Promise(requestAnimationFrame);
      frames.push(read());
      if (i > 12 && !frames.at(-1)!.flipping && !frames.at(-1)!.moving) break;
    }
    return { before, frames };
  });
  expect(frames.frames.some((f) => f.flipping && f.width < frames.before.width - 5)).toBe(true);
  expect(frames.frames.some((f) => f.moving && f.count === '183,604')).toBe(true);
  expect(frames.frames.some((f) => f.opacity[0] > f.opacity.at(-1)!)).toBe(true);
  await page.getByRole('button', { name: /Spring Tide/ }).click();
  await page.getByRole('button', { name: /Echo Park/ }).click();
  await expect(page.locator('.mix-header h2')).toHaveText('Echo Park');
  await expect(page.locator('.mix-count .mp-rolling-sr')).toHaveText('90,732');
  await expect(page.locator('.mix-cover[style*="--mp-flip"]')).toHaveCount(0);
  await expect(page.locator('.mix-track')).toHaveCount(4);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await sun.press('Enter');
  await expect(page.locator('.mix-header h2')).toHaveText('Solar Radio');
  await expect(page.locator('.mix-track')).toHaveCount(5);
  await expect(page.locator('.mix-detail .mp-stagger-item').last()).toHaveCSS('opacity', '1');
  await expect(page.locator('.mix-cover[style*="--mp-flip"]')).toHaveCount(0);
  await expect(sun).toBeFocused();
});

test('one tab surface travels and rolling digits match the final target on reversal', async ({ page }) => {
  await page.goto('/');
  const tabs = page.getByRole('tablist', { name: 'Library' });
  await tabs.scrollIntoViewIfNeeded();
  await expect(tabs.locator('svg')).toHaveCount(1);
  const moving = await tabs.getByRole('tab', { name: 'Recent' }).evaluate(async (el) => {
    el.click();
    for (let i = 0; i < 24; i++) {
      await new Promise(requestAnimationFrame);
      if (el.closest('[role="tablist"]')?.querySelector('.mp-selection-surface[data-moving="true"]'))
        return true;
    }
    return false;
  });
  expect(moving).toBe(true);
  await expect(page.getByRole('tabpanel')).toHaveText('5 recently played');
  await expect(tabs.locator('.mp-selection-surface')).toHaveAttribute('data-moving', 'false');
  const digits = page.locator('[data-example="RollingNumber"]');
  await digits.getByRole('button', { name: 'Subtract 125' }).click();
  await digits.getByRole('button', { name: 'Subtract 125' }).click();
  await expect(digits.locator('.mp-rolling-sr')).toHaveText('9,990');
  await digits.getByRole('button', { name: 'Add 125' }).click();
  await expect(digits.locator('.mp-rolling-sr')).toHaveText('10,115');
  await expect(digits.locator('.mp-rolling-selectable')).toHaveText('10,115');
  await expectSettledDigits(digits, [10_115]);
});

test('wide fallback fonts keep the primary navigation together across header breakpoints', async ({
  page,
}) => {
  await page.goto('/#/docs');
  const nav = page.getByRole('navigation', { name: 'Main', exact: true });
  await expect(nav.getByRole('link')).toHaveCount(4);
  await page.addStyleTag({ content: '.mast { --mp-font: Verdana, system-ui, sans-serif; }' });
  for (const width of [320, 386, 441, 781, 792, 880, 881, 941, 1081]) {
    await page.setViewportSize({ width, height: 850 });
    const { header, brand, tools, links } = await nav.evaluate((node) => {
      const box = (element: Element) => element.getBoundingClientRect().toJSON();
      return {
        header: box(node.closest('.mast-inner')!),
        brand: box(document.querySelector('.mast .wordmark')!),
        tools: box(document.querySelector('.mast .tools')!),
        links: Array.from(node.querySelectorAll('a'), box),
      };
    });
    const context = `header at ${width}px`;
    expect(brand.right, context).toBeLessThanOrEqual(tools.left + 0.5);
    expect(tools.right, context).toBeLessThanOrEqual(header.right + 0.5);
    for (const [index, link] of links.entries()) {
      expect(link.top, context).toBeCloseTo(links[0].top, 0);
      expect(link.bottom, context).toBeLessThanOrEqual(header.bottom + 0.5);
      expect(link.left, context).toBeGreaterThanOrEqual((links[index - 1]?.right ?? header.left) - 0.5);
      expect(link.right, context).toBeLessThanOrEqual(header.right + 0.5);
      if (link.top < tools.bottom) {
        expect(link.left, context).toBeGreaterThanOrEqual(brand.right - 0.5);
        expect(link.right, context).toBeLessThanOrEqual(tools.left + 0.5);
      }
    }
    await checkLayout(page);
  }
});

async function checkLayout(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const excess = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(excess).toBeLessThanOrEqual(0);
}

test('the jsDelivr guide offers the same HTML for copying and downloading at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('/#/docs');
  const npm = page.getByRole('radio', { name: 'npm' });
  const git = page.getByRole('radio', { name: 'GitHub' });
  const cdn = page.getByRole('radio', { name: 'jsDelivr' });
  await expect(npm).toBeChecked();
  await expect(page.getByLabel('Terminal code')).toContainText('npm install @fantasy194/morphic@');
  await expect(page.getByLabel('main.tsx code')).toContainText('@fantasy194/morphic/styles.css');
  await checkLayout(page);
  await npm.press('ArrowRight');
  await expect(git).toBeChecked();
  await git.press('ArrowRight');
  await expect(cdn).toBeFocused();
  await expect(cdn).toBeChecked();
  await expect(page).toHaveURL(/#\/docs\/cdn$/);
  await page.reload();
  await cdn.waitFor();
  await expect(cdn).toBeChecked();
  await checkLayout(page);
  await expect(page.getByRole('link', { name: 'Open example' })).toHaveAttribute('href', './cdn.html');
  const download = page.getByRole('link', { name: 'Download HTML' });
  await expect(download).toHaveAttribute('download', 'morphic.html');
  const file = await page.request.get(await download.evaluate((link: HTMLAnchorElement) => link.href));
  expect(file.ok()).toBe(true);
  expect(await page.getByLabel('cdn.html code').textContent()).toBe((await file.text()).trimEnd());
  await git.click();
  await expect(page).toHaveURL(/#\/docs\/git$/);
  await expect(page.getByLabel('Terminal code')).toContainText('npm install git+');
  await npm.click();
  await expect(page).toHaveURL(/#\/docs$/);
  await expect(page.getByLabel('Terminal code')).toContainText('npm install @fantasy194/morphic@');
});

test('navigation stays usable at 320px and intermediate widths, with no axe violations in both themes', async ({
  page,
}) => {
  test.setTimeout(60_000);
  for (const [width, path, heading] of [
    [320, '/', 'Liquid Motion'],
    [390, '/#/showcase', 'Playlist explorer'],
    [792, '/#/docs', 'Get started'],
    [1280, '/', 'Liquid Motion'],
  ] as const) {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: width < 700 ? 'dark' : 'light' });
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-mp-theme', width < 700 ? 'dark' : 'light');
    const links = page.getByRole('navigation').getByRole('link');
    await expect(links).toHaveCount(4);
    const boxes = await links.evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().toJSON()),
    );
    for (const [i, box] of boxes.entries()) {
      expect(box.top).toBeCloseTo(boxes[0].top, 0);
      expect(box.right).toBeLessThanOrEqual(width);
      if (i) expect(box.left).toBeGreaterThanOrEqual(boxes[i - 1].right);
    }
    await checkLayout(page);
    const report = await new AxeBuilder({ page }).analyze();
    expect(report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  }
});

test('the component directory owns the family links, search and active component', async ({ page }) => {
  const main = page.getByRole('navigation', { name: 'Main', exact: true });
  await page.goto('/#/components');
  await expect(main.getByRole('link')).toHaveText(['Playground', 'Components', 'Showcase', 'Docs']);
  await expect(page.locator('.directory-index a')).toHaveCount(catalog.filter((item) => !item.family).length);
  const search = page.getByRole('searchbox', { name: 'Search components' });
  await search.fill('stepper');
  await expect(page.locator('.directory-index a')).toHaveText(['Magnetic Stepper']);
  await search.press('Enter');
  await expect(page).toHaveURL(/components\/MagneticStepper$/);
  await expect(page.locator('.sidebar [aria-current]')).toBeInViewport();
  await page.locator('.sidebar').getByRole('link', { name: 'Morphic Data', exact: true }).click();
  await expect(main.locator('[aria-current]')).toHaveText('Components');
  await expect(page.getByRole('table', { name: 'Project tasks' })).toBeVisible();
  await page.locator('.collection-back').click();
  await page.getByRole('link', { name: /^Morphic Input/ }).click();
  await expect(main.locator('[aria-current]')).toHaveText('Components');
  await expect(page.locator('.inputs-grid .demo')).toHaveCount(6);
  for (const path of ['inputs', 'data']) {
    await page.goto('/#/' + path);
    await expect(page.locator('.family-heading')).toBeVisible();
    await expect(main.locator('[aria-current]')).toHaveText('Components');
    await expect(page.locator('link[rel=alternate]')).toHaveAttribute('href', './docs/' + path + '.md');
  }
});
