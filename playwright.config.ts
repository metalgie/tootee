// Browser tests: a real browser opens the built page, the same files people will get.
import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4173/tootee/';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // No second chances: a test that only sometimes passes is a problem to fix.
  retries: 0,
  reporter: process.env.CI ? 'list' : [['list'], ['html', { open: 'never' }]],
  use: { ...devices['Desktop Chrome'], baseURL: url, trace: 'retain-on-failure' },
  // Always builds first, so an old build can never be tested by accident.
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url },
});
