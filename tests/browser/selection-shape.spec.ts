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
});
