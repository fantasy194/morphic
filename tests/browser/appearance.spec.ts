import { expect, test, type Page } from '@playwright/test';

const names = ['Violet', 'Blue', 'Teal', 'Aqua', 'Cyan', 'Amber', 'Rose', 'Slate'];
const picker = (page: Page) => page.getByRole('button', { name: 'Color theme', exact: true });
const swatch = (page: Page, name: string) =>
  page.locator('.appearance-swatches').getByRole('button', { name, exact: true });

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('palette and mode are independent, persistent and keyboard accessible', async ({
  page,
  context,
  browserName,
}) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-mp-palette', 'violet');
  await expect(html).toHaveAttribute('data-mp-theme', 'dark');
  await picker(page).press('Enter');
  const options = page.getByRole('radiogroup', { name: 'Appearance' });
  await expect(options.getByRole('radio', { name: 'System' })).toBeChecked();
  await swatch(page, 'Teal').press('Space');
  await expect(swatch(page, 'Teal')).toHaveAttribute('aria-pressed', 'true');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).toHaveAttribute('data-mp-theme', 'light');
  await expect(html).toHaveAttribute('data-mp-palette', 'teal');
  await options.getByRole('radio', { name: 'System' }).press('ArrowRight');
  await expect(html).toHaveAttribute('data-mp-theme', 'dark');
  await expect(options.getByRole('radio', { name: 'Dark' })).toBeChecked();
  await expect(picker(page)).toHaveAttribute('aria-expanded', 'true');
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Copy theme attributes' }).click();
    await expect(page.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'data-mp-theme="dark" data-mp-palette="teal"',
    );
  }
  await page.keyboard.press('Escape');
  await expect(picker(page)).toBeFocused();
  await page.getByRole('link', { name: 'Components', exact: true }).first().click();
  await page.reload();
  await expect(html).toHaveAttribute('data-mp-palette', 'teal');
  await expect(html).toHaveAttribute('data-mp-theme', 'dark');
  await page.getByRole('button', { name: 'Light mode' }).click();
  await expect(html).toHaveAttribute('data-mp-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await picker(page).click();
  await expect(options.getByRole('radio', { name: 'Light' })).toBeChecked();
  await options.getByRole('radio', { name: 'System' }).click();
  await expect(html).toHaveAttribute('data-mp-theme', 'dark');
  await expect(html).toHaveAttribute('data-mp-palette', 'teal');
});

test('all sixteen combinations keep action ink, focused token contrast and page material in sync', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await picker(page).click();
  // Both sides of the centered trigger have space to flow into the panel.
  const trigger = await picker(page).boundingBox();
  const panel = await page.locator('.mp-popover-popup').boundingBox();
  expect(trigger!.x - panel!.x).toBeGreaterThan(12);
  expect(panel!.x + panel!.width - trigger!.x - trigger!.width).toBeGreaterThan(12);
  const seen = new Set<string>();
  for (const mode of ['Light', 'Dark']) {
    await page.getByRole('radiogroup', { name: 'Appearance' }).getByRole('radio', { name: mode }).click();
    for (const name of names) {
      await swatch(page, name).click();
      await expect(page.locator('html')).toHaveAttribute('data-mp-palette', name.toLowerCase());
      const paint = await page.evaluate(() => [
        getComputedStyle(document.body).backgroundColor,
        getComputedStyle(document.querySelector('.stage')!).backgroundColor,
        getComputedStyle(document.querySelector('.lab-status i')!).backgroundColor,
        getComputedStyle(document.querySelector('.mast .mp-navigation__indicator')!).backgroundColor,
      ]);
      expect(paint).not.toContain('rgba(0, 0, 0, 0)');
      seen.add(paint.join('/'));
      const sample = swatch(page, name).locator('.appearance-swatch');
      await expect(sample).toHaveCSS('outline-color', paint[3]);
      const material = await page.locator('.stage').evaluate((stage) => {
        const probe = document.createElement('span');
        probe.style.color = 'var(--mp-motion)';
        stage.append(probe);
        const value = getComputedStyle(probe).color;
        probe.remove();
        return value;
      });
      await expect(sample).toHaveCSS('background-color', material);
    }
  }
  expect(seen.size).toBe(names.length * 2);
  await page.goto('/#/components/inputs');
  await page.locator('.mp-liquid-tokens__input').focus();
  const ratios = await page.locator('.mp-liquid-tokens').evaluate((group, names) => {
    const probe = document.createElement('span');
    group.appendChild(probe);
    const ctx = document.createElement('canvas').getContext('2d')!;
    const lum = (color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const pixel = ctx.getImageData(0, 0, 1, 1).data;
      return [0.2126, 0.7152, 0.0722].reduce((result, w, i) => {
        const c = pixel[i] / 255;
        return result + w * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      }, 0.05);
    };
    const role = (token: string) => {
      probe.style.color = `var(--mp-${token})`;
      return getComputedStyle(probe).color;
    };
    const ratio = (one: string, two: string) => {
      const r = lum(one) / lum(two);
      return Math.max(r, 1 / r);
    };
    const result = [];
    for (const mode of ['light', 'dark']) {
      group.setAttribute('data-mp-theme', mode);
      for (const name of names) {
        group.setAttribute('data-mp-palette', name.toLowerCase());
        const tag = getComputedStyle(group.querySelector('.mp-liquid-token__paint')!).backgroundColor;
        const input = getComputedStyle(group.querySelector('.mp-liquid-tokens__field')!).backgroundColor;
        const text = getComputedStyle(group.querySelector('.mp-liquid-token')!).color;
        result.push({
          name,
          mode,
          material: ratio(tag, input),
          ink: Math.min(
            ratio(text, tag),
            ratio(role('muted'), input),
            ratio(role('accent-ink'), role('accent')),
            ratio(role('accent'), role('soft')),
            ratio(role('motion-ink'), role('motion')),
          ),
        });
      }
    }
    probe.remove();
    return result;
  }, names);
  for (const entry of ratios) {
    expect(entry.ink, JSON.stringify(entry)).toBeGreaterThanOrEqual(4.5);
    // Deliberately lighter than text contrast, but visible even when the field is tinted.
    expect(entry.material, JSON.stringify(entry)).toBeGreaterThan(1.28);
  }
});

