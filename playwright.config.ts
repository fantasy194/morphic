import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5183';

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
    command: 'npm run dev -- --port 5183',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
