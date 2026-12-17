import { expect, test, type Page } from '@playwright/test';

test.setTimeout(60_000);

type Probe = {
  side: 'top' | 'bottom';
  edge: 'left' | 'right';
  theme: 'light' | 'dark';
  exponent?: number;
  blur?: number;
  reduced?: boolean;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  stiffness?: number;
};

/** Mount the real public component at the viewport edge without a second copy of React. */
async function mountProbe(page: Page, probe: Probe, settle = true) {
  await page.setViewportSize({ width: 375, height: 600 });
  await page.goto('/checks/parts05.html');
  await page.evaluate(async (options) => {
    const names = performance.getEntriesByType('resource').map((entry) => entry.name);
    const pick = (pattern: RegExp) => {
      const value = names.find((name) => pattern.test(name));
      if (!value) throw new Error('Missing module ' + pattern);
      return value;
    };
    const React = (await import(/* @vite-ignore */ pick(/\/react\.js\?/))).default;
    const ReactDOM = (await import(/* @vite-ignore */ pick(/\/react-dom_client\.js\?/))).default;
    const parts = await import(/* @vite-ignore */ pick(/\/src\/table-parts\.tsx/));
    const motion = await import(/* @vite-ignore */ pick(/\/src\/motion\.tsx/));
    document.getElementById('root')!.style.display = 'none';
    document.documentElement.dataset.mpTheme = options.theme;
    document.body.style.background = 'var(--mp-soft)';
    document.body.style.margin = '0';
    const scaleX = options.scaleX ?? options.scale ?? 1;
    const scaleY = options.scaleY ?? options.scale ?? 1;
    const target = document.createElement('div');
    target.id = 'seam-probe';
    Object.assign(target.style, {
      position: 'fixed',
      left: `${options.edge === 'left' ? 8 : innerWidth - 8 - 32 * scaleX}px`,
      top: `${options.side === 'bottom' ? 8 : innerHeight - 8 - 32 * scaleY}px`,
      transform: `scale(${scaleX}, ${scaleY})`,
      transformOrigin: 'top left',
      zIndex: '20',
    });
    document.body.append(target);
    const h = React.createElement;
    ReactDOM.createRoot(target).render(
      h(
        motion.MotionProvider,
        {
          superellipse: options.exponent ?? 3,
          fusionBlur: options.blur ?? 4,
          reducedMotion: options.reduced,
          stiffness: options.stiffness ?? 320,
        },
        h(
          'table',
          { style: { borderCollapse: 'collapse' } },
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
                  label: 'Probe actions',
                  actions: [
                    { id: 'open', label: 'Open' },
                    { id: 'duplicate', label: 'Duplicate' },
                    { id: 'remove', label: 'Remove' },
                  ],
                  onAction: () => {},
                }),
              ),
            ),
          ),
        ),
      ),
    );
  }, probe);
  const trigger = page.getByRole('button', { name: 'Probe actions' });
  await trigger.click();
  const menu = page.getByRole('menu', { name: 'Probe actions' });
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute('data-side', probe.side);
  await expect(menu.locator('.mp-data-menu-seam path[data-mp-bridge]')).toHaveCount(1);
  if (settle) await page.waitForTimeout(probe.reduced ? 60 : 700);
  return { trigger, menu };
}

