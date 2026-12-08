import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.UPLOAD_TEST_PORT ?? 4399);

export default defineConfig({
  testDir: 'tests/browser',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'list' : 'line',
  use: { baseURL: `http://127.0.0.1:${port}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npx tsx tests/browser/siteServer.ts',
    url: `http://127.0.0.1:${port}/about`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
