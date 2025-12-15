// playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',

  // run tests serially within a worker (safer for admin dashboards)
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,

  // Use a single worker locally to avoid duplicate runs / flakiness.
  workers: process.env.CI ? 1 : 1,

  // Configure multiple reporters:
  // - 'html' gives the Playwright HTML report
  // - 'list' keeps a concise console output during runs
  // - 'allure-playwright' writes allure-results for Allure CLI
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['allure-playwright', { outputFolder: 'allure-results' }]
  ],

  timeout: 60 * 1000, // max time for a test
  expect: {
    timeout: 10 * 1000, // expect() timeout
  },

  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    // helpful defaults for local debugging; CI will still use headless=true if you set CI env
    headless: process.env.CI ? true : false,
    ignoreHTTPSErrors: true,
    // storageState: process.env.AUTH_STATE || '.auth/state.json',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  webServer: {
    command: 'npm start',     // <-- Correct for EverShop
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120000,
  },
});

