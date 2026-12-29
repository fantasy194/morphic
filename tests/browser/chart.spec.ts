import { expect, test, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.use({ hasTouch: true });
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

async function preferences(page: Page, theme = 'light', palette = 'slate') {
  await page.addInitScript(
    ({ theme, palette }) => {
      localStorage.setItem('morphic-lang', 'zh');
      localStorage.setItem('morphic-theme', theme);
      localStorage.setItem('morphic-palette', palette);
      localStorage.setItem('morphic-reduce', 'true');
    },
    { theme, palette },
  );
}

async function expectAlignedAxes(chart: Locator) {
  const measured = await chart.evaluate((root) => {
    const plot = root.querySelector<HTMLElement>('.mp-chart-plot')!;
    const svg = plot.querySelector<SVGSVGElement>('svg')!;
    const plotRect = svg.getBoundingClientRect();
    const chartRect = root.getBoundingClientRect();
    const pointCount = Number(plot.getAttribute('aria-valuemax'));
    const labels = [...root.querySelectorAll<HTMLElement>('.mp-chart-axis [data-chart-index]')].map(
      (label) => {
        const index = Number(label.dataset.chartIndex);
        const rect = label.getBoundingClientRect();
        const x = 8 + ((index + 0.5) / pointCount) * 984;
        return {
          error: Math.abs(rect.left + rect.width / 2 - (plotRect.left + (x / 1000) * plotRect.width)),
          left: rect.left - chartRect.left,
          right: chartRect.right - rect.right,
          xStart: rect.left,
          xEnd: rect.right,
        };
      },
    );
    const ticks = [...root.querySelectorAll<HTMLElement>('.mp-chart-scale-tick')].map((label) => {
      const line = [...svg.querySelectorAll<SVGLineElement>('[data-chart-tick]')].find(
        (item) => item.dataset.chartTick === label.dataset.chartTick,
      )!;
      const a = label.getBoundingClientRect();
      const b = line.getBoundingClientRect();
      return {
        error: Math.abs(a.top + a.height / 2 - b.top),
        clipped: label.scrollWidth > label.clientWidth,
      };
    });
    return { labels, ticks };
  });
  expect(measured.labels.length).toBeGreaterThan(1);
  for (const label of measured.labels) {
    expect(label.error).toBeLessThan(1.5);
    expect(label.left).toBeGreaterThanOrEqual(-1);
    expect(label.right).toBeGreaterThanOrEqual(-1);
  }
  const ordered = [...measured.labels].sort((a, b) => a.xStart - b.xStart);
  for (let index = 1; index < ordered.length; index++) {
    expect(ordered[index].xStart - ordered[index - 1].xEnd).toBeGreaterThanOrEqual(6);
  }
  expect(measured.ticks.length).toBeGreaterThanOrEqual(3);
  for (const tick of measured.ticks) {
    expect(tick.error).toBeLessThan(1.5);
    expect(tick.clipped).toBe(false);
  }
}

test('Chinese slate trend is continuous and both axes match their data coordinates', async ({
  page,
}, testInfo) => {
  await preferences(page);
  await page.goto('/#/components/MorphicChart');
  const demo = page.locator('.preview [data-example="MorphicChart"]');
  await expect(demo).toBeVisible();
  const chart = demo.locator('.mp-chart');
  const lines = chart.locator('.mp-chart-line polyline');
  await expect(lines).toHaveCount(2);
  for (const line of await lines.all()) {
    expect((await line.getAttribute('points'))!.trim().split(/\s+/)).toHaveLength(7);
  }
  await expectAlignedAxes(chart);
  await expect(chart.locator('.mp-chart-axis [data-chart-index]')).toHaveCount(7);
  await expect(chart.locator('.mp-chart-scale-tick')).toHaveText([
    '14 项',
    '12 项',
    '10 项',
    '8 项',
    '6 项',
    '4 项',
  ]);
  await chart.getByText('数据表', { exact: true }).click();
  await expect(chart.getByRole('table')).toBeVisible();
  await chart.getByText('数据表', { exact: true }).click();
  await page.locator('.preview').screenshot({ path: testInfo.outputPath('slate-trend-desktop.png') });
  await page.setViewportSize({ width: 320, height: 800 });
  await expect.poll(() => chart.locator('.mp-chart-axis [data-chart-index]').count()).toBeLessThan(7);
  await expectAlignedAxes(chart);
  await page.setViewportSize({ width: 1280, height: 850 });
  await expect(chart.locator('.mp-chart-axis [data-chart-index]')).toHaveCount(7);
  const axis = chart.locator('.mp-chart-axis');
  await axis.evaluate((element: HTMLElement) => {
    element.style.fontSize = '35px';
  });
  await expect.poll(() => axis.locator('[data-chart-index]').count()).toBeLessThan(7);
  await expectAlignedAxes(chart);
  await axis.evaluate((element: HTMLElement) => element.style.removeProperty('font-size'));
  await expect(axis.locator('[data-chart-index]')).toHaveCount(7);
});

test('categorical series remain distinct and legible in every palette and theme', async ({ page }) => {
  await preferences(page);
  await page.goto('/#/components/MorphicChart');
  const chart = page.locator('.preview [data-example="MorphicChart"] .mp-chart');
  await expect(chart).toBeVisible();
  const measure = (element: Element, kind: 'line' | 'bar') => {
    function luminance(rgb: string) {
      const components = (rgb.match(/[\d.]+/g) ?? [])
        .slice(0, 3)
        .map(Number)
        .map((channel) => {
          const value = channel / 255;
          return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        });
      return 0.2126 * components[0] + 0.7152 * components[1] + 0.0722 * components[2];
    }
    const root = document.documentElement;
    const probe = document.createElement('span');
    probe.style.color = 'var(--mp-panel)';
    element.appendChild(probe);
    const values = [];
    for (const theme of ['light', 'dark'])
      for (const palette of ['violet', 'blue', 'teal', 'aqua', 'cyan', 'amber', 'rose', 'slate']) {
        root.dataset.mpTheme = theme;
        root.dataset.mpPalette = palette;
        const background = getComputedStyle(probe).color;
        const nodes = [
          ...element.querySelectorAll<SVGElement>(
            kind === 'line' ? '.mp-chart-line polyline' : '.mp-chart-bars',
          ),
        ];
        const colors = nodes.map((node) =>
          kind === 'line' ? getComputedStyle(node).stroke : getComputedStyle(node).fill,
        );
        const contrast = colors.map((color) => {
          const a = luminance(color),
            b = luminance(background);
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        });
        values.push({ theme, palette, colors, contrast });
      }
    probe.remove();
    return values;
  };
  const lineResults = await chart.evaluate(measure, 'line');
  await page.goto('/#/components/MorphicChart/bars');
  const bars = page.locator('.preview [data-example="ChartBars"] .mp-chart');
  await expect(bars).toBeVisible();
  const barResults = await bars.evaluate(measure, 'bar');
  await page.goto('/#/components/MorphicChart/sparkline');
  const spark = page.locator('.preview [data-example="ChartSparkline"] .mp-chart');
  await expect(spark).toBeVisible();
  const sparkResults = await spark.evaluate(measure, 'line');
  for (const [results, count] of [
    [lineResults, 2],
    [barResults, 3],
    [sparkResults, 1],
  ] as const) {
    expect(results).toHaveLength(16);
    for (const result of results) {
      expect(new Set(result.colors).size, `${result.theme}/${result.palette}`).toBe(count);
      expect(Math.min(...result.contrast), `${result.theme}/${result.palette}`).toBeGreaterThan(3);
    }
  }
});

test('a local chart theme resolves its series colors independently of the outer theme', async ({ page }) => {
  await preferences(page, 'light', 'slate');
  await page.goto('/#/components/MorphicChart');
  const chart = page.locator('.preview [data-example="MorphicChart"] .mp-chart');
  await expect(chart).toBeVisible();
  const colors = await chart.evaluate((element) => {
    const root = document.documentElement;
    const read = (outer: string, inner: string) => {
      root.dataset.mpTheme = outer;
      element.setAttribute('data-mp-theme', inner);
      return [...element.querySelectorAll<SVGPolylineElement>('.mp-chart-line polyline')].map(
        (line) => getComputedStyle(line).stroke,
      );
    };
    return {
      darkInLight: read('light', 'dark'),
      darkInDark: read('dark', 'dark'),
      lightInDark: read('dark', 'light'),
      lightInLight: read('light', 'light'),
    };
  });
  expect(colors.darkInLight).toEqual(colors.darkInDark);
  expect(colors.lightInDark).toEqual(colors.lightInLight);
  expect(colors.darkInLight).not.toEqual(colors.lightInLight);
});

test('true gaps remain explicit in the isolated fixture and values stay available in the table', async ({
  page,
}) => {
  await page.goto('/checks/chart-production.html');
  const chart = page.getByTestId('line');
  await expect(chart.locator('.mp-chart-line polyline')).toHaveCount(1);
  expect(
    (await chart.locator('.mp-chart-line polyline').getAttribute('points'))!.trim().split(/\s+/),
  ).toHaveLength(2);
  await expect(chart.locator('.mp-chart-dot')).toHaveCount(1);
  const plot = chart.getByRole('slider', { name: 'Activity trend' });
  await plot.focus();
  await plot.press('Home');
  await plot.press('ArrowRight');
  await plot.press('ArrowRight');
  await expect(plot).toHaveAttribute('aria-valuetext', 'Wed, Tasks: No data');
  await chart.getByText('Data table', { exact: true }).click();
  await expect(chart.getByRole('row', { name: 'Wed No data' })).toBeVisible();
});

test('long endpoint labels stay centered on their points without escaping a narrow chart', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/checks/chart-production.html');
  const chart = page.getByTestId('long-labels').locator('.mp-chart');
  await expect(chart).toBeVisible();
  await expectAlignedAxes(chart);
  const labels = chart.locator('.mp-chart-axis [data-chart-index]');
  await chart.scrollIntoViewIfNeeded();
  await expect(labels.first()).toBeInViewport();
  for (const [label, text] of [
    [labels.first(), '2026-12-22'],
    [labels.last(), '2026-12-28'],
  ] as const) {
    await expect(label).toHaveText(text);
    await expect(label).not.toHaveAttribute('title');
    await label.hover();
    if (await label.evaluate((element) => element.scrollWidth > element.clientWidth)) {
      await expect(page.getByRole('tooltip')).toHaveText(text);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('tooltip')).toHaveCount(0);
    }
  }
  await chart.getByText('Data table', { exact: true }).click();
  await expect(chart.getByRole('row', { name: '2026-12-28 7 tasks' })).toBeVisible();
});

