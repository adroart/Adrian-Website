import { defineConfig, devices } from '@playwright/test';

/** Version 2 screens (LAUNCH_FLAGS.artExperience). Run with `npm run test:v2`. */
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.v2.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5556',
    trace: 'on-first-retry',
    // Optional: a preinstalled Chromium, e.g. PW_CHROMIUM=/opt/pw-browsers/chromium in a container.
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  projects: [
    { name: 'Mobile Chrome', use: { ...devices['Pixel 5'], viewport: { width: 390, height: 844 } } },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'vite --port 5556 --strictPort',
    url: 'http://localhost:5556',
    env: { VITE_ART_EXPERIENCE: '1' },
    reuseExistingServer: !process.env.CI,
  },
});
