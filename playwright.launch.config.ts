import { defineConfig, devices } from '@playwright/test';

/** The launch rehearsal: version 2 exactly as the public will see it (utils/v2/launch.ts, "live"). Run with `npm run test:launch`. */
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.launch.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5557',
    trace: 'on-first-retry',
    // Optional: a preinstalled Chromium, e.g. PW_CHROMIUM=/opt/pw-browsers/chromium in a container.
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  projects: [
    { name: 'Mobile Chrome', use: { ...devices['Pixel 5'], viewport: { width: 390, height: 844 } } },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'vite --port 5557 --strictPort',
    url: 'http://localhost:5557',
    env: { VITE_ART_EXPERIENCE: "live" },
    reuseExistingServer: !process.env.CI,
  },
});
