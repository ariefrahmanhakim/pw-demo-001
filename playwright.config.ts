import { defineConfig, devices } from '@playwright/test';

const headless = process.env.HEADLESS === 'false' ? false : true;
const selectedBrowser = process.env.BROWSER || 'chromium';
const workers = process.env.MAX_INSTANCES ? parseInt(process.env.MAX_INSTANCES) : 1;

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './src/test/resources/features',
  /* Run tests in files in parallel */
  fullyParallel: false,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : workers,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [
    ['html'],
    ['json', { outputFile: 'test-results/results.json' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('')`. */
    baseURL: process.env.BASE_URL || 'https://www.google.com',
    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  /* Configure projects for major browsers */
  projects: [
    selectedBrowser === 'chromium' || selectedBrowser === 'all' ? {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], headless },
    } : {},
    selectedBrowser === 'firefox' || selectedBrowser === 'all' ? {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'], headless },
    } : {},
    selectedBrowser === 'webkit' || selectedBrowser === 'all' ? {
      name: 'webkit',
      use: { ...devices['Desktop Safari'], headless },
    } : {},
  ].filter(p => Object.keys(p).length > 0),

  /* Run your local dev server before starting the tests */
  // webServer: {
  //   command: 'npm run start',
  //   url: 'http://localhost:3000',
  //   reuseExistingServer: !process.env.CI,
  // },
});
