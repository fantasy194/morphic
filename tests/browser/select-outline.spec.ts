import { expect, test, type Locator, type Page } from '@playwright/test';

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

async function useRedEdge(page: Page) {
  await page.addStyleTag({ content: '* { --mp-floating-border: rgb(255, 0, 0) !important; }' });
}

async function edgePixels(page: Page, source: Locator, positioner: Locator, radius: number, rtl = false) {
  await expect(positioner.locator('.mp-select-sheet-outline > rect')).toHaveCSS('fill', 'rgb(255, 0, 0)');
  const sourceBox = (await source.boundingBox())!;
  const popupBox = (await positioner.boundingBox())!;
  const side = await positioner.getAttribute('data-side');
  const x = rtl ? sourceBox.x + radius : sourceBox.x + sourceBox.width - radius;
  const y = side === 'top' ? sourceBox.y : sourceBox.y + sourceBox.height;
  const screenshot = await page.screenshot();
  return page.evaluate(
    async ({ image, x, y, popupBox }) => {
      const bytes = Uint8Array.from(atob(image), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(bitmap, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const red = (left: number, top: number, width: number, height: number) => {
        let count = 0;
        for (
          let py = Math.max(0, Math.floor(top));
          py < Math.min(canvas.height, Math.ceil(top + height));
          py++
        ) {
          for (
            let px = Math.max(0, Math.floor(left));
            px < Math.min(canvas.width, Math.ceil(left + width));
            px++
          ) {
            const index = (py * canvas.width + px) * 4;
            if (pixels[index] > 220 && pixels[index + 1] < 80 && pixels[index + 2] < 80) count++;
          }
        }
        return count;
      };
      return {
        crossing: red(x - 3, y - 3, 6, 6),
        sheetEdge: red(popupBox.x - 2, popupBox.y + 32, 5, Math.max(1, popupBox.height - 64)),
      };
    },
    { image: screenshot.toString('base64'), x, y, popupBox },
  );
}

test('Select outlines the union without drawing across the attachment in both themes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const theme of ['light', 'dark']) {
    await page.goto(`/checks/select.html?theme=${theme}&blur=0`);
    await useRedEdge(page);
    const field = page.getByRole('combobox', { name: 'Audio output' });
    await field.click();
    const popup = page.locator('.mp-select-positioner:visible');
    await expect(popup.locator('.mp-select-sheet')).toHaveAttribute('data-extent', '1.000');
    await expect(popup.locator('.mp-select-sheet-body')).toHaveCSS('filter', 'none');
    const pixels = await edgePixels(page, field, popup, 24);
    expect(pixels.crossing).toBe(0);
    expect(pixels.sheetEdge).toBeGreaterThan(12);
    await page.getByRole('option', { name: 'Headphones' }).click();
    await expect(field).toHaveText('Headphones');
  }
});

test('opening and returning keep a cut through the source without filtering labels', async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.goto('/checks/select.html?spring=70&blur=4');
  await useRedEdge(page);
  const field = page.getByRole('combobox', { name: 'Audio output' });
  await field.waitFor();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000));
  await field.click();
  await page.clock.runFor(250);
  let sheet = page.locator('.mp-select-positioner:visible .mp-select-sheet');
  expect(Number(await sheet.getAttribute('data-extent'))).toBeGreaterThan(0.1);
  await expect(field.locator('[data-mp-choice-cut]')).not.toHaveAttribute('width', '0');
  await expect(
    page.locator('.mp-select-popup [filter] text, .mp-select-popup [filter] [role=option]'),
  ).toHaveCount(0);
  await page.clock.runFor(1500);
  await page.keyboard.press('Escape');
  await page.clock.runFor(96);
  sheet = page.locator('.mp-select-positioner:visible .mp-select-sheet');
  const closingExtent = Number(await sheet.getAttribute('data-extent'));
  expect(closingExtent).toBeGreaterThan(0.1);
  expect(closingExtent).toBeLessThan(0.99);
  await expect(field.locator('[data-mp-choice-cut]')).not.toHaveAttribute('width', '0');
  await page.clock.runFor(1500);
  await expect(field).toBeFocused();
  await expect(field.locator('.mp-select-source-outline')).toHaveCount(0);
});

