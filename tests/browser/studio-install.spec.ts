import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const metadata = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
  repository: string;
  version: string;
};

test('playlist installation pins the GitHub release and explains the two source files', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto('/#/showcase/studio');
  const tabs = page.getByRole('radiogroup', { name: 'Source files' });
  await tabs.getByRole('radio', { name: 'Install', exact: true }).click();
  const install = page.getByRole('region', { name: 'Install source' });
  await expect(install.getByLabel('Terminal code')).toHaveText(
    `npm install git+https://github.com/${metadata.repository.replace(/^github:/, '')}.git#v${metadata.version}`,
  );
  await expect(install.getByLabel('Styles code')).toHaveText("import '@fantasy194/morphic/styles.css';");
  await expect(install).toContainText('Example.tsx and Preview.tsx in the same folder');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await tabs.getByRole('radio', { name: 'Example.tsx' }).click();
  await expect(page.getByLabel('Example.tsx code')).toContainText("from '@fantasy194/morphic'");
  await tabs.getByRole('radio', { name: 'Settings' }).click();
  await expect(page.getByLabel('Preview.tsx code')).toContainText("import Example from './Example'");
});

test('other studio examples retain their shadcn source installation', async ({ page }) => {
  await page.goto('/#/showcase/studio/InputGroup');
  await page.getByRole('radiogroup', { name: 'Source files' }).getByRole('radio', { name: 'Install' }).click();
  const install = page.getByRole('region', { name: 'Install source' });
  await expect(install.getByLabel('Terminal code')).toContainText('npx shadcn@');
  await expect(install.getByLabel('Terminal code')).toContainText('/r/input-group.json');
  await expect(install.getByLabel('TSX code')).toContainText('@/components/ui/morphic/input-group');
});

test('external motion restrictions stay effective without being copied as preview preferences', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => localStorage.setItem('morphic-reduce', 'true'));
  await page.goto('/#/showcase/studio');
  const scope = page.getByRole('region', { name: 'Live preview' });
  const setting = page.getByRole('complementary', { name: 'Preview settings' }).getByRole('switch', { name: 'Reduce motion' });
  await expect(scope).toHaveAttribute('data-mp-feedback-reduced', '');
  await expect(setting).toBeEnabled();
  await expect(setting).not.toBeChecked();
  await expect(setting).toHaveAccessibleDescription(/page or system.*copied settings and links exclude external preferences/i);
  await expect(page.getByLabel('Preview.tsx code')).toContainText('reducedMotion: false');

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          (window as Window & { copiedStudioLink?: string }).copiedStudioLink = text;
        },
      },
    });
  });
  await page.getByRole('button', { name: 'Copy preview link' }).click();
  let copied = await page.evaluate(() => (window as Window & { copiedStudioLink?: string }).copiedStudioLink);
  expect(copied).not.toContain('motion=reduce');

  await setting.click();
  await expect(setting).toBeChecked();
  await expect(scope).toHaveAttribute('data-mp-feedback-reduced', '');
  await expect(page.getByLabel('Preview.tsx code')).toContainText('reducedMotion: true');
  await page.getByRole('button', { name: 'Copy preview link' }).click();
  copied = await page.evaluate(() => (window as Window & { copiedStudioLink?: string }).copiedStudioLink);
  expect(copied).toContain('motion=reduce');

  await setting.click();
  await expect(scope).toHaveAttribute('data-mp-feedback-reduced', '');
  await expect(page.getByLabel('Preview.tsx code')).toContainText('reducedMotion: false');
});
