import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('a calendar draft does not filter activity, and the chosen chart observation owns the timeline', async ({
  page,
}) => {
  await page.goto('/#/components/data');
  const section = page.getByRole('region', { name: 'Project activity', exact: true });
  const range = section.getByRole('button', { name: /^Activity dates/ });
  const chart = section.getByRole('slider', { name: 'Daily events' });
  const date = section.locator('h3 time');
  await expect(chart).toHaveAttribute('aria-valuemax', '7');
  const today = await date.getAttribute('datetime');
  expect(today).toBeTruthy();
  await chart.press('Home');
  await expect(date).toHaveAttribute('datetime', today!);
  await chart.press('Enter');
  await expect(date).not.toHaveAttribute('datetime', today!);
  await expect(section.getByRole('list', { name: 'Events on this day' }).getByRole('listitem')).toHaveCount(
    3,
  );
  // The fourth observation in the sample is an explicit zero, not missing data.
  for (let step = 0; step < 3; step++) await chart.press('ArrowRight');
  await expect(chart).toHaveAttribute('aria-valuenow', '4');
  await chart.press('Space');
  await expect(section.getByText('No activity on this day.', { exact: true })).toBeVisible();
  await range.click();
  const dialog = page.getByRole('dialog', { name: 'Activity dates' });
  await dialog.getByRole('button', { name: 'Last 30 days' }).click();
  await expect(chart).toHaveAttribute('aria-valuemax', '7');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(chart).toHaveAttribute('aria-valuemax', '7');
  await range.click();
  await dialog.getByRole('button', { name: 'Last 30 days' }).click();
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(chart).toHaveAttribute('aria-valuemax', '30');
  await range.click();
  await dialog.getByRole('button', { name: 'Today', exact: true }).click();
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(section.getByRole('button', { name: /^Daily events:/ })).toBeVisible();
  await expect(date).toHaveAttribute('datetime', today!);
  await expect(section.getByRole('list', { name: 'Events on this day' }).getByRole('listitem')).toHaveCount(
    4,
  );
  expect(await page.pageErrors()).toEqual([]);
});

test('the activity workspace fits a narrow dark screen and keeps the date through a language change', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('/#/components/data');
  const date = page.locator('.activity-events h3 time');
  const chart = page.getByRole('slider', { name: 'Daily events' });
  await chart.press('Home');
  await chart.press('Enter');
  const chosen = await date.getAttribute('datetime');
  await page.getByRole('button', { name: '简体中文' }).click();
  await expect(date).toHaveAttribute('datetime', chosen!);
  await expect(page.getByRole('heading', { name: '项目动态', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^动态日期范围/ }).click();
  await expect(page.getByRole('button', { name: '近 7 天', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const report = await new AxeBuilder({ page }).include('.activity-example').analyze();
  expect(report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  expect(await page.pageErrors()).toEqual([]);
});
