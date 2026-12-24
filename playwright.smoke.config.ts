import { defineConfig } from '@playwright/test';
import base from './playwright.config';
import { V2_LAUNCHED } from './utils/v2/launch';

// defineConfig appends webServer definitions. Remove the development server so
// this lane starts and uses only the production preview it owns.
const { webServer: _developmentServer, ...shared } = base;

// Deliberately separate from the development suite: no flag mutation, no Vite
// source imports in the browser, and never reuse a potentially stale dev server.
export default defineConfig(shared, {
  // The two specs walk the old piece page. Once version 2 is the site, the launch
  // rehearsal walks the same journey (piece, size, card, request) on its pages.
  testMatch: ['production.smoke.ts', ...(V2_LAUNCHED ? ['launch-rehearsal.launch.ts'] : ['purchase-inquiry.spec.ts', 'configurator-integration.spec.ts'])],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  metadata: { localOnly: true },
  globalTimeout: V2_LAUNCHED ? 420_000 : 180_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:5566',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run build && npx vite preview --host 127.0.0.1 --port 5566 --strictPort',
    url: 'http://127.0.0.1:5566',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