test('large and small scales stay legible while the table keeps exact values', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/checks/chart-production.html');
  const large = page.getByTestId('large-values').locator('.mp-chart');
  await expect(large).toBeVisible();
  await expectAlignedAxes(large);
  await expect(large.locator('.mp-chart-scale-tick').first()).toContainText('M');
  // The tooltip cancels pending hovers when the page scrolls.
  await large.scrollIntoViewIfNeeded();
  const tick = large.locator('.mp-chart-scale-tick').first();
  await expect(tick).toBeInViewport();
  await tick.hover();
  await expect(page.getByRole('tooltip')).toHaveText(/\d,\d{3},\d{3} tasks/);
  await page.keyboard.press('Escape');
  await large.getByText('Data table', { exact: true }).click();
  await expect(large.getByRole('row', { name: 'End 2,600,000 tasks' })).toBeVisible();
  const small = page.getByTestId('small-values').locator('.mp-chart');
  await expectAlignedAxes(small);
  await expect(small.locator('.mp-chart-scale-tick').first()).toContainText('E-');
  await small.getByText('Data table', { exact: true }).click();
  await expect(small.getByRole('row', { name: 'Start 0.0000123' })).toBeVisible();
});

test('English tick widths follow the rendered digits and sign after fonts load', async ({ page }) => {
  await page.goto('/#/components/MorphicChart/bars');
  const bars = page.locator('.preview [data-example="ChartBars"] .mp-chart');
  await expect(bars.locator('.mp-chart-scale-tick')).toHaveText([
    '10 tasks',
    '5 tasks',
    '0 tasks',
    '-5 tasks',
  ]);
  await expect(bars.locator('.mp-chart-readout')).toContainText(
    'Created: 4 tasks · Reopened: 1 task · Completed (removed): -1 task',
  );
  await expect(bars.locator('.mp-chart-readout')).not.toContainText('1 tasks');
  await page.evaluate(() => document.fonts.ready);
  await expectAlignedAxes(bars);
  await page.setViewportSize({ width: 360, height: 840 });
  await expect
    .poll(async () => bars.locator('.mp-chart-plot').evaluate((el) => el.clientWidth))
    .toBeLessThan(300);
  await expect(async () => expectAlignedAxes(bars)).toPass({ timeout: 2500 });
  await expect(bars.getByRole('slider', { name: 'Range start', exact: true })).toHaveAttribute(
    'aria-valuetext',
    'Tue',
  );
  await expect(bars.getByRole('slider', { name: 'Range end', exact: true })).toHaveAttribute(
    'aria-valuetext',
    'Fri',
  );
});

