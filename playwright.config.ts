// Browser tests: a real browser opens the built page, the same files people will get.
import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4173/tootee/';

// Showing the browser starts the whole Chromium. On Windows, that tries an empty Windows password in
// every new profile, and enough of those lock the account. CONTRIBUTING.md says more.
const showsBrowser = process.argv.some((word) => /^--(headed|debug|ui)/.test(word));
if (process.platform === 'win32' && (showsBrowser || process.env.PWDEBUG)) {
  throw new Error('Do not show the browser on Windows: it can lock your Windows account.');
}

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  // How many browsers run side by side: one for every four processors. With twice as many, a computer
  // with 32 took 30 seconds to start one, and that test failed. GitHub's small machine uses the default.
  workers: process.env.CI ? undefined : '25%',
  forbidOnly: !!process.env.CI,
  // No second chances: a test that only sometimes passes is a problem to fix.
  retries: 0,
  reporter: process.env.CI ? 'list' : [['list'], ['html', { open: 'never' }]],
  use: { ...devices['Desktop Chrome'], baseURL: url, trace: 'retain-on-failure' },
  // Always builds first, so an old build can never be tested by accident.
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url },
});
