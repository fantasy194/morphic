import { expect, test } from '@playwright/test';

test('tag editor and remove buttons expose one matching keyboard focus at a time', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/tokens05.html');
  const input = page.getByRole('combobox', { name: 'Task labels' });
  const field = page.locator('.mp-liquid-tokens__field').first();
  const label = page.locator('.mp-liquid-tokens > .mp-field__label').first();
  const idle = await field.evaluate((element) => getComputedStyle(element).backgroundColor);
  await input.focus();
  await input.press('Escape');
  await expect(input).toBeFocused();
  await expect(field).toHaveCSS('outline-style', 'none');
  await expect(field).toHaveCSS('box-shadow', 'none');
  expect(await field.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(idle);
  expect(await field.evaluate((element) => getComputedStyle(element, '::after').content)).toBe('none');
  const focusColor = await input.evaluate((element) => getComputedStyle(element).caretColor);
  await expect(label).toHaveCSS('color', focusColor);
  await expect(input).toHaveCSS('outline-style', 'none');
  await input.press('Shift+Tab');
  const remove = page.getByRole('button', { name: 'Remove Web' });
  await expect(remove).toBeFocused();
  await expect(remove).toHaveCSS('outline-style', 'none');
  await expect(field).toHaveCSS('outline-style', 'none');
  await expect(field).toHaveCSS('box-shadow', 'none');
  expect(await field.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(idle);
  const material = await remove.evaluate((element) => ({
    paint: getComputedStyle(element, '::before').backgroundColor,
    ink: getComputedStyle(element).color,
    after: getComputedStyle(element, '::after').content,
  }));
  expect(material.paint).toBe(focusColor);
  expect(material.ink).toBe('rgb(255, 255, 255)');
  expect(material.after).toBe('none');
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
  await page.emulateMedia({ reducedMotion: 'reduce' });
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
  await expect(contour.locator('.mp-focus-contour__mark')).toHaveCount(0);
  await expect(contour.locator('.mp-focus-contour__ring')).toHaveCSS('display', 'none');
  const focusColor = await input.evaluate((element) => getComputedStyle(element).caretColor);
  const label = page.locator('.mp-magnetic-stepper > .mp-field__label').first();
  await expect(label).toHaveCSS('color', focusColor);
  await page.keyboard.press('Tab');
  const increase = page.getByRole('button', { name: 'Increase estimate' });
  await expect(increase).toBeFocused();
  await expect(increase).toHaveCSS('outline-style', 'none');
  const action = await increase.evaluate((element) => ({
    paint: getComputedStyle(element, '::before').backgroundColor,
    ink: getComputedStyle(element).color,
    after: getComputedStyle(element, '::after').content,
  }));
  expect(action.paint).toBe(focusColor);
  expect(action.ink).toBe('rgb(255, 255, 255)');
  expect(action.after).toBe('none');
  await expect(contour).toHaveCSS('display', 'none');
});

test('focus materials honor provider reduced motion and keep foreground text still', async ({ page }) => {
  await page.goto('/checks/tokens05.html');
  const input = page.getByRole('combobox', { name: 'Task labels' });
  await input.focus();
  await input.press('Escape');
  await expect(input).toHaveCSS('transform', 'none');
  await page.getByRole('button', { name: 'Reduced motion off' }).click();
  await input.focus();
  await input.press('Escape');
  const field = page.locator('.mp-liquid-tokens__field').first();
  const duration = await field.evaluate((element) => getComputedStyle(element).animationDuration);
  expect(parseFloat(duration)).toBe(0);
  const stepper = page.getByRole('spinbutton', { name: 'Estimate', exact: true });
  await stepper.focus();
  await expect(stepper).toHaveCSS('transform', 'none');
  const control = stepper.locator('xpath=ancestor::div[contains(@class,"mp-magnetic-stepper__control")]');
  const wash = control.locator('.mp-focus-contour__wash');
  expect(parseFloat(await wash.evaluate((element) => getComputedStyle(element).animationDuration))).toBe(0);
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
  expect(await field.evaluate((element) => getComputedStyle(element, '::after').content)).toBe('none');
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

for (const theme of ['light', 'dark'] as const) {
  test(`tag materials stay distinct from the surface at rest and focused in ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/checks/tokens05.html');
    if (theme === 'dark') await page.getByRole('button', { name: 'Toggle theme' }).click();
    const field = page.locator('.mp-liquid-tokens__field').first();
    const input = page.getByRole('combobox', { name: 'Task labels' });
    const contrast = () =>
      field.evaluate((element) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        const rgb = (color: string) => {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
          return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
        };
        const luminance = (color: string) =>
          rgb(color)
            .map((value) => {
              value /= 255;
              return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
            })
            .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
        const surface = luminance(getComputedStyle(element).backgroundColor);
        const token = luminance(
          getComputedStyle(element.querySelector('.mp-liquid-token__paint')!).backgroundColor,
        );
        return (Math.max(surface, token) + 0.05) / (Math.min(surface, token) + 0.05);
      });
    const idle = await field.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(await contrast()).toBeGreaterThan(1.25);
    await input.focus();
    await input.press('Escape');
    expect(await field.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(idle);
    expect(await contrast()).toBeGreaterThan(1.25);
  });

  test(`new tag and connecting material use the same color in ${theme}`, async ({ page }) => {
    await page.goto('/checks/tokens05.html');
    if (theme === 'dark') await page.getByRole('button', { name: 'Toggle theme' }).click();
    const input = page.getByRole('combobox', { name: 'Task labels' });
    await input.fill('Docs');
    await input.press('Enter');
    const bridge = page.locator('.mp-liquid-tokens__bridges [data-mp-token-bridge]').first();
    await expect(bridge).toBeAttached();
    const colors = await bridge.evaluate((path) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      const rgb = (color: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data];
      };
      const field = path.closest('.mp-liquid-tokens__field')!;
      return {
        bridge: rgb(getComputedStyle(path).fill),
        capsule: rgb(getComputedStyle(field.querySelector('.mp-liquid-token__paint')!).backgroundColor),
      };
    });
    expect(colors.bridge).toEqual(colors.capsule);
  });

  test(`action focus uses its own material and inverted icon in ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/checks/tokens05.html');
    if (theme === 'dark') await page.getByRole('button', { name: 'Toggle theme' }).click();
    const input = page.getByRole('combobox', { name: 'Task labels' });
    await input.focus();
    await input.press('Escape');
    await input.press('Shift+Tab');
    const remove = page.getByRole('button', { name: 'Remove Web' });
    await expect(remove).toBeFocused();
    const check = async (button: typeof remove) =>
      button.evaluate((element) => {
        const probe = document.createElement('span');
        element.append(probe);
        probe.style.color = 'var(--mp-focus)';
        const focus = getComputedStyle(probe).color;
        probe.style.color = 'var(--mp-accent-ink)';
        const ink = getComputedStyle(probe).color;
        probe.remove();
        return {
          focus,
          ink,
          material: getComputedStyle(element, '::before').backgroundColor,
          icon: getComputedStyle(element.querySelector('svg')!).stroke,
          mark: getComputedStyle(element, '::after').content,
        };
      });
    const tagAction = await check(remove);
    expect(tagAction.material).toBe(tagAction.focus);
    expect(tagAction.icon).toBe(tagAction.ink);
    expect(tagAction.mark).toBe('none');
    await page.getByRole('spinbutton', { name: 'Estimate', exact: true }).focus();
    await page.keyboard.press('Tab');
    const increase = page.getByRole('button', { name: 'Increase estimate' });
    await expect(increase).toBeFocused();
    const stepAction = await check(increase);
    expect(stepAction.material).toBe(stepAction.focus);
    expect(stepAction.icon).toBe(stepAction.ink);
    expect(stepAction.mark).toBe('none');
  });
}

test('invalid editors carry the danger color through the focus material, label and caret', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/checks/tokens05.html');
  for (const [selector, labelSelector] of [
    ['.mp-liquid-tokens__input', '.mp-liquid-tokens > .mp-field__label'],
    ['.mp-magnetic-stepper__input', '.mp-magnetic-stepper > .mp-field__label'],
  ]) {
    const input = page.locator(selector).first();
    await input.evaluate((element) => element.setAttribute('aria-invalid', 'true'));
    await input.focus();
    const colors = await input.evaluate((element) => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--mp-danger)';
      element.parentElement!.append(probe);
      const expected = getComputedStyle(probe).color;
      probe.remove();
      return { expected, caret: getComputedStyle(element).caretColor };
    });
    expect(colors.caret).toBe(colors.expected);
    await expect(page.locator(labelSelector).first()).toHaveCSS('color', colors.expected);
    if (selector === '.mp-liquid-tokens__input') {
      const field = page.locator('.mp-liquid-tokens__field').first();
      const material = await field.evaluate((element) => {
        const probe = document.createElement('span');
        probe.style.background =
          'color-mix(in srgb, var(--mp-danger) var(--mp-focus-wash, 10%), var(--mp-surface))';
        element.append(probe);
        const expected = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return { expected, actual: getComputedStyle(element).backgroundColor };
      });
      expect(material.actual).toBe(material.expected);
    } else {
      await expect(page.locator('.mp-magnetic-stepper .mp-focus-contour__wash').first()).toHaveCSS(
        'fill',
        colors.expected,
      );
    }
  }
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
  expect(await field.evaluate((element) => getComputedStyle(element, '::after').content)).toBe('none');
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
  await expect(contour.locator('.mp-focus-contour__mark')).toHaveCount(0);
  await page.keyboard.press('Tab');
  const increase = page.getByRole('button', { name: 'Increase estimate' });
  await expect(increase).toBeFocused();
  await expect(increase).toHaveCSS('outline-color', highlight);
  expect(await increase.evaluate((element) => getComputedStyle(element, '::before').backgroundColor)).toBe(
    highlight,
  );
});

test('the native inputs have a visible fallback when :has is unavailable', async ({ page }) => {
  await page.goto('/checks/tokens05.html');
  const count = await page.evaluate(() => {
    const rules: string[] = [];
    // Only unwrap cascade layers. Other media and feature conditions must
    // stay intact when applying the no-:has fallback in a modern browser.
    function collect(all: CSSRuleList) {
      for (const rule of Array.from(all)) {
        if (rule instanceof CSSLayerBlockRule) collect(rule.cssRules);
        else if (
          rule instanceof CSSSupportsRule &&
          rule.conditionText.replace(/\s/g, '') === 'notselector(:has(*))'
        ) {
          rules.push(...Array.from(rule.cssRules, (child) => child.cssText));
        }
      }
    }
    for (const sheet of Array.from(document.styleSheets)) {
      let all: CSSRuleList;
      try {
        all = sheet.cssRules;
      } catch {
        continue;
      }
      collect(all);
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
