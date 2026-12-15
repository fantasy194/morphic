import { expect, test, type Locator } from '@playwright/test';

async function mountShapeFixture(page: import('@playwright/test').Page) {
  await page.goto('/checks/selection.html');
  await page.getByText('Advanced selection fixtures', { exact: true }).click();
  await expect(page.getByTestId('shape-fixture').locator('.mp-selection-surface')).toHaveCount(3);
}

async function setExponent(page: import('@playwright/test').Page, exponent: number) {
  const slider = page.getByRole('slider', { name: 'Corner exponent' });
  await slider.focus();
  await slider.press('Home');
  for (let current = 2; current < exponent; current++) await slider.press('ArrowRight');
  await expect(slider).toHaveValue(String(exponent));
}
async function contourMetrics(group: Locator, end: number, exponent: number) {
  return group.evaluate(
    (element, { end, exponent }) => {
      const body = element.querySelector<SVGPathElement>('.mp-selection-body')!;
      const track = element.getBoundingClientRect();
      const box = body.getBoundingClientRect();
      const clip = element.style.getPropertyValue('--mp-selection-clip');
      const outline = body.cloneNode(false) as SVGPathElement;
      outline.setAttribute('d', clip.slice(6, -2));
      const b = track.height / 2;
      const style = getComputedStyle(element);
      const items = [...element.querySelectorAll<HTMLElement>('[role="radio"], [role="tab"]')]
        .map((item) => item.getBoundingClientRect())
        .sort((left, right) => left.left - right.left);
      const a = Math.min(
        track.width / 2,
        b * 1.25,
        items[0].width / 2 + parseFloat(style.paddingLeft),
        items.at(-1)!.width / 2 + parseFloat(style.paddingRight),
      );
      const support = (path: SVGPathElement, left: number, top: number) => {
        const length = path.getTotalLength();
        let closest = Infinity;
        for (let i = 0; i <= 1600; i++) {
          const point = path.getPointAtLength((length * i) / 1600);
          const x = end === 0 ? left + point.x : track.width - left - point.x;
          closest = Math.min(closest, (x * b + (top + point.y) * a) / Math.hypot(a, b));
        }
        return closest;
      };
      const outside = support(outline, 0, 0);
      return {
        curveError: outside - (2 * a * b * (1 - 0.5 ** (1 / exponent))) / Math.hypot(a, b),
        gap: support(body, box.left - track.left, box.top - track.top) - outside,
        edge: end === 0 ? box.left - track.left : track.right - box.right,
        top: box.top - track.top,
        bottom: track.bottom - box.bottom,
        clip,
        inner: body.getAttribute('d'),
      };
    },
    { end, exponent },
  );
}

