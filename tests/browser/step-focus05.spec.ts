import { expect, test } from '@playwright/test';

test('tag editor and remove buttons expose one matching keyboard focus at a time', async ({ page }) => {
  await page.goto('/checks/tokens05.html');
  const input = page.getByRole('combobox', { name: 'Task labels' });
  const field = page.locator('.mp-liquid-tokens__field').first();
  const idle = await field.evaluate((element) => getComputedStyle(element).backgroundColor);
  await input.focus();
  await input.press('Escape');
  await expect(input).toBeFocused();
  await expect(field).toHaveCSS('outline-style', 'none');
  await expect(field).toHaveCSS('box-shadow', 'none');
  expect(await field.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(idle);
  const fieldMark = await field.evaluate((element) => {
    const style = getComputedStyle(element, '::after');
    return {
      opacity: style.opacity,
      height: style.height,
      width: parseFloat(style.width),
      radius: style.borderRadius,
      events: style.pointerEvents,
    };
  });
  expect(fieldMark.opacity).toBe('1');
  expect(fieldMark.height).toBe('4px');
  expect(fieldMark.width).toBeGreaterThanOrEqual(18);
  expect(fieldMark.width).toBeLessThanOrEqual(44);
  expect(fieldMark.radius).toBe('99px');
  expect(fieldMark.events).toBe('none');
  await expect(input).toHaveCSS('outline-style', 'none');
  await input.press('Shift+Tab');
  const remove = page.getByRole('button', { name: 'Remove Web' });
  await expect(remove).toBeFocused();
  await expect(remove).toHaveCSS('outline-style', 'none');
  await expect(field).toHaveCSS('outline-style', 'none');
  await expect(field).toHaveCSS('box-shadow', 'none');
  expect(await field.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(idle);
  const mark = await remove.evaluate((element) => {
    const style = getComputedStyle(element, '::after');
    return {
      content: style.content,
      height: style.height,
      radius: style.borderRadius,
      position: style.position,
      events: style.pointerEvents,
    };
  });
  expect(mark.content).not.toBe('none');
  expect(mark.height).toBe('4px');
  expect(mark.radius).toBe('999px');
  expect(mark.position).toBe('absolute');
  expect(mark.events).toBe('none');
  const labelGap = await remove.evaluate((button) => {
    const label = button.previousElementSibling!.getBoundingClientRect();
    const bounds = button.getBoundingClientRect();
    return bounds.left - label.right;
  });
  expect(labelGap).toBeGreaterThanOrEqual(6);
  const space = await remove.evaluate((button) => {
    const viewport = button.closest<HTMLElement>('.mp-liquid-tokens__viewport')!;
    const tokenBox = button.getBoundingClientRect();
    const clipBox = viewport.getBoundingClientRect();
    const allowance = parseFloat(getComputedStyle(viewport).overflowClipMargin) || 0;
    const ring = 4;
    return {
      top: tokenBox.top - ring - (clipBox.top - allowance),
      bottom: clipBox.bottom + allowance - (tokenBox.bottom + ring),
      left: tokenBox.left - ring - (clipBox.left - allowance),
      right: clipBox.right + allowance - (tokenBox.right + ring),
    };
  });
  for (const available of Object.values(space)) expect(available).toBeGreaterThanOrEqual(-0.5);
});

test('stepper focus follows the changing material and marks only the focused action', async ({ page }) => {
  await page.goto('/checks/tokens05.html');
  const input = page.getByRole('spinbutton', { name: 'Estimate', exact: true });
  const control = input.locator('xpath=ancestor::div[contains(@class,"mp-magnetic-stepper__control")]');
  const paint = control.locator('.mp-magnetic-stepper__paint');
  const contour = paint.locator('.mp-focus-contour');
  await expect(contour).toHaveCSS('display', 'none');
  await input.focus();
  await expect(contour).toHaveCSS('display', 'inline');
  await expect(input).toHaveCSS('outline-style', 'none');
  await expect.poll(async () => Number(await paint.getAttribute('data-mp-progress'))).toBeGreaterThan(0.8);
  const paths = await paint.evaluate((svg) => ({
    body: svg.querySelector('[data-mp-stepper-body]')?.getAttribute('d'),
    focus: svg.querySelector('mask [data-mp-stepper-focus]')?.getAttribute('d'),
  }));
  expect(paths.body).toBeTruthy();
  expect(paths.focus).toBe(paths.body);
  await expect(contour.locator('.mp-focus-contour__wash')).toHaveCSS('display', 'inline');
  await expect(contour.locator('.mp-focus-contour__mark')).toHaveCSS('display', 'inline');
  await expect(contour.locator('.mp-focus-contour__ring')).toHaveCSS('display', 'none');
  const marker = await paint.evaluate((svg) => {
    const view = (svg as SVGSVGElement).viewBox.baseVal;
    const box = (svg.querySelector('.mp-focus-contour__mark') as SVGGraphicsElement).getBBox();
    return { x: box.x, y: box.y, width: box.width, height: box.height, center: view.width / 2 };
  });
  expect(marker.height).toBe(4);
  expect(marker.y).toBe(44);
  expect(marker.width).toBeGreaterThanOrEqual(18);
  expect(marker.width).toBeLessThanOrEqual(44);
  expect(marker.x + marker.width / 2).toBeCloseTo(marker.center, 3);
  await page.keyboard.press('Tab');
  const increase = page.getByRole('button', { name: 'Increase estimate' });
  await expect(increase).toBeFocused();
  await expect(increase).toHaveCSS('outline-style', 'none');
  const mark = await increase.evaluate((element) => {
    const style = getComputedStyle(element, '::after');
    return {
      content: style.content,
      height: style.height,
      radius: style.borderRadius,
      position: style.position,
      events: style.pointerEvents,
    };
  });
  expect(mark.content).not.toBe('none');
  expect(mark.height).toBe('4px');
  expect(mark.radius).toBe('999px');
  expect(mark.position).toBe('absolute');
  expect(mark.events).toBe('none');
  await expect(contour).toHaveCSS('display', 'none');
});

test('focus marks honor the provider reduced-motion setting and keep foreground text still', async ({
  page,
}) => {
  await page.goto('/checks/tokens05.html');
  const input = page.getByRole('combobox', { name: 'Task labels' });
  await input.focus();
  await input.press('Escape');
  await expect(input).toHaveCSS('transform', 'none');
  await page.getByRole('button', { name: 'Reduced motion off' }).click();
  await input.focus();
  await input.press('Escape');
  const field = page.locator('.mp-liquid-tokens__field').first();
  const duration = await field.evaluate((element) => getComputedStyle(element, '::after').animationDuration);
  expect(parseFloat(duration)).toBe(0);
  const stepper = page.getByRole('spinbutton', { name: 'Estimate', exact: true });
  await stepper.focus();
  await expect(stepper).toHaveCSS('transform', 'none');
  const control = stepper.locator('xpath=ancestor::div[contains(@class,"mp-magnetic-stepper__control")]');
  const mark = control.locator('.mp-focus-contour__mark');
  expect(parseFloat(await mark.evaluate((element) => getComputedStyle(element).animationDuration))).toBe(0);
});

test('tag shell follows its animated height while remaining focused', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/checks/tokens05.html');
  const input = page.getByRole('combobox', { name: 'Task labels' });
  const field = page.locator('.mp-liquid-tokens__field').first();
  const viewport = field.locator('.mp-liquid-tokens__viewport');
  const initial = await viewport.evaluate((element) => element.getBoundingClientRect().height);
  for (const value of ['Docs', 'Research', 'Mobile']) {
    await input.fill(value);
    await input.press('Enter');
    await expect(page.getByRole('button', { name: `Remove ${value}` })).toBeVisible();
  }
  await expect(input).toBeFocused();
  await expect(field).toHaveCSS('outline-style', 'none');
  expect(await field.evaluate((element) => getComputedStyle(element, '::after').opacity)).toBe('1');
  await expect
    .poll(async () => viewport.evaluate((element) => element.getBoundingClientRect().height))
    .toBeGreaterThan(initial + 24);
  const bounds = await viewport.evaluate((element) => {
    const viewportBox = element.getBoundingClientRect();
    const fieldBox = element.parentElement!.getBoundingClientRect();
    return {
      inside: viewportBox.top >= fieldBox.top && viewportBox.bottom <= fieldBox.bottom,
      height: fieldBox.height - viewportBox.height,
    };
  });
  expect(bounds.inside).toBe(true);
  expect(bounds.height).toBeGreaterThan(0);
});

for (const mode of ['normal', 'forced colors'] as const)
  test(`the focused slider changes only its thumb in ${mode}`, async ({ page }) => {
    await page.emulateMedia({
      reducedMotion: 'reduce',
      forcedColors: mode === 'forced colors' ? 'active' : 'none',
    });
    await page.goto('/checks/slider05.html');
    const stage = page.locator('section[aria-label="Interactive"]');
    const slider = page.getByRole('slider', { name: 'Attraction' });
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(0, 0);
    const before = await stage.screenshot();
    await slider.focus();
    await expect(slider).toHaveCSS('outline-style', 'none');
    const focused = await stage.screenshot();
    const diff = await page.evaluate(
      async ({ before, focused }) => {
        const load = async (bytes: string) => {
          const image = new Image();
          image.src = `data:image/png;base64,${bytes}`;
          await image.decode();
          return image;
        };
        const [a, b] = await Promise.all([load(before), load(focused)]);
        const canvas = document.createElement('canvas');
        canvas.width = a.width;
        canvas.height = a.height;
        const context = canvas.getContext('2d', { willReadFrequently: true })!;
        context.drawImage(a, 0, 0);
        const left = context.getImageData(0, 0, a.width, a.height).data;
        context.clearRect(0, 0, a.width, a.height);
        context.drawImage(b, 0, 0);
        const right = context.getImageData(0, 0, b.width, b.height).data;
        let minX = a.width,
          maxX = -1,
          minY = a.height,
          maxY = -1,
          count = 0;
        for (let y = 0; y < a.height; y++)
          for (let x = 0; x < a.width; x++) {
            const i = (y * a.width + x) * 4;
            if (
              Math.max(
                Math.abs(left[i] - right[i]),
                Math.abs(left[i + 1] - right[i + 1]),
                Math.abs(left[i + 2] - right[i + 2]),
              ) < 10
            )
              continue;
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
            count++;
          }
        return { count, width: maxX - minX + 1, height: maxY - minY + 1 };
      },
      { before: before.toString('base64'), focused: focused.toString('base64') },
    );
    expect(diff.count).toBeGreaterThan(20);
    expect(diff.width).toBeLessThan(60);
    expect(diff.height).toBeLessThan(50);
  });

test('forced colors retain the native focus color on both editor shapes', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/checks/tokens05.html');
  const input = page.getByRole('combobox', { name: 'Task labels' });
  await input.focus();
  await input.press('Escape');
  const field = page.locator('.mp-liquid-tokens__field').first();
  const highlight = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'Highlight';
    probe.style.forcedColorAdjust = 'none';
    document.body.append(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  });
  await expect(field).toHaveCSS('outline-color', highlight);
  expect(await field.evaluate((element) => getComputedStyle(element, '::after').display)).toBe('none');
  await input.press('Shift+Tab');
  const remove = page.getByRole('button', { name: 'Remove Web' });
  await expect(remove).toBeFocused();
  await expect(remove).toHaveCSS('outline-color', highlight);
  await expect(field).toHaveCSS('outline-style', 'none');
  const stepper = page.getByRole('spinbutton', { name: 'Estimate', exact: true });
  await stepper.focus();
  const control = stepper.locator('xpath=ancestor::div[contains(@class,"mp-magnetic-stepper__control")]');
  await expect(control).toHaveCSS('outline-style', 'none');
  const contour = control.locator('.mp-focus-contour');
  await expect(contour).toHaveCSS('display', 'inline');
  await expect(contour.locator('.mp-focus-contour__ring')).toHaveCSS('fill', highlight);
  await expect(contour.locator('.mp-focus-contour__wash')).toHaveCSS('display', 'none');
  await expect(contour.locator('.mp-focus-contour__mark')).toHaveCSS('display', 'none');
});

test('the native inputs have a visible fallback when :has is unavailable', async ({ page }) => {
  await page.goto('/checks/tokens05.html');
  const count = await page.evaluate(() => {
    const rules: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let all: CSSRuleList;
      try {
        all = sheet.cssRules;
      } catch {
        continue;
      }
      for (const rule of Array.from(all)) {
        if (
          rule instanceof CSSSupportsRule &&
          rule.conditionText.replace(/\s/g, '') === 'notselector(:has(*))'
        ) {
          rules.push(...Array.from(rule.cssRules, (child) => child.cssText));
        }
      }
    }
    const style = document.createElement('style');
    style.textContent = rules.join('\n');
    document.head.append(style);
    return rules.length;
  });
  expect(count).toBeGreaterThanOrEqual(2);
  const tokens = page.getByRole('combobox', { name: 'Task labels' });
  await tokens.focus();
  await expect(tokens).toHaveCSS('outline-style', 'solid');
  await expect(tokens).toHaveCSS('outline-width', '2px');
  const stepper = page.getByRole('spinbutton', { name: 'Estimate', exact: true });
  await stepper.focus();
  await expect(stepper).toHaveCSS('outline-style', 'solid');
  await expect(stepper).toHaveCSS('outline-width', '2px');
});
