import { defineConfig } from '@playwright/test';

const port = Number(process.env.MORPHIC_TEST_PORT ?? 5183);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid MORPHIC_TEST_PORT');
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests/browser',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 3,
  use: {
    baseURL,
    locale: 'en-US',
    colorScheme: 'light',
    trace: 'retain-on-failure',
    viewport: { width: 1280, height: 850 },
  },
  webServer: {
    command: `npm run dev -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