/** Compare the actual SVG arc and actual rendered panel path, independent of construction data. */
async function tangentMetrics(page: Page) {
  return page.evaluate(async () => {
    // Inspect a painted frame after the CSS transition and its geometry have
    // both advanced, rather than sampling midway through the frame callbacks.
    await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    const popup = document.querySelector<HTMLElement>('.mp-data-menu-popup')!;
    const trigger =
      document.querySelector<HTMLElement>('#seam-probe .mp-data-menu-trigger') ??
      document.querySelector<HTMLElement>('[aria-label="Actions for MT-141"]')!;
    const surface = popup.querySelector<SVGSVGElement>('.mp-data-menu-surface')!;
    const panel = surface.querySelector<SVGPathElement>('path')!;
    const bridge = popup.querySelector<SVGPathElement>('.mp-data-menu-seam path[data-mp-bridge]')!;
    const full = bridge.getAttribute('d')!;
    const first = full.slice(0, full.indexOf('Z')).trim();
    const rx =
      /M(-?[\d.]+)\s+(-?[\d.]+)\s+A([\d.]+)\s+[\d.]+\s+0\s+0\s+([01])\s+(-?[\d.]+)\s+(-?[\d.]+)\s+L(-?[\d.]+)\s+(-?[\d.]+)\s+A([\d.]+)\s+[\d.]+\s+0\s+0\s+([01])\s+(-?[\d.]+)\s+(-?[\d.]+)/;
    const m = first.match(rx);
    if (!m) throw new Error('Unexpected join path ' + first);
    const a = { x: +m[1], y: +m[2] };
    const b = { x: +m[5], y: +m[6] };
    const c = { x: +m[7], y: +m[8] };
    const d = { x: +m[11], y: +m[12] };
    const make = (start: typeof a, end: typeof a, radius: string, sweep: string) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', `M${start.x} ${start.y} A${radius} ${radius} 0 0 ${sweep} ${end.x} ${end.y}`);
      return path;
    };
    const leftArc = make(a, b, m[3], m[4]);
    const rightArc = make(c, d, m[9], m[10]);
    const tangent = (path: SVGPathElement, at: number) => {
      const length = path.getTotalLength();
      const lo = path.getPointAtLength(Math.max(0, at - 0.02));
      const hi = path.getPointAtLength(Math.min(length, at + 0.02));
      const size = Math.hypot(hi.x - lo.x, hi.y - lo.y) || 1;
      return { x: (hi.x - lo.x) / size, y: (hi.y - lo.y) / size };
    };
    const popupRect = popup.getBoundingClientRect();
    const popupStyle = getComputedStyle(popup);
    const sx = popupRect.width / parseFloat(popupStyle.width);
    const sy = popupRect.height / parseFloat(popupStyle.height);
    const triggerRect = trigger.getBoundingClientRect();
    const rawTransform = getComputedStyle(trigger, '::before').transform;
    const transform = new DOMMatrixReadOnly(rawTransform === 'none' ? undefined : rawTransform);
    const cx = (triggerRect.left + triggerRect.width / 2 - popupRect.left) / sx;
    const cy = (triggerRect.top + triggerRect.height / 2 - popupRect.top) / sy;
    const sourceX = (triggerRect.width * Math.hypot(transform.a, transform.b)) / (2 * sx);
    const sourceY = (triggerRect.height * Math.hypot(transform.c, transform.d)) / (2 * sy);
    const surfaceRect = surface.getBoundingClientRect();
    const offset = { x: (surfaceRect.left - popupRect.left) / sx, y: (surfaceRect.top - popupRect.top) / sy };
    const panelPoint = (length: number) => {
      const p = panel.getPointAtLength(length);
      return { x: p.x + offset.x, y: p.y + offset.y };
    };
    const nearest = (target: typeof a) => {
      const total = panel.getTotalLength();
      const distance = (length: number) => {
        const p = panelPoint(length);
        return (p.x - target.x) ** 2 + (p.y - target.y) ** 2;
      };
      let position = 0;
      let best = Infinity;
      const step = total / 600;
      for (let i = 0; i <= 600; i++) {
        const value = distance(i * step);
        if (value < best) {
          best = value;
          position = i * step;
        }
      }
      let lo = Math.max(0, position - step);
      let hi = Math.min(total, position + step);
      for (let i = 0; i < 25; i++) {
        const first = (2 * lo + hi) / 3;
        const second = (lo + 2 * hi) / 3;
        if (distance(first) < distance(second)) hi = second;
        else lo = first;
      }
      position = (lo + hi) / 2;
      return { distance: Math.sqrt(distance(position)), direction: tangent(panel, position) };
    };
    const sourceError = (p: typeof a) =>
      Math.abs(((p.x - cx) / sourceX) ** 2 + ((p.y - cy) / sourceY) ** 2 - 1);
    const normalError = (p: typeof a, vector: typeof a) => {
      const nx = (p.x - cx) / sourceX ** 2;
      const ny = (p.y - cy) / sourceY ** 2;
      return Math.abs((nx * vector.x + ny * vector.y) / Math.hypot(nx, ny));
    };
    const parallelError = (one: typeof a, two: typeof a) => Math.abs(one.x * two.y - one.y * two.x);
    const pb = nearest(b);
    const pc = nearest(c);
    const sourceLeft = tangent(leftArc, 0);
    const panelLeft = tangent(leftArc, leftArc.getTotalLength());
    const panelRight = tangent(rightArc, 0);
    const sourceRight = tangent(rightArc, rightArc.getTotalLength());
    return {
      sourceError: Math.max(sourceError(a), sourceError(d)),
      sourceTangent: Math.max(normalError(a, sourceLeft), normalError(d, sourceRight)),
      panelDistance: Math.max(pb.distance, pc.distance),
      panelTangent: Math.max(parallelError(pb.direction, panelLeft), parallelError(pc.direction, panelRight)),
      trigger: triggerRect.toJSON(),
      popup: popupRect.toJSON(),
      surfaceWidth: surfaceRect.width,
      sourceScaleY: Math.hypot(transform.c, transform.d),
      fill: getComputedStyle(trigger, '::before').backgroundColor,
      path: full,
      side: popup.dataset.side,
    };
  });
}