test('a flipped sheet and the filter sheet preserve their open attachment', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 540 });
  await page.goto('/checks/select.html?theme=dark&blur=0');
  await useRedEdge(page);
  const field = page.getByRole('combobox', { name: 'Choose a color' });
  await field.evaluate((element) => element.scrollIntoView({ block: 'end' }));
  await field.click();
  const popup = page.locator('.mp-select-positioner:visible');
  await expect(popup).toHaveAttribute('data-side', 'top');
  const pixels = await edgePixels(page, field, popup, 24);
  expect(pixels.crossing).toBe(0);
  expect(pixels.sheetEdge).toBeGreaterThan(12);
  await page.keyboard.press('Escape');

  await page.goto('/checks/fields05.html');
  await useRedEdge(page);
  await page.getByRole('button', { name: 'Exponent five' }).click();
  const filter = page.getByRole('button', { name: 'Task filters, 0 active' });
  await filter.click();
  const dialog = page.locator('.mp-fluid-search__positioner:visible');
  const source = filter.locator('xpath=ancestor::div[contains(@class,"mp-liquid-field__control")]');
  await expect(dialog.locator('.mp-select-sheet')).toHaveAttribute('data-extent', '1.000');
  await expect(source.locator('[data-mp-choice-cut]')).not.toHaveAttribute('width', '0');
  const filterPixels = await edgePixels(page, source, dialog, 24);
  expect(filterPixels.crossing).toBe(0);
  expect(filterPixels.sheetEdge).toBeGreaterThan(12);
  await dialog.getByLabel('In progress').check();
  await dialog.getByRole('button', { name: 'Close filters' }).click();
  await expect(page.getByRole('button', { name: 'Task filters, 1 active' })).toBeFocused();

  const rtlFilter = page.getByRole('button', { name: 'مرشحات البحث' });
  const rtlRoot = page.locator('.mp-fluid-search').filter({ has: rtlFilter });
  const rtlLabel = rtlRoot.locator('.mp-liquid-field__label');
  await rtlFilter.evaluate((element) => element.scrollIntoView({ block: 'end' }));
  await rtlFilter.click();
  const rtlPopup = page.locator('.mp-fluid-search__positioner:visible');
  await expect(rtlPopup).toHaveAttribute('data-side', 'top');
  await expect(rtlFilter).toHaveAttribute('data-mp-sheet-side', 'top');
  await expect(rtlLabel).toHaveCSS('opacity', '0');
  const rtlSource = rtlFilter.locator('xpath=ancestor::div[contains(@class,"mp-liquid-field__control")]');
  const rtlPixels = await edgePixels(page, rtlSource, rtlPopup, 24, true);
  expect(rtlPixels.crossing).toBe(0);
  await page.keyboard.press('Escape');
  await expect(rtlLabel).toHaveCSS('opacity', '1');
});

test('compact and paged choices keep their outlines and real interactions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/columns05.html');
  await useRedEdge(page);
  const compact = page.getByRole('combobox', { name: 'Group by column' }).first();
  await compact.click();
  const smallPopup = page.locator('.mp-select-positioner:visible');
  await expect(smallPopup.locator('.mp-select-popup')).toHaveAttribute('data-mp-select-size', 'compact');
  const compactPixels = await edgePixels(page, compact, smallPopup, 18);
  expect(compactPixels.crossing).toBe(0);
  await page.keyboard.press('Escape');

  await page.goto('/checks/select-production.html');
  await useRedEdge(page);
  const remote = page.getByRole('combobox', { name: 'Remote choice' });
  await remote.click();
  await page.getByRole('button', { name: 'Load more' }).click();
  await page.getByRole('option', { name: 'Two' }).click();
  await expect(remote).toHaveText('Two');

  await page.goto('/checks/unified-input.html');
  await useRedEdge(page);
  const filter = page.getByRole('button', { name: 'Open project filters' });
  await filter.click();
  const source = filter.locator('xpath=ancestor::div[contains(@class,"mp-liquid-field__control")]');
  const filterPopup = page.locator('.mp-fluid-search__positioner:visible');
  await expect(filterPopup.locator('.mp-select-sheet')).toHaveAttribute('data-extent', '1.000');
  const combinedPixels = await edgePixels(page, source, filterPopup, 24);
  expect(combinedPixels.crossing).toBe(0);
  expect(combinedPixels.sheetEdge).toBeGreaterThan(12);
  await filterPopup.getByLabel('Open projects').check();
});

test('stacked search actions connect the panel to the actual field edge', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 540 });
  await page.goto('/checks/unified-input.html');
  await useRedEdge(page);
  const filter = page.getByRole('button', { name: 'Open project filters' });
  await filter.click();
  const root = page.locator('.mp-fluid-search').filter({ has: filter });
  const source = filter.locator('xpath=ancestor::div[contains(@class,"mp-liquid-field__control")]');
  const popup = page.locator('.mp-fluid-search__positioner:visible');
  await expect(root).toHaveAttribute('data-stacked', '');
  await expect(popup.locator('.mp-select-sheet')).toHaveAttribute('data-extent', '1.000');
  await expect(source.locator('[data-mp-choice-cut]')).not.toHaveAttribute('width', '0');
  const pixels = await edgePixels(page, source, popup, 24);
  expect(pixels.crossing).toBe(0);
  expect(pixels.sheetEdge).toBeGreaterThan(12);
  await popup.getByLabel('Open projects').check();

  await page.keyboard.press('Escape');
  await root.evaluate((element: HTMLElement) => {
    Object.assign(element.style, {
      position: 'fixed',
      top: '330px',
      left: '10px',
      width: '300px',
      zIndex: '10',
    });
  });
  await filter.click();
  await expect(popup).toHaveAttribute('data-side', 'top');
  const sourceBox = (await source.boundingBox())!;
  const popupBox = (await popup.boundingBox())!;
  expect(popupBox.y + popupBox.height).toBeLessThanOrEqual(sourceBox.y);
  await expect(page.getByRole('searchbox', { name: 'Complete search' })).toBeVisible();
  const flipped = await edgePixels(page, source, popup, 24);
  expect(flipped.crossing).toBe(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Toggle direction' }).click();
  await filter.click();
  await expect(popup).toHaveAttribute('data-side', 'top');
  const rtl = await edgePixels(page, source, popup, 24, true);
  expect(rtl.crossing).toBe(0);
});
