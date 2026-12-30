import { fileURLToPath } from 'node:url';
import { expect, test, type Locator, type Page } from '@playwright/test';

test.use({ deviceScaleFactor: 1.75, reducedMotion: 'reduce', viewport: { width: 1200, height: 900 } });

async function prepareColors(page: Page) {
  await page.locator('html').evaluate((node: HTMLElement) => {
    node.style.setProperty('--mp-line', 'rgb(0, 0, 0)');
    node.style.setProperty('--mp-surface', 'rgb(255, 255, 255)');
    node.style.setProperty('--mp-panel', 'rgb(255, 255, 255)');
    node.style.setProperty('--mp-bg', 'rgb(255, 255, 255)');
  });
  await page.mouse.move(0, 0);
}

// Compare the same rendered surface with only its line color changed. The sum
// is the antialiased line coverage in physical pixels, not a CSS border value.
async function edgeCoverage(page: Page, surface: Locator, color = 'rgb(0, 0, 0)', property = '--mp-line') {
  await surface.scrollIntoViewIfNeeded();
  return (await edgeProfiles(page, [surface], color, property))[0].coverage;
}

async function edgeProfiles(page: Page, faces: Locator[], color: string, property = '--mp-line') {
  await page.mouse.move(0, 0);
  const boxes = await Promise.all(faces.map(async (face) => (await face.boundingBox())!));
  const root = page.locator('html');
  await root.evaluate((node: HTMLElement, { property, color }) => node.style.setProperty(property, color), {
    property,
    color,
  });
  const withLine = await page.screenshot();
  await root.evaluate(
    (node: HTMLElement, property) => node.style.setProperty(property, 'transparent'),
    property,
  );
  const withoutLine = await page.screenshot();
  return page.evaluate(
    async ({ a, b, boxes }) => {
      const decode = async (encoded: string) => {
        const image = new Image();
        image.src = `data:image/png;base64,${encoded}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d')!;
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, image.width, image.height);
      };
      const [on, off] = await Promise.all([decode(a), decode(b)]);
      const ratio = window.devicePixelRatio;
      return boxes.map((box) => {
        const x0 = Math.round((box.x + box.width / 2 - 8) * ratio);
        const x1 = Math.round((box.x + box.width / 2 + 8) * ratio);
        const top = Math.round(box.y * ratio);
        let coverage = 0;
        let peak = 0;
        for (let y = top - 6; y < top + 9; y++) {
          let row = 0;
          for (let x = x0; x < x1; x++) {
            const index = (y * on.width + x) * 4;
            row +=
              Math.max(
                ...[0, 1, 2].map((channel) => Math.abs(on.data[index + channel] - off.data[index + channel])),
              ) /
              255 /
              (x1 - x0);
          }
          coverage += row;
          peak = Math.max(peak, row);
        }
        return { coverage, peak };
      });
    },
    { a: withLine.toString('base64'), b: withoutLine.toString('base64'), boxes },
  );
}

test.describe('whole-pixel outlines', () => {
  test.use({ deviceScaleFactor: 1 });
  test('a one-pixel panel edge remains sharp instead of splitting across two rows', async ({ page }) => {
    const fixture = fileURLToPath(new URL('./workspace-fixture.html', import.meta.url)).replaceAll('\\', '/');
    await page.goto('/@fs/' + fixture + '?examples=contours');
    await prepareColors(page);
    const panel = page.getByText('Panel', { exact: true });
    await panel.evaluate((node) => {
      node.dir = 'rtl';
      Object.assign(node.style, { position: 'absolute', top: '720px', left: '100px', width: '240px' });
    });
    await expect(panel.locator('.mp-control-outline')).toBeVisible();
    const [edge] = await edgeProfiles(page, [panel], 'black');
    expect(edge.coverage).toBeCloseTo(1, 1);
    expect(edge.peak).toBeGreaterThan(0.95);
  });
});

test('buttons, chips and panels share the field contour without double painting or overriding the host', async ({
  page,
}) => {
  const fixture = fileURLToPath(new URL('./workspace-fixture.html', import.meta.url)).replaceAll('\\', '/');
  await page.goto('/@fs/' + fixture + '?examples=contours');
  await prepareColors(page);
  await page.locator('html').evaluate((root) => root.style.setProperty('--mp-stroke-width', '1.5px'));
  const input = page.getByRole('textbox', { name: 'Reference' });
  const chip = page.getByRole('button', { name: 'Design' });
  const candidates = [
    ...['Replay', 'Choose', 'Add'].map((name) =>
      page.getByRole('button', { name }).locator('.mp-button__surface'),
    ),
    chip,
    page.getByText('Panel', { exact: true }),
    page.locator('.mp-accordion'),
  ];
  const color = 'rgba(0,0,0,0.55)';
  await expect(input).toBeVisible();
  for (const face of candidates) {
    const contour = face.locator(':scope > .mp-control-outline');
    await expect(contour).toBeVisible();
    await expect(contour).toHaveCSS('pointer-events', 'none');
    await expect(contour.locator('path,rect')).toHaveCSS('stroke-width', '1.5px');
  }
  const profiles = await edgeProfiles(page, [input.locator('..'), ...candidates], color);
  const [reference, ...weights] = profiles.map(({ coverage }) => coverage);
  expect(reference).toBeGreaterThan(1.15);
  for (const [index, weight] of weights.entries()) {
    expect(Math.abs(weight - reference), candidates[index].toString()).toBeLessThan(0.33);
  }
  for (const label of ['Plain', 'Removed', 'Custom']) {
    const panel = page.getByText(label, { exact: true });
    await expect(panel.locator('.mp-control-outline')).not.toBeVisible();
    await expect(panel).toHaveCSS('border-image-source', 'none');
    if (label === 'Custom') await expect(panel).toHaveCSS('border-top-style', 'dashed');
    else await expect(panel).toHaveCSS('border-top-width', '0px');
  }
  const square = page.getByRole('button', { name: 'Square' }).locator('.mp-button__surface');
  await expect(square).toHaveCSS('border-radius', '0px');
  await expect(square).toHaveCSS('border-image-source', 'none');
  await expect(square.locator('.mp-control-outline')).toHaveCount(0);
  await chip.focus();
  await page.keyboard.press('Space');
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect(chip.locator('.mp-control-outline')).toHaveCount(0);
  await expect(chip).toBeFocused();
  await page.emulateMedia({ forcedColors: 'active' });
  if (await page.evaluate(() => matchMedia('(forced-colors: active)').matches)) {
    await expect(candidates[0].locator('.mp-control-outline')).toBeHidden();
    await expect(candidates[0]).toHaveCSS('border-image-source', 'none');
    await expect(candidates[0]).toHaveCSS('border-top-style', 'solid');
  }
});

test('Input, token field, Composer and suggestions paint comparable 1px edges at 175% scaling', async ({
  page,
}) => {
  await page.goto('/checks/unified-input.html');
  await prepareColors(page);
  const input = page.getByRole('textbox', { name: 'Plain', exact: true });
  const reference = await edgeCoverage(page, input.locator('..'));

  await page.goto('/checks/tokens05.html');
  await prepareColors(page);
  await expect(page.locator('.mp-liquid-tokens__outline[data-mp-outline-ready]').first()).toBeAttached();
  const tokens = await edgeCoverage(page, page.locator('.mp-liquid-tokens__field').first());

  await page.goto('/checks/composer-unified.html');
  await prepareColors(page);
  await page.getByRole('button', { name: 'Toggle suggestions' }).click();
  await expect(
    page.locator('.mp-ai-composer__suggestion-outline[data-mp-outline-ready]').first(),
  ).toBeAttached();
  const suggestion = await edgeCoverage(page, page.locator('.mp-ai-composer__suggestion').first());
  const composer = await edgeCoverage(page, page.locator('.mp-composer__control').first());

  expect(reference).toBeGreaterThan(1.45);
  expect(reference).toBeLessThan(2.05);
  for (const candidate of [tokens, suggestion, composer])
    expect(Math.abs(candidate - reference)).toBeLessThan(0.3);
});

test('translucent lines are painted once on fields, suggestions and token options', async ({ page }) => {
  const color = 'rgba(0, 0, 0, 0.35)';
  await page.goto('/checks/unified-input.html');
  await prepareColors(page);
  const input = page.getByRole('textbox', { name: 'Plain', exact: true });
  const reference = await edgeCoverage(page, input.locator('..'), color);
  await page.goto('/checks/tokens05.html');
  await prepareColors(page);
  await expect(page.locator('.mp-liquid-tokens__outline[data-mp-outline-ready]').first()).toBeAttached();
  const tokens = await edgeCoverage(page, page.locator('.mp-liquid-tokens__field').first(), color);
  await page.getByRole('combobox', { name: 'Task labels' }).focus();
  await expect(page.locator('.mp-liquid-tokens__options-outline[data-mp-outline-ready]')).toBeAttached();
  const options = await edgeCoverage(
    page,
    page.locator('.mp-liquid-tokens__options-frame'),
    color,
    '--mp-floating-border',
  );
  await page.goto('/checks/composer-unified.html');
  await prepareColors(page);
  await page.getByRole('button', { name: 'Toggle suggestions' }).click();
  await expect(
    page.locator('.mp-ai-composer__suggestion-outline[data-mp-outline-ready]').first(),
  ).toBeAttached();
  const suggestion = page.locator('.mp-ai-composer__suggestion').first();
  const suggestionCoverage = await edgeCoverage(page, suggestion, color);
  expect(reference).toBeGreaterThan(0.5);
  expect(reference).toBeLessThan(0.75);
  for (const candidate of [tokens, options, suggestionCoverage])
    expect(Math.abs(candidate - reference)).toBeLessThan(0.12);
  await page
    .locator('html')
    .evaluate((node: HTMLElement, value) => node.style.setProperty('--mp-line', value), color);
  const sourceColor = await suggestion.evaluate((node) => getComputedStyle(node, '::before').borderTopColor);
  expect(sourceColor).toBe('rgba(0, 0, 0, 0.35)');
});

test('focus, invalid state, and forced colors keep the field and suggestion visible', async ({ page }) => {
  await page.goto('/checks/tokens05.html');
  const input = page.getByRole('combobox', { name: 'Task labels' });
  const field = page.locator('.mp-liquid-tokens__field').first();
  const fieldOutline = field.locator('.mp-liquid-tokens__outline');
  await field.evaluate((node: HTMLElement) => node.style.setProperty('--mp-danger', 'rgb(199, 0, 30)'));
  await input.evaluate((node) => node.setAttribute('aria-invalid', 'true'));
  await expect(field).toHaveCSS('border-top-color', 'rgb(199, 0, 30)');
  await expect(fieldOutline).toHaveAttribute('data-mp-outline-ready', '');
  await expect(fieldOutline.locator('path')).toHaveCSS('stroke', 'rgb(199, 0, 30)');
  await input.focus();
  const popup = page.getByRole('listbox', { name: 'Suggestions' });
  await expect(popup).toBeVisible();
  const frame = page.locator('.mp-liquid-tokens__options-frame');
  const optionsOutline = frame.locator('.mp-liquid-tokens__options-outline');
  await expect(optionsOutline).toHaveCSS('pointer-events', 'none');
  await field.evaluate((node: HTMLElement) =>
    node.style.setProperty('--mp-floating-border', 'rgb(150, 75, 20)'),
  );
  await expect(popup).toHaveCSS('border-top-color', 'rgb(150, 75, 20)');
  await expect(optionsOutline.locator('path')).toHaveCSS('stroke', 'rgb(150, 75, 20)');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(input).toBeFocused();
  await page.emulateMedia({ forcedColors: 'active' });
  if (await page.evaluate(() => matchMedia('(forced-colors: active)').matches)) {
    await expect(fieldOutline).toBeHidden();
    await expect(field).toHaveCSS('border-top-style', 'solid');
    await expect(field).toHaveCSS('border-image-source', 'none');
    await expect(input).toBeFocused();
  }
  await page.emulateMedia({ forcedColors: 'none' });

  await page.goto('/checks/composer-unified.html');
  await page
    .locator('main')
    .evaluate((node: HTMLElement) => node.style.setProperty('--mp-danger', 'rgb(199, 0, 30)'));
  const draft = page.getByRole('textbox', { name: 'Draft', exact: true });
  await draft.evaluate((node) => node.setAttribute('aria-invalid', 'true'));
  const outline = page.locator('[data-testid="uncontrolled"] .mp-composer__shape').first();
  await expect(outline).toHaveCSS('stroke', 'rgb(199, 0, 30)');
  await page.getByRole('button', { name: 'Toggle suggestions' }).click();
  const suggestion = page.getByRole('button', { name: 'Insert idea' }).first();
  await suggestion.click();
  await expect(draft).toHaveValue(/new idea/);
  await draft.evaluate((node) => node.setAttribute('aria-invalid', 'true'));

  await page.emulateMedia({ forcedColors: 'active' });
  if (await page.evaluate(() => matchMedia('(forced-colors: active)').matches)) {
    await expect(suggestion.locator('..').locator('.mp-ai-composer__suggestion-outline')).toBeHidden();
    const before = await suggestion.evaluate((node) => ({
      border: getComputedStyle(node, '::before').borderTopStyle,
      image: getComputedStyle(node, '::before').borderImageSource,
    }));
    expect(before).toEqual({ border: 'solid', image: 'none' });
    await expect(outline).not.toHaveCSS('stroke', 'rgb(199, 0, 30)');
    await draft.focus();
    await expect(page.locator('[data-testid="uncontrolled"] .mp-focus-contour__ring').first()).toBeVisible();
  }
});

test('light and dark themes paint each token field edge with its own line color', async ({ page }) => {
  await page.goto('/checks/tokens05.html');
  const field = page.locator('.mp-liquid-tokens__field').first();
  await expect(field.locator('.mp-liquid-tokens__outline path')).toHaveCount(1);
  const colors: string[] = [];
  for (const theme of ['light', 'dark']) {
    await page.locator('html').evaluate((node: HTMLElement, value) => {
      node.dataset.mpTheme = value;
    }, theme);
    const paint = await field.evaluate((node) => ({
      background: getComputedStyle(node).backgroundColor,
      border: getComputedStyle(node).borderTopColor,
      stroke: getComputedStyle(node.querySelector('.mp-liquid-tokens__outline path')!).stroke,
    }));
    colors.push(paint.background);
    expect(paint.stroke).toBe(paint.border);
    await expect(field).toHaveCSS('border-top-style', 'solid');
  }
  expect(colors[0]).not.toBe(colors[1]);
  const contour = field.locator('.mp-liquid-tokens__outline path');
  const firstPath = await contour.getAttribute('d');
  await page.getByRole('slider', { name: 'Corner exponent' }).fill('5');
  await expect(contour).not.toHaveAttribute('d', firstPath!);
});

test('the token outline follows wrapping while the editor remains focused', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/checks/tokens05.html');
  const input = page.getByRole('combobox', { name: 'Task labels' });
  const field = page.locator('.mp-liquid-tokens__field').first();
  const outline = field.locator('.mp-liquid-tokens__outline');
  await expect(outline).toHaveAttribute('data-mp-outline-ready', '');
  const before = (await field.boundingBox())!.height;
  const originalPath = await outline.locator('path').getAttribute('d');
  for (const tag of ['One longer label', 'Another longer label', 'Third longer label']) {
    await input.fill(tag);
    await input.press('Enter');
  }
  await expect.poll(async () => (await field.boundingBox())!.height).toBeGreaterThan(before);
  await expect(outline.locator('path')).not.toHaveAttribute('d', originalPath!);
  await expect
    .poll(async () => Math.abs((await outline.boundingBox())!.height - (await field.boundingBox())!.height))
    .toBeLessThan(3);
  await expect(input).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('suggestion outline follows hover and press, while Select retains its connected outline', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/checks/composer-unified.html');
  await page.getByRole('button', { name: 'Toggle suggestions' }).click();
  const suggestion = page.getByRole('button', { name: 'Insert idea' }).first();
  const frame = suggestion.locator('..');
  const scale = () =>
    frame.evaluate((node) => {
      const button = node.querySelector('button')!;
      const outline = node.querySelector('.mp-ai-composer__suggestion-outline')!;
      const read = (transform: string) => (transform === 'none' ? 1 : new DOMMatrix(transform).a);
      return [
        read(getComputedStyle(button, '::before').transform),
        read(getComputedStyle(outline).transform),
      ];
    });
  await suggestion.hover();
  await expect.poll(async () => (await scale())[0]).toBeGreaterThan(1);
  await expect
    .poll(async () => {
      const [a, b] = await scale();
      return Math.abs(a - b);
    })
    .toBeLessThan(0.005);
  await page.mouse.down();
  await expect.poll(async () => (await scale())[0]).toBeLessThan(1);
  await expect
    .poll(async () => {
      const [a, b] = await scale();
      return Math.abs(a - b);
    })
    .toBeLessThan(0.005);
  await page.mouse.up();

  await page.goto('/checks/select.html');
  const trigger = page.getByRole('combobox', { name: 'Destination' });
  await trigger.click();
  const sheet = page.locator('.mp-select-sheet-outline g[stroke="white"]').first();
  await expect(sheet).toHaveCSS('stroke-width', '2px');
  const source = trigger.locator('.mp-select-source-outline');
  await expect(source).toHaveCSS('stroke-width', '2px');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});