async function expectTangency(page: Page, sourceTolerance = 0.015) {
  const metrics = await tangentMetrics(page);
  expect(metrics.sourceError, JSON.stringify(metrics)).toBeLessThan(sourceTolerance);
  expect(metrics.sourceTangent, JSON.stringify(metrics)).toBeLessThan(0.04);
  expect(metrics.panelDistance, JSON.stringify(metrics)).toBeLessThan(0.08);
  expect(metrics.panelTangent, JSON.stringify(metrics)).toBeLessThan(0.05);
  return metrics;
}

async function expectSolidCenter(page: Page, metrics: Awaited<ReturnType<typeof tangentMetrics>>) {
  const image = (await page.screenshot({ scale: 'css' })).toString('base64');
  const sample = await page.evaluate(
    async ({ image, metrics }) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + image;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const color = metrics.fill
        .match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number);
      const x = Math.round(metrics.trigger.x + metrics.trigger.width / 2);
      const cy = metrics.trigger.y + metrics.trigger.height / 2;
      const edge =
        metrics.side === 'top'
          ? cy - (metrics.trigger.height * metrics.sourceScaleY) / 2
          : cy + (metrics.trigger.height * metrics.sourceScaleY) / 2;
      const panelEdge = metrics.side === 'top' ? metrics.popup.bottom : metrics.popup.top;
      const low = Math.floor(Math.min(edge, panelEdge));
      const high = Math.ceil(Math.max(edge, panelEdge));
      const pixels = [];
      for (let y = low; y <= high; y++) {
        const pixel = Array.from(ctx.getImageData(x, y, 1, 1).data);
        pixels.push({
          y,
          error: Math.max(...color.map((channel, index) => Math.abs(channel - pixel[index]))),
        });
      }
      return pixels;
    },
    { image, metrics },
  );
  expect(
    sample.every(({ error }) => error <= 16),
    JSON.stringify(sample),
  ).toBe(true);
}

