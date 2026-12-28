import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

for (const kind of ['dialog', 'popover']) {
  test(
    kind + ' animates intrinsic changes, reverses and reveals keyboard focus without scaling labels',
    async ({ page }) => {
      await page.goto('/checks/actions-production.html?resize');
      await page.getByRole('button', { name: 'Open ' + kind }).click();
      const body = page.locator('.mp-' + kind + '-content');
      await expect(body).toBeVisible();
      await expect
        .poll(() => page.getByTestId('stable-label').evaluate((el) => el.getBoundingClientRect().height))
        .toBeCloseTo(20, 1);
      const initial = await body.evaluate((node) => node.clientHeight);
      const toggle = page.getByRole('button', { name: 'More options' });
      const frames = await body.evaluate(async (node) => {
        const samples: { height: number; label: number }[] = [];
        const click = () => node.querySelector('button')!.click();
        const record = () => {
          samples.push({
            height: node.clientHeight,
            label: node.querySelector('[data-testid="stable-label"]')!.getBoundingClientRect().height,
          });
        };
        record();
        click();
        const start = performance.now();
        let reversed = false;
        while (performance.now() - start < 3000) {
          await new Promise(requestAnimationFrame);
          record();
          if (!reversed && node.clientHeight > samples[0].height + 25) {
            click();
            reversed = true;
          }
          if (reversed && node.clientHeight === samples[0].height && !node.hasAttribute('data-resizing'))
            break;
        }
        return samples;
      });
      expect(frames.some((f) => f.height > initial + 5 && f.height < initial + 150)).toBe(true);
      expect(frames.at(-1)!.height).toBe(initial);
      expect(frames.every((f) => Math.abs(f.label - 20) < 0.2)).toBe(true);
      await toggle.evaluate((node: HTMLButtonElement) => {
        node.click();
        requestAnimationFrame(() =>
          node.closest('.mp-overlay-layout')?.querySelectorAll('button')[1]?.focus(),
        );
      });
      const fresh = page.getByRole('button', { name: 'New choice' });
      await expect(fresh).toBeFocused();
      await expect(fresh).toBeInViewport({ ratio: 0.95 });
      await expect.poll(() => body.evaluate((node) => node.clientHeight)).toBe(initial + 154);
      await page.keyboard.press('Escape');
      await expect(body).toBeHidden();
    },
  );
  test(kind + ' follows reduced motion when its children resize', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
    await page.goto('/checks/actions-production.html?resize');
    await page.getByRole('button', { name: 'Open ' + kind }).click();
    const body = page.locator('.mp-' + kind + '-content');
    await expect(body).toBeVisible();
    const samples = await body.evaluate(async (node) => {
      const heights = [node.clientHeight];
      node.querySelector('button')!.click();
      for (let frame = 0; frame < 10; frame++) {
        await new Promise(requestAnimationFrame);
        heights.push(node.clientHeight);
      }
      return heights;
    });
    expect([...new Set(samples)]).toEqual([samples[0], samples[0] + 154]);
  });
}
