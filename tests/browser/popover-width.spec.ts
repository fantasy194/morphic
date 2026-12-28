import { expect, test, type Locator } from '@playwright/test';

async function expectPerimeters(panel: Locator, count: 1 | 2) {
  // A detached trigger and panel have separate closed subpaths. Attached
  // surfaces share one stroke around the trigger, neck and panel.
  const edge = panel.locator('.mp-popover-outline__line');
  await expect(edge).toBeVisible();
  await expect(edge).toHaveCSS('stroke-width', '1px');
  await expect.poll(async () => ((await edge.getAttribute('d'))?.match(/M /g) ?? []).length).toBe(count);
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

for (const width of [1280, 320]) {
  test(
    'anchored editor follows its trigger at ' + width + 'px, discards drafts and submits by keyboard',
    async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/#/components/MorphingPopover/editor');
      const trigger = page.getByRole('button', { name: /Rename ·/ });
      await trigger.scrollIntoViewIfNeeded();
      await trigger.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', { name: 'Rename view' });
      const input = dialog.getByRole('textbox', { name: 'View name' });
      await expect(input).toBeFocused();
      await expect(dialog).toHaveAttribute('data-detached', 'true');
      await expectPerimeters(dialog, 2);
      await expect
        .poll(async () => {
          const panel = (await dialog.boundingBox())!;
          const anchor = (await trigger.boundingBox())!;
          return (
            Math.abs(panel.width - Math.max(240, anchor.width)) < 1.5 &&
            Math.abs(Math.max(panel.y - anchor.y - anchor.height, anchor.y - panel.y - panel.height) - 8) <
              1.5 &&
            panel.x >= 0 &&
            panel.x + panel.width <= width
          );
        })
        .toBe(true);
      if (width > 320) {
        await trigger.evaluate((el) => (el.parentElement!.style.width = '270px'));
        await expect.poll(async () => (await dialog.boundingBox())!.width).toBeCloseTo(270, 0);
      }
      await input.fill('Unsaved name');
      await input.press('Escape');
      await expect(trigger).toBeFocused();
      await expect(trigger).toHaveText('Rename · This week');
      await trigger.press('Space');
      await expect(input).toBeFocused();
      await expect(input).toHaveValue('This week');
      await input.fill('Next week');
      await input.press('Enter');
      await expect(trigger).toHaveText('Rename · Next week');
      await expect(dialog).toBeHidden();
    },
  );
}

test('RTL popovers flip, constrain fixed widths and keep natural content attached', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/checks/actions-production.html?width');
  const trigger = page.getByRole('button', { name: 'Project filters' });
  await trigger.click();
  const panel = page.getByRole('dialog', { name: 'Filters' });
  await expect(panel).toHaveCSS('direction', 'rtl');
  await expect(panel).toHaveAttribute('data-mp-theme', 'dark');
  await expect(panel).toHaveAttribute('data-side', 'bottom');
  await expect
    .poll(async () => {
      const box = (await panel.boundingBox())!;
      const anchor = (await trigger.boundingBox())!;
      return (
        box.x >= 0 &&
        box.width >= 272 &&
        box.x + box.width <= 320 &&
        Math.abs(box.y - anchor.y - anchor.height - 10) < 1.5
      );
    })
    .toBe(true);
  await panel.getByRole('switch').click();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await page.getByRole('button', { name: 'Project owner' }).click();
  const owner = page.getByRole('dialog', { name: 'Owner' });
  await expectPerimeters(owner, 1);
  const width = (await owner.boundingBox())!.width;
  expect(width).toBeGreaterThanOrEqual(168);
  expect(width).toBeLessThan(272);
});