test('stacked buckets and the compact metric are coherent examples', async ({ page }, testInfo) => {
  await preferences(page);
  await page.goto('/#/components/MorphicChart/bars');
  const bars = page.locator('.preview [data-example="ChartBars"] .mp-chart');
  await expect(bars).toBeVisible();
  await expectAlignedAxes(bars);
  await expect(bars.locator('.mp-chart-axis [data-chart-index]')).toHaveCount(6);
  await expect(bars.locator('.mp-chart-bars')).toHaveCount(3);
  await expect(bars.getByRole('slider')).toHaveCount(3);
  await bars.getByText('数据表', { exact: true }).click();
  await expect(bars.getByRole('table')).not.toContainText('无数据');
  await bars.getByText('数据表', { exact: true }).click();
  await page.locator('.preview').screenshot({ path: testInfo.outputPath('stacked-desktop.png') });
  await page.goto('/#/components/MorphicChart/sparkline');
  const spark = page.locator('.preview [data-example="ChartSparkline"] .mp-chart');
  await expect(spark).toBeVisible();
  await expect(spark.locator('.mp-chart-line polyline')).toHaveCount(1);
  await expect(spark.getByRole('slider')).toHaveAttribute('aria-valuetext', /第 7 天.*12 项/);
  await spark.getByText('数据表', { exact: true }).click();
  await expect(spark.getByRole('row', { name: /第 7 天 12 项/ })).toBeVisible();
  await spark.getByText('数据表', { exact: true }).click();
  await page.locator('.preview').screenshot({ path: testInfo.outputPath('sparkline-desktop.png') });
});

