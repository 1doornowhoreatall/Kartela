import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'https://kartela.al';

// The core-journey specs live in their own directories and need the API
// login performed by the 'setup' project; the public smoke specs keep their
// original behaviour and must not pick those up.
const journeyDirs = [/setup[\\/]/, /journeys[\\/]/];

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Public entry + API health smoke checks (unchanged).
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: journeyDirs },
    { name: 'mobile-chrome', use: { ...devices['Pixel 5'] }, testIgnore: journeyDirs },
    // Auth setup: API login as the seeded clinic owner -> storageState file.
    { name: 'setup', testMatch: /setup[\\/].*\.setup\.ts/ },
    // Core clinical journeys (register/login -> patient -> booking -> SOAP ->
    // invoice). Longer timeout: the Next.js dev server compiles routes on
    // first visit when running against a local stack.
    {
      name: 'journeys',
      testMatch: /journeys[\\/].*\.spec\.ts/,
      dependencies: ['setup'],
      timeout: 120_000,
      use: { ...devices['Desktop Chrome'], storageState: 'tests/e2e/.auth/clinic-owner.json' },
    },
  ],
});
