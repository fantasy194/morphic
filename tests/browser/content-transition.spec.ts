import { expect, test, type Page } from '@playwright/test';

async function load(page: Page) {
  const path = `${process.cwd().replace(/\\/g, '/')}/tests/browser/content-transition.fixture.html`;
  await page.goto(`/@fs/${path}`);
  await expect(page.getByTestId('draft')).toBeVisible();
}

test('accepted view changes preserve input, focus, scroll, geometry and popup stacking', async ({ page }) => {
  await load(page);
  const surface = page.getByTestId('surface');
  const draft = page.getByTestId('draft');
  const scroll = page.getByTestId('scroll');
  const popup = page.getByTestId('popup');
  const fixed = page.getByTestId('fixed');
  const cue = surface.locator('.mp-content-transition__cue');
  await expect(cue).toHaveCSS('opacity', '0');
  await draft.fill('A retained edit');
  await draft.evaluate((input: HTMLInputElement) => {
    input.setSelectionRange(2, 8);
    input.dataset.preserved = 'yes';
  });
  await scroll.evaluate((element) => {
    element.scrollTop = 120;
  });
  const surfaceBefore = await surface.boundingBox();
  const popupBefore = await popup.boundingBox();
  const fixedBefore = await fixed.boundingBox();
  const belowBefore = await page.getByTestId('below').boundingBox();
  await page
    .getByRole('button', { name: 'Reject request' })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByTestId('requests')).toHaveText('1');
  await expect(cue).toHaveCSS('opacity', '0');
  await page.getByRole('button', { name: 'View B' }).evaluate((button: HTMLButtonElement) => button.click());
  await expect(cue).toHaveAttribute('data-direction', 'forward');
  await expect(draft).toBeFocused();
  await expect(draft).toHaveValue('A retained edit');
  expect(
    await draft.evaluate((input: HTMLInputElement) => [
      input.selectionStart,
      input.selectionEnd,
      input.dataset.preserved,
    ]),
  ).toEqual([2, 8, 'yes']);
  expect(await scroll.evaluate((element) => element.scrollTop)).toBe(120);
  expect(await surface.boundingBox()).toEqual(surfaceBefore);
  expect(await popup.boundingBox()).toEqual(popupBefore);
  expect(await fixed.boundingBox()).toEqual(fixedBefore);
  expect(await page.getByTestId('below').boundingBox()).toEqual(belowBefore);
  expect(await popup.evaluate((element) => element.offsetParent?.getAttribute('data-testid'))).toBe('host');
  expect(
    await popup.evaluate((element) => {
      const r = element.getBoundingClientRect();
      return document.elementFromPoint(r.left + 5, r.top + 5) === element;
    }),
  ).toBe(true);
  await expect(surface).toHaveCSS('position', 'static');
  await expect(surface).toHaveCSS('transform', 'none');
  await expect(surface).toHaveCSS('opacity', '1');
});

test('rapid reversal keeps its position and RTL reverses the physical direction', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await load(page);
  await page.clock.pauseAt(new Date('2026-01-01T00:00:05Z'));
  await page.getByRole('button', { name: 'Toggle RTL' }).click();
  const cue = page.locator('.mp-content-transition__cue');
  await page.getByRole('button', { name: 'View B' }).click();
  await expect(cue).toHaveAttribute('data-direction', 'forward');
  await page.clock.runFor(80);
  const before = Number.parseFloat(
    await cue.evaluate((element: HTMLElement) => element.style.getPropertyValue('--mp-content-x')),
  );
  const translateX = await cue.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).m41);
  expect(translateX).toBeLessThan(0);
  await page.getByRole('button', { name: 'View A' }).click();
  await expect(cue).toHaveAttribute('data-direction', 'backward');
  const after = Number.parseFloat(
    await cue.evaluate((element: HTMLElement) => element.style.getPropertyValue('--mp-content-x')),
  );
  expect(Math.abs(after - before)).toBeLessThan(0.001);
  await page.clock.runFor(300);
  const reversed = Number.parseFloat(
    await cue.evaluate((element: HTMLElement) => element.style.getPropertyValue('--mp-content-x')),
  );
  expect(reversed).toBeLessThan(before);
  await page.clock.runFor(2000);
  await expect(cue).toHaveCSS('opacity', '0');
});

test('system and provider reduced motion stop the cue immediately', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await load(page);
  const cue = page.locator('.mp-content-transition__cue');
  await page.getByRole('button', { name: 'View B' }).click();
  await expect(cue).toHaveCSS('opacity', '0');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'View A' }).click();
  await expect(cue).toHaveAttribute('data-direction', 'backward');
  await page.getByRole('button', { name: 'Toggle reduced' }).click();
  await expect(cue).toHaveCSS('opacity', '0');
});

test('ordering alone does not trigger a cue and missing order is neutral', async ({ page }) => {
  await load(page);
  const cue = page.locator('.mp-content-transition__cue');
  await page.getByRole('button', { name: 'Toggle order' }).click();
  await expect(cue).toHaveCSS('opacity', '0');
  await page.getByRole('button', { name: 'View B' }).click();
  await expect(cue).toHaveAttribute('data-direction', 'backward');
  await page.getByRole('button', { name: 'View C' }).click();
  await expect(cue).toHaveAttribute('data-direction', 'none');
});

test('bilingual tabs example keeps its mounted draft and scroll viewport', async ({ page }) => {
  const path = `${process.cwd().replace(/\\/g, '/')}/tests/browser/content-example.fixture.html`;
  await page.setViewportSize({ width: 320, height: 700 });
  for (const zh of [false, true]) {
    await page.goto(`/@fs/${path}?locale=${zh ? 'zh' : 'en'}`);
    await page.evaluate((dark) => {
      document.documentElement.dataset.mpTheme = dark ? 'dark' : 'light';
    }, zh);
    const draft = page.getByRole('textbox', { name: zh ? '草稿' : 'Draft' });
    await draft.fill('An edit');
    const tabs = page.getByRole('tablist', { name: zh ? '工作视图' : 'Work views' });
    await tabs.getByRole('tab', { name: zh ? '动态' : 'Activity' }).click();
    const activity = page.getByRole('region', { name: zh ? '动态内容' : 'Activity content' });
    await activity.evaluate((element) => {
      element.scrollTop = 30;
    });
    const scroll = await activity.evaluate((element) => element.scrollTop);
    await tabs.getByRole('tab', { name: zh ? '笔记' : 'Notes' }).click();
    await expect(draft).toHaveValue('An edit');
    await tabs.getByRole('tab', { name: zh ? '动态' : 'Activity' }).click();
    expect(await activity.evaluate((element) => element.scrollTop)).toBe(scroll);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
