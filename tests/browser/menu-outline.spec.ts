import { expect, test, type Page } from '@playwright/test';

test.setTimeout(60_000);

async function openEdgeMenu(
  page: Page,
  side: 'top' | 'bottom',
  edge: 'left' | 'right',
  theme: 'light' | 'dark',
) {
  await page.setViewportSize({ width: 375, height: 600 });
  await page.goto('/checks/parts05.html');
  await page.evaluate(
    async ({ side, edge, theme }) => {
      const resources = performance.getEntriesByType('resource').map((entry) => entry.name);
      const pick = (pattern: RegExp) => {
        const name = resources.find((resource) => pattern.test(resource));
        if (!name) throw new Error(`Missing module ${pattern}`);
        return name;
      };
      const React = (await import(/* @vite-ignore */ pick(/\/react\.js\?/))).default;
      const ReactDOM = (await import(/* @vite-ignore */ pick(/\/react-dom_client\.js\?/))).default;
      const parts = await import(/* @vite-ignore */ pick(/\/src\/table-parts\.tsx/));
      const motion = await import(/* @vite-ignore */ pick(/\/src\/motion\.tsx/));
      document.getElementById('root')!.style.display = 'none';
      document.documentElement.dataset.mpTheme = theme;
      document.body.style.background = 'rgb(60, 60, 60)';
      const target = document.createElement('div');
      Object.assign(target.style, {
        position: 'fixed',
        left: `${edge === 'left' ? 8 : innerWidth - 40}px`,
        top: `${side === 'bottom' ? 8 : innerHeight - 40}px`,
        zIndex: '20',
      });
      // A local theme override makes a missing portal token or interior line obvious.
      target.style.setProperty('--mp-floating-border', 'rgb(0, 255, 0)');
      document.body.append(target);
      const h = React.createElement;
      ReactDOM.createRoot(target).render(
        h(
          motion.MotionProvider,
          { fusionBlur: 0, reducedMotion: true },
          h(
            'table',
            null,
            h(
              'tbody',
              null,
              h(
                'tr',
                null,
                h(
                  'td',
                  { style: { padding: 0 } },
                  h(parts.MorphicContextMenu, {
                    label: 'Outline probe',
                    actions: [
                      { id: 'open', label: 'Open' },
                      { id: 'copy', label: 'Copy' },
                    ],
                    onAction: () => {},
                  }),
                ),
              ),
            ),
          ),
        ),
      );
    },
    { side, edge, theme },
  );
  await page.getByRole('button', { name: 'Outline probe' }).click();
  const menu = page.getByRole('menu', { name: 'Outline probe' });
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute('data-side', side);
  await expect(menu.locator('.mp-data-menu-contour ellipse')).toHaveCount(1);
  await expect(menu.locator('.mp-data-menu-contour')).toHaveCSS('stroke', 'rgb(0, 255, 0)');
  await page.mouse.move(190, 300);
  await page.waitForTimeout(250);
  return menu;
}

test('connected menu paints only its outer edge for both sides, collisions and themes', async ({
  page,
}, info) => {
  for (const side of ['top', 'bottom'] as const) {
    for (const edge of ['left', 'right'] as const) {
      for (const theme of ['light', 'dark'] as const) {
        const menu = await openEdgeMenu(page, side, edge, theme);
        const geometry = await menu.evaluate((popup) => {
          const panel = popup.querySelector<SVGSVGElement>('.mp-data-menu-surface')!.getBoundingClientRect();
          const source = popup
            .querySelector<SVGEllipseElement>('.mp-data-menu-contour ellipse')!
            .getBoundingClientRect();
          return { panel: panel.toJSON(), source: source.toJSON() };
        });
        const image = await page.screenshot({
          scale: 'css',
          path: info.outputPath(`${side}-${edge}-${theme}.png`),
        });
        const result = await page.evaluate(
          async ({ png, geometry, side }) => {
            const image = new Image();
            image.src = `data:image/png;base64,${png}`;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.width;
            canvas.height = image.height;
            const context = canvas.getContext('2d')!;
            context.drawImage(image, 0, 0);
            const isGreen = (x: number, y: number) => {
              const [r, g, b] = context.getImageData(Math.round(x), Math.round(y), 1, 1).data;
              return g > 100 && g > r + 45 && g > b + 45;
            };
            const near = (x: number, y: number) => {
              for (let dx = -2; dx <= 2; dx++)
                for (let dy = -2; dy <= 2; dy++) if (isGreen(x + dx, y + dy)) return true;
              return false;
            };
            const { panel, source } = geometry;
            const sourceCenter = source.x + source.width / 2;
            const sourceOuter = side === 'bottom' ? source.top : source.bottom;
            const sourceInner = side === 'bottom' ? source.bottom : source.top;
            const panelInner = side === 'bottom' ? panel.top : panel.bottom;
            const panelOuter = side === 'bottom' ? panel.bottom : panel.top;
            const seamSamples = [];
            for (
              let y = Math.ceil(Math.min(sourceInner, panelInner));
              y <= Math.floor(Math.max(sourceInner, panelInner));
              y++
            )
              seamSamples.push(isGreen(sourceCenter, y));
            return {
              source: near(sourceCenter, sourceOuter),
              left: near(panel.left, panel.top + panel.height / 2),
              right: near(panel.right, panel.top + panel.height / 2),
              panel: near(panel.left + panel.width * 0.25, panelOuter),
              seamSamples,
            };
          },
          { png: image.toString('base64'), geometry, side },
        );
        expect(result, `${side} ${edge} ${theme}`).toEqual({
          source: true,
          left: true,
          right: true,
          panel: true,
          seamSamples: result.seamSamples.map(() => false),
        });
      }
    }
  }
});