/** Compare the painted selection and contact face along their outward normals. */
async function contactMetrics(group: Locator) {
  return group.evaluate((element) => {
    const selected = element.querySelector<HTMLElement>(
      '[role="radio"][aria-checked="true"], [role="tab"][aria-selected="true"]',
    );
    const body = element.querySelector<SVGPathElement>('.mp-selection-body');
    if (!selected || !body) throw new Error('The selected target and its material must be present');
    const face = getComputedStyle(selected, '::before');
    const after = getComputedStyle(selected, '::after');
    const match = face.clipPath.match(/^path\(["'](.+)["']\)$/);
    if (!match) throw new Error(`Contact face does not use a path: ${face.clipPath}`);
    const matrix = body.getScreenCTM();
    if (!matrix) throw new Error('Selection has no screen coordinate transform');

    // Use the browser's geometry implementation to measure both rendered
    // paths. This does not import or reproduce the outline generator.
    const sampleSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    sampleSvg.style.cssText = 'position:fixed;width:0;height:0;visibility:hidden;pointer-events:none';
    const contact = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    contact.setAttribute('d', match[1]);
    sampleSvg.append(contact);
    selected.ownerDocument.body.append(sampleSvg);

    try {
      const rail = element.getBoundingClientRect();
      const target = selected.getBoundingClientRect();
      const railStyle = getComputedStyle(element);
      const scaleX = rail.width / parseFloat(railStyle.width);
      const scaleY = rail.height / parseFloat(railStyle.height);
      const faceTransform =
        face.transform === 'none' ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(face.transform);
      const [originX, originY] = face.transformOrigin.split(' ').map(parseFloat);
      const outside = Array<number>(16).fill(-Infinity);
      const inside = Array<number>(16).fill(-Infinity);
      const update = (values: number[], x: number, y: number) => {
        for (let i = 0; i < values.length; i++) {
          const angle = (i * Math.PI) / 8;
          values[i] = Math.max(values[i], x * Math.cos(angle) + y * Math.sin(angle));
        }
      };
      const sample = (path: SVGPathElement, project: (point: DOMPoint) => void) => {
        const length = path.getTotalLength();
        for (let i = 0; i <= 1800; i++) project(path.getPointAtLength((length * i) / 1800));
      };
      sample(body, (point) =>
        update(
          outside,
          (matrix.a * point.x + matrix.c * point.y + matrix.e - rail.left) / scaleX,
          (matrix.b * point.x + matrix.d * point.y + matrix.f - rail.top) / scaleY,
        ),
      );
      sample(contact, (point) =>
        update(
          inside,
          (target.left - rail.left) / scaleX +
            parseFloat(face.left) +
            originX +
            faceTransform.a * (point.x - originX) +
            faceTransform.c * (point.y - originY) +
            faceTransform.e,
          (target.top - rail.top) / scaleY +
            parseFloat(face.top) +
            originY +
            faceTransform.b * (point.x - originX) +
            faceTransform.d * (point.y - originY) +
            faceTransform.f,
        ),
      );
      return {
        gaps: outside.map((distance, index) => distance - inside[index]),
        clip: face.clipPath,
        color: face.backgroundColor,
        opacity: Number(face.opacity),
        bodyScale: [matrix.a / scaleX, matrix.d / scaleY],
        faceScale: [faceTransform.a, faceTransform.d],
        focusVisible: selected.matches(':focus-visible'),
        underline: after.content,
        filter: face.filter,
      };
    } finally {
      sampleSvg.remove();
    }
  });
}

function expectParallelContact(metrics: Awaited<ReturnType<typeof contactMetrics>>) {
  expect(metrics.focusVisible).toBe(true);
  expect(metrics.opacity).toBeGreaterThan(0.1);
  expect(metrics.color).not.toBe('rgba(0, 0, 0, 0)');
  expect(metrics.clip).toMatch(/^path\(/);
  expect(metrics.underline).toMatch(/^(none|normal)$/);
  expect(metrics.filter).toBe('none');
  // The first, fifth, ninth and thirteenth samples are the straight edges.
  // The other normals cover both diagonals and the turns between them.
  for (const gap of metrics.gaps) expect(Math.abs(gap - 2)).toBeLessThan(0.12);
}

test('keyboard contact stays parallel and 2px inside each selection in every profile', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mountShapeFixture(page);
  const controls = [
    [page.getByRole('radiogroup', { name: 'Lamé values' }), 'radio'],
    [page.getByRole('radiogroup', { name: 'Short values' }), 'radio'],
    [page.getByRole('tablist', { name: 'Lamé tabs' }), 'tab'],
  ] as const;
  for (const exponent of [2, 3, 5]) {
    await setExponent(page, exponent);
    for (const [group, role] of controls) {
      for (const index of [0, 1, 2]) {
        const choice = group.getByRole(role).nth(index);
        await choice.click();
        await page.mouse.move(0, 0);
        // Restore keyboard modality after the pointer selection.
        await choice.press('Tab');
        await page.keyboard.press('Shift+Tab');
        await expect(choice).toBeFocused();
        await expect(group.locator('.mp-selection-surface')).toHaveAttribute('data-moving', 'false');
        expectParallelContact(await contactMetrics(group));
      }
    }
  }
});

test('pressing a selected surface keeps both contours aligned through the same deformation', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await mountShapeFixture(page);
  const controls = [
    [page.getByRole('radiogroup', { name: 'Lamé values' }), 'radio'],
    [page.getByRole('tablist', { name: 'Lamé tabs' }), 'tab'],
  ] as const;
  for (const exponent of [2, 3, 5]) {
    await setExponent(page, exponent);
    for (const [group, role] of controls) {
      const selected = group.getByRole(role).first();
      await selected.click();
      await expect(group.locator('.mp-selection-surface')).toHaveAttribute('data-moving', 'false');
      await selected.hover();
      await page.mouse.down();
      try {
        const body = group.locator('.mp-selection-body');
        const deformation = () =>
          body.evaluate((element) => {
            const value = getComputedStyle(element).transform;
            const matrix = value === 'none' ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(value);
            return [matrix.a, matrix.d];
          });
        await expect.poll(async () => (await deformation())[0]).toBeCloseTo(0.955, 2);
        await expect.poll(async () => (await deformation())[1]).toBeCloseTo(0.92, 2);
        await expect
          .poll(() => selected.evaluate((element) => Number(getComputedStyle(element, '::before').opacity)))
          .toBeGreaterThan(0.1);
        const metrics = await contactMetrics(group);
        const [xScale, yScale] = metrics.bodyScale;
        expect(Math.abs(metrics.faceScale[0] - xScale)).toBeLessThan(0.01);
        expect(Math.abs(metrics.faceScale[1] - yScale)).toBeLessThan(0.01);
        expect(metrics.opacity).toBeGreaterThan(0.1);
        expect(metrics.underline).toMatch(/^(none|normal)$/);
        for (let i = 0; i < metrics.gaps.length; i++) {
          const angle = (i * Math.PI) / 8;
          // The original 2px gap is scaled along with both materials while
          // pressed. Compare along the transformed contour's normal.
          const expected = 2 * Math.hypot(xScale * Math.cos(angle), yScale * Math.sin(angle));
          expect(Math.abs(metrics.gaps[i] - expected)).toBeLessThan(0.12);
        }
      } finally {
        await page.mouse.up();
      }
    }
  }
});

test('global exponent changes both selection shapes while the inset remains parallel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mountShapeFixture(page);
  const controls = [
    [page.getByRole('radiogroup', { name: 'Lamé values' }), 'radio'],
    [page.getByRole('radiogroup', { name: 'Short values' }), 'radio'],
    [page.getByRole('tablist', { name: 'Lamé tabs' }), 'tab'],
  ] as const;
  for (const [group, role] of controls) {
    let previous = '';
    for (const exponent of [2, 3, 5]) {
      await setExponent(page, exponent);
      if (previous)
        await expect
          .poll(() => group.evaluate((element) => element.style.getPropertyValue('--mp-selection-clip')))
          .not.toBe(previous);
      for (const end of [0, 2]) {
        await group.getByRole(role).nth(end).click();
        const cornerValue = await group.evaluate((element) =>
          Number(getComputedStyle(element).getPropertyValue('--mp-corner-k')),
        );
        expect(Math.abs(cornerValue - Math.log2(exponent))).toBeLessThan(0.00001);
        const metrics = await contourMetrics(group, end, exponent);
        expect(Math.abs(metrics.curveError)).toBeLessThan(0.08);
        for (const gap of [metrics.gap, metrics.edge, metrics.top, metrics.bottom]) {
          expect(Math.abs(gap - 4)).toBeLessThan(0.18);
        }
        expect(metrics.inner).not.toContain('NaN');
        previous = metrics.clip;
      }
    }
  }
});

test('switching exponent during a keyboard transition keeps a single accurate contour', async ({ page }) => {
  await mountShapeFixture(page);
  const group = page.getByRole('tablist', { name: 'Lamé tabs' });
  const first = group.getByRole('tab', { name: 'One' });
  await first.focus();
  await first.press('ArrowRight');
  await expect(group.getByRole('tab', { name: 'Longer two' })).toHaveAttribute('aria-selected', 'true');
  await setExponent(page, 5);
  await group.getByRole('tab', { name: 'Longer two' }).focus();
  await expect(group.locator('.mp-selection-surface')).toHaveAttribute('data-moving', 'false');
  await expect(group.locator('.mp-selection-body')).toHaveCount(1);
  const inner = await group.locator('.mp-selection-body').getAttribute('d');
  expect(inner).not.toMatch(/NaN|Infinity/);
  const focused = await group
    .getByRole('tab', { name: 'Longer two' })
    .evaluate((element) => element.matches(':focus-visible'));
  expect(focused).toBe(true);
});

test('a scaled short-label rail preserves endpoint spacing and keyboard operation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mountShapeFixture(page);
  await page.getByTestId('shape-fixture').evaluate((element) => {
    element.style.transformOrigin = 'top left';
    element.style.transform = 'scale(1.25)';
  });
  await setExponent(page, 5);
  const group = page.getByRole('radiogroup', { name: 'Short values' });
  await group.getByRole('radio', { name: 'A' }).focus();
  await group.getByRole('radio', { name: 'A' }).press('ArrowRight');
  await group.getByRole('radio', { name: 'B' }).press('ArrowRight');
  await expect(group.getByRole('radio', { name: 'C' })).toBeChecked();
  await expect
    .poll(() =>
      group.evaluate((element) => {
        const track = element.getBoundingClientRect();
        const body = element.querySelector<SVGPathElement>('.mp-selection-body')!.getBoundingClientRect();
        const style = getComputedStyle(element);
        const scaleX = track.width / parseFloat(style.width);
        const scaleY = track.height / parseFloat(style.height);
        return Math.max(
          Math.abs((track.right - body.right) / scaleX - 4),
          Math.abs((body.top - track.top) / scaleY - 4),
          Math.abs((track.bottom - body.bottom) / scaleY - 4),
        );
      }),
    )
    .toBeLessThan(0.18);
  expectParallelContact(await contactMetrics(group));
});