test('the photographed row keeps a continuous, tangent join while hover feedback settles', async ({
  page,
}) => {
  await page.goto('/#/components/data');
  await page.getByRole('radio', { name: /In progress/ }).click();
  const trigger = page.getByRole('button', { name: 'Actions for MT-141' });
  await trigger.click();
  const menu = page.getByRole('menu', { name: 'Actions for MT-141' });
  await expect(menu).toBeVisible();
  await expect(menu.locator('.mp-data-menu-seam path[data-mp-bridge]')).toHaveCount(1);
  await page.waitForTimeout(700);
  const before = await expectTangency(page);
  await expectSolidCenter(page, before);
  await page.mouse.move(0, 0);
  await page.waitForTimeout(300);
  const after = await expectTangency(page);
  await expectSolidCenter(page, after);
  expect(after.path).not.toBe(before.path);
  await expect(menu.locator('[filter]:not(path[data-mp-bridge])')).toHaveCount(0);

  // Escape clears aria-expanded before the portal finishes retracting.
  // Check the rendered fill against the fading joint throughout that exit.
  const samples = await trigger.evaluateHandle((button) => {
    const popup = document.getElementById(button.getAttribute('aria-controls')!)!;
    const context = document.createElement('canvas').getContext('2d')!;
    const errors: number[] = [];
    const sample = () => {
      if (!popup.isConnected) return;
      const opacity = Number(getComputedStyle(popup).opacity);
      if (opacity > 0.05 && opacity < 0.95) {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = getComputedStyle(button, '::before').backgroundColor;
        context.fillRect(0, 0, 1, 1);
        const alpha = context.getImageData(0, 0, 1, 1).data[3] / 255;
        errors.push(Math.abs(alpha - opacity));
      }
      requestAnimationFrame(sample);
    };
    sample();
    return errors;
  });
  await page.keyboard.press('Escape');
  await expect(page.locator('.mp-data-menu-popup')).toHaveCount(0);
  const errors = await samples.jsonValue();
  expect(errors.length).toBeGreaterThan(0);
  expect(Math.max(...errors)).toBeLessThan(0.1);
  await expect(trigger).toBeFocused();
});

test('the exact joint follows both opening directions, horizontal collisions and themes', async ({
  page,
}) => {
  for (const side of ['bottom', 'top'] as const) {
    for (const edge of ['left', 'right'] as const) {
      for (const theme of ['light', 'dark'] as const) {
        await mountProbe(page, { side, edge, theme, exponent: 3 });
        const metrics = await expectTangency(page);
        await expectSolidCenter(page, metrics);
      }
    }
  }
});

test('corner profiles, source scaling, zero blur and reduced motion retain the same join', async ({
  page,
}) => {
  for (const [exponent, scaleX, scaleY] of [
    [2, 1, 1],
    [3.5, 1.35, 1.35],
    [5, 1.5, 1.5],
    [3, 1.4, 0.85],
  ] as const) {
    await mountProbe(page, {
      side: 'bottom',
      edge: 'right',
      theme: 'dark',
      exponent,
      scaleX,
      scaleY,
      blur: 0,
      reduced: true,
    });
    const metrics = await expectTangency(page);
    await expectSolidCenter(page, metrics);
    await expect(page.locator('.mp-data-menu-seam path[data-mp-bridge]')).not.toHaveAttribute('filter');
  }
});

test('the material stays tangent throughout spring expansion and pointer feedback', async ({ page }) => {
  const { trigger } = await mountProbe(
    page,
    { side: 'bottom', edge: 'right', theme: 'light', stiffness: 65 },
    false,
  );
  const widths: number[] = [];
  for (let i = 0; i < 8; i++) {
    const metrics = await expectTangency(page);
    widths.push(metrics.surfaceWidth);
    await page.waitForTimeout(45);
  }
  expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(1);
  await page.waitForTimeout(650);
  const hover = await expectTangency(page);
  await page.mouse.move(0, 0);
  const paths = new Set([hover.path]);
  for (let i = 0; i < 7; i++) {
    const metrics = await expectTangency(page);
    paths.add(metrics.path);
    await page.waitForTimeout(25);
  }
  expect(paths.size).toBeGreaterThan(1);
  await expectSolidCenter(page, await expectTangency(page));
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu', { name: 'Probe actions' })).not.toBeVisible();
  await expect(trigger).toBeFocused();
});