test('row context menus remain detached for pointer and keyboard invocation', async ({ page }, info) => {
  await page.goto('/checks/menu-unified.html');
  const row = page.getByTestId('row');
  const menu = page.getByRole('menu', { name: 'Row actions' });
  for (const method of ['keyboard', 'pointer'] as const) {
    if (method === 'keyboard') {
      await row.focus();
      await row.press('Shift+F10');
    } else await row.click({ button: 'right' });
    await expect(menu).toBeVisible();
    await expect(menu.locator('.mp-data-menu-contour path')).toHaveCount(1);
    await expect(menu.locator('.mp-data-menu-contour ellipse')).toHaveCount(0);
    await expect(menu.locator('.mp-data-menu-seam')).toHaveCount(0);
    await page.screenshot({ path: info.outputPath(`detached-${method}.png`) });
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    if (method === 'keyboard') await expect(row).toBeFocused();
  }
});

test('radial menu uses an exterior contour and keeps keyboard activation', async ({ page }, info) => {
  await page.goto('/checks/menu-unified.html');
  await page
    .locator('html')
    .evaluate((root) => root.style.setProperty('--mp-floating-border', 'rgb(0, 255, 0)'));
  const trigger = page.getByRole('button', { name: 'Quick actions' });
  await trigger.focus();
  await trigger.press('Enter');
  const menu = page.getByRole('menu', { name: 'Quick actions' });
  await expect(menu).toBeVisible();
  const outline = menu.locator('.mp-radial-outline');
  await expect(outline).toHaveCount(1);
  await expect(outline.locator('circle')).toHaveCount(4);
  await expect(outline).toHaveAttribute('mask', /url\(#mp-radial-outline-/);
  await expect(outline).toHaveCSS('stroke', 'rgb(0, 255, 0)');
  await page.waitForTimeout(700);
  await page.screenshot({ path: info.outputPath('radial.png') });
  await menu.getByRole('menuitem', { name: 'Note' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('events')).toHaveText('note');
  await expect(menu).toBeHidden();
});

test('radial branches have no interior stroke while they merge', async ({ page }, info) => {
  await page.setViewportSize({ width: 600, height: 600 });
  await page.goto('/checks/menu-unified.html');
  await page.evaluate(async () => {
    const resources = performance.getEntriesByType('resource').map((entry) => entry.name);
    const pick = (pattern: RegExp) => {
      const name = resources.find((resource) => pattern.test(resource));
      if (!name) throw new Error(`Missing module ${pattern}`);
      return name;
    };
    const React = (await import(/* @vite-ignore */ pick(/\/react\.js\?/))).default;
    const ReactDOM = (await import(/* @vite-ignore */ pick(/\/react-dom_client\.js\?/))).default;
    const { Menu } = await import(/* @vite-ignore */ pick(/\/src\/menu\.tsx/));
    const { MotionProvider } = await import(/* @vite-ignore */ pick(/\/src\/motion\.tsx/));
    document.getElementById('root')!.style.display = 'none';
    document.body.style.background = 'rgb(48, 48, 48)';
    document.documentElement.style.setProperty('--mp-floating-border', 'rgb(0, 255, 0)');
    const target = document.createElement('div');
    Object.assign(target.style, { position: 'fixed', left: '200px', top: '200px' });
    document.body.append(target);
    const h = React.createElement;
    ReactDOM.createRoot(target).render(
      h(
        MotionProvider,
        { stiffness: 35, fusionBlur: 0 },
        h(Menu, {
          label: 'Animated probe',
          items: [
            { value: 'a', label: 'Alpha' },
            { value: 'b', label: 'Beta' },
            { value: 'c', label: 'Gamma' },
          ],
          onSelect: () => {},
        }),
      ),
    );
  });
  await page.getByRole('button', { name: 'Animated probe' }).click();
  await page.waitForTimeout(220);
  // Freeze the shared frame loop so the screenshot and measured paths refer to the same frame.
  await page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
  });
  await page.waitForTimeout(100);
  const solid = page.locator('.mp-radial-solid');
  await expect(solid.locator('path[data-mp-bridge]')).not.toHaveCount(0);
  const image = await page.screenshot({ scale: 'css', path: info.outputPath('radial-merging.png') });
  const result = await page.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const solid = document.querySelector<SVGGElement>('.mp-radial-solid')!;
    const matrix = solid.getScreenCTM()!.inverse();
    const shapes = Array.from(solid.querySelectorAll<SVGGeometryElement>('path, circle'));
    const inside = (x: number, y: number) => {
      const point = new DOMPoint(x, y).matrixTransform(matrix);
      return shapes.some((shape) => shape.isPointInFill(point));
    };
    let edgePixels = 0;
    let interiorPixels = 0;
    for (let y = 50; y < 300; y++)
      for (let x = 150; x < 400; x++) {
        const index = (y * canvas.width + x) * 4;
        const [r, g, b] = pixels.slice(index, index + 3);
        if (!(g > 100 && g > r + 45 && g > b + 45)) continue;
        edgePixels++;
        if ([-1.5, 0, 1.5].every((dx) => [-1.5, 0, 1.5].every((dy) => inside(x + 0.5 + dx, y + 0.5 + dy))))
          interiorPixels++;
      }
    return { edgePixels, interiorPixels };
  }, image.toString('base64'));
  expect(result.edgePixels).toBeGreaterThan(25);
  expect(result.interiorPixels).toBe(0);
});
