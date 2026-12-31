import { defineConfig, devices } from '@playwright/test';

// Browser smoke flows that pin down today's behaviour before the state libraries are replaced.
// The dev server must already run on port 3100 with `migration/seed.mjs` applied:
//   node node_modules/@playwright/test/cli.js test -c migration/smoke/playwright.config.ts
export default defineConfig({
  testDir: '.',
  outputDir: '../../node_modules/.cache/smoke-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // The dev server compiles a route the first time it is opened.
  timeout: 240_000,
  expect: { timeout: 45_000 },
  reporter: [['list']],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:3100',
    testIdAttribute: 'data-test',
    actionTimeout: 45_000,
    navigationTimeout: 120_000,
    locale: 'en-US',
    timezoneId: 'Europe/Sofia',
    colorScheme: 'light',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'smoke',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } },
    },
  ],
});
