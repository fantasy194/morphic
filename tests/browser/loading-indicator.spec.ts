import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test('a named loading ring and liquid material pause while their shared region is inactive', async ({
  page,
}) => {
  await page.goto('/checks/activity-production.html?mode=indicators');
  const ring = page.getByRole('status', { name: 'Loading preview' }).locator('.mp-loading');
  const drop = page.getByRole('status', { name: 'Loading details' }).locator('mask circle').first();
  const toggle = page.getByRole('button', { name: 'Toggle activity' });
  await expect(page.getByRole('status')).toHaveCount(2);
  await expect(ring).toHaveCSS('width', '18px');
  await expect(ring).toHaveCSS('animation-play-state', 'paused');
  const first = await drop.getAttribute('cx');
  await toggle.click();
  await expect(ring).toHaveCSS('animation-play-state', 'running');
  await expect.poll(() => drop.getAttribute('cx')).not.toBe(first);
  await toggle.click();
  await expect(ring).toHaveCSS('animation-play-state', 'paused');
  const frames = await drop.evaluate(async (el) => {
    const samples = [];
    for (let i = 0; i < 6; i++) {
      await new Promise(requestAnimationFrame);
      samples.push(el.getAttribute('cx'));
    }
    return samples;
  });
  expect(new Set(frames).size).toBe(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await toggle.press('Enter');
  await expect(ring).toHaveCSS('animation-name', 'none');
  await expect(drop).toHaveAttribute('cx', frames[0]!);
});

test('the ring and liquid examples share one component page and keep the original link', async ({ page }) => {
  await page.goto('/#/components/LoadingIndicator');
  const preview = page.locator('.preview');
  await expect(preview.getByRole('status', { name: 'Syncing projects' })).toBeVisible();
  await preview.getByRole('button', { name: 'Pause' }).click();
  await expect(preview.getByRole('status', { name: 'Sync paused' })).toBeVisible();
  await page.locator('.example-switch').getByRole('radio', { name: 'Liquid' }).click();
  await expect(page).toHaveURL(/LoadingIndicator\/liquid$/);
  await expect(preview.getByRole('status', { name: 'Processing' })).toBeVisible();
  await page.goto('/#/components/MetaballLoader');
  await expect(preview.getByRole('status', { name: 'Processing' })).toBeVisible();
});