test('narrow dark slate chart retains aligned labels, touch inspection and an accessible table', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await preferences(page, 'dark', 'slate');
  await page.goto('/#/components/MorphicChart');
  const chart = page.locator('.preview [data-example="MorphicChart"] .mp-chart');
  await expect(chart).toBeVisible();
  await expectAlignedAxes(chart);
  const plot = chart.getByRole('slider', { name: '项目任务趋势' });
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width * 0.07, box.y + box.height / 2);
  await expect(plot).toHaveAttribute('aria-valuetext', /周一.*5 项/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await chart.getByText('数据表', { exact: true }).click();
  const report = await new AxeBuilder({ page })
    .include('.preview .mp-chart')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(report.violations).toEqual([]);
  await chart.getByText('数据表', { exact: true }).click();
  await page.locator('.preview').screenshot({ path: testInfo.outputPath('slate-trend-narrow-dark.png') });
});

test('narrow stacked chart supports a real horizontal touch range and keeps the page scrollable', async ({
  page,
  browserName,
}, testInfo) => {
  test.skip(browserName !== 'chromium', 'CDP provides trusted touch gestures in Chromium');
  await page.setViewportSize({ width: 320, height: 800 });
  await preferences(page, 'dark', 'teal');
  await page.goto('/#/components/MorphicChart/bars');
  const chart = page.locator('.preview [data-example="ChartBars"] .mp-chart');
  await expect(chart).toBeVisible();
  await expectAlignedAxes(chart);
  const plot = chart.getByRole('slider', { name: '每日待办任务变化' });
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const y = box.y + box.height / 2;
  const start = box.x + box.width / 12;
  const end = box.x + box.width * (3.5 / 6);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: start, y }] });
  for (let step = 1; step <= 4; step++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: start + ((end - start) * step) / 4, y }],
    });
  }
  await expect(chart.locator('.mp-chart-range-preview')).toBeVisible();
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(chart.locator('.mp-chart-range input').first()).toHaveAttribute('aria-valuetext', '周一');
  await expect(chart.locator('.mp-chart-range input').last()).toHaveAttribute('aria-valuetext', '周四');
  await expect(chart.getByRole('status')).toHaveText('尚未选择数据点');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('.preview').screenshot({ path: testInfo.outputPath('stacked-narrow-dark.png') });
  await client.detach();
});

test('compact metric remains readable at 320 pixels in both themes', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await preferences(page, 'light', 'violet');
  await page.goto('/#/components/MorphicChart/sparkline');
  const chart = page.locator('.preview [data-example="ChartSparkline"] .mp-chart');
  await expect(chart).toBeVisible();
  await expect(chart.getByRole('slider')).toHaveAttribute('aria-valuetext', /第 7 天.*12 项/);
  for (const theme of ['light', 'dark']) {
    await page.locator('html').evaluate((root, value) => root.setAttribute('data-mp-theme', value), theme);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('.preview').screenshot({ path: testInfo.outputPath(`sparkline-narrow-${theme}.png`) });
  }
});