test('field labels and idle surfaces switch together on the first frame', async ({ page }) => {
  await page.goto('/#/components/inputs');
  const tokens = page.locator('.mp-liquid-tokens__field').first();
  await expect(tokens).toBeVisible();
  const samples = await tokens.evaluate((field) => {
    const probe = document.createElement('span');
    probe.style.cssText = 'color:var(--mp-text);background:var(--mp-surface)';
    document.body.appendChild(probe);
    const labels = [...document.querySelectorAll('.mp-field__label,.mp-liquid-field__label')];
    const result = ['light', 'dark', 'light'].map((theme) => {
      document.documentElement.dataset.mpTheme = theme;
      const expected = getComputedStyle(probe);
      return {
        labels: labels.length,
        matched: labels.filter((node) => getComputedStyle(node).color === expected.color).length,
        paired: getComputedStyle(field).backgroundColor === expected.backgroundColor,
      };
    });
    probe.remove();
    return result;
  });
  for (const sample of samples) {
    expect(sample.labels).toBeGreaterThan(2);
    expect(sample.matched).toBe(sample.labels);
    expect(sample.paired).toBe(true);
  }
});

test('the wave originates at the action and fast changes keep only the last choice', async ({ page }) => {
  await page.goto('/#/components/inputs');
  const field = page.locator('.mp-liquid-field__input').first();
  await field.fill('Keep my draft');
  await picker(page).click();
  const blue = swatch(page, 'Blue');
  const supported = await page.evaluate(() => typeof document.startViewTransition === 'function');
  if (supported) {
    await page.evaluate(() => {
      document.addEventListener('animationstart', (e) => {
        if (e.animationName !== 'theme-wave') return;
        const root = document.documentElement;
        const button = document.querySelector('.appearance-swatches [aria-pressed=true]')!;
        const box = button.getBoundingClientRect();
        const [x, y] = getComputedStyle(root)
          .getPropertyValue('--wave-origin')
          .trim()
          .split(' ')
          .map(parseFloat);
        const r = parseFloat(getComputedStyle(root).getPropertyValue('--wave-radius'));
        root.dataset.waveCheck = JSON.stringify([
          Math.abs(x - box.x - box.width / 2) < 1 && Math.abs(y - box.y - box.height / 2) < 1,
          r >= Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)),
        ]);
      });
    });
  }
  await blue.click();
  if (supported) await expect(page.locator('html')).toHaveAttribute('data-wave-check', '[true,true]');
  await swatch(page, 'Teal').click();
  await swatch(page, 'Amber').click();
  await swatch(page, 'Rose').click();
  await expect(swatch(page, 'Rose')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme-reveal', '');
  await expect(page.locator('html')).toHaveAttribute('data-mp-palette', 'rose');
  expect(
    await page.evaluate(() => [
      localStorage.getItem('morphic-palette'),
      document.documentElement.style.getPropertyValue('--wave-origin'),
    ]),
  ).toEqual(['rose', '']);
  await expect(field).toHaveValue('Keep my draft');
  await page.keyboard.press('Escape');
  await expect(picker(page)).toBeFocused();
});

test('the OS and in-page motion preferences both suppress the reveal', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'startViewTransition', {
      value: () => {
        document.documentElement.dataset.triedTransition = 'true';
        throw new Error('Unavailable transition');
      },
    });
  });
  await page.goto('/');
  await page.getByRole('switch', { name: 'Reduce motion' }).click();
  await picker(page).click();
  await swatch(page, 'Blue').click();
  await expect(page.locator('html')).toHaveAttribute('data-mp-palette', 'blue');
  await page.keyboard.press('Escape');
  await page.getByRole('switch', { name: 'Reduce motion' }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mp-theme', 'dark');
  await expect(page.locator('html')).not.toHaveAttribute('data-tried-transition', 'true');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Light mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-tried-transition', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-mp-theme', 'light');
});

test('narrow Chinese layout works without storage or the View Transition API', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new Error('Storage disabled');
      },
    });
    Object.defineProperty(document, 'startViewTransition', { value: undefined });
  });
  await page.goto('/');
  await page.getByRole('button', { name: '简体中文' }).click();
  const trigger = page.getByRole('button', { name: '配色主题' });
  await trigger.click();
  const palette = page.getByRole('button', { name: '石板灰', exact: true });
  await palette.click();
  await expect(palette).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('radio', { name: '深色', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mp-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-mp-palette', 'slate');
  await expect(page.getByRole('button', { name: '复制主题属性' })).toBeInViewport();
  await page.keyboard.press('Escape');
  for (const width of [320, 390, 781, 941, 1440]) {
    await page.setViewportSize({ width, height: 720 });
    const header = await page.locator('.mast').evaluate((mast) => {
      const links = mast.querySelectorAll('nav a');
      return {
        fits: document.documentElement.scrollWidth <= innerWidth,
        oneLine: links[0].getBoundingClientRect().top === links[links.length - 1].getBoundingClientRect().top,
        button: mast.querySelector('.tools')!.getBoundingClientRect().right <= innerWidth,
      };
    });
    expect(header, String(width)).toEqual({ fits: true, oneLine: true, button: true });
  }
});
