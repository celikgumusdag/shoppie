import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 390, height: 740 },
    hasTouch: true,
    isMobile: true,
    // Only offline.spec.ts is about the offline copy; elsewhere it would hide requests.
    serviceWorkers: 'block',
    // Lets a locally installed Chromium stand in for the downloaded one.
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      // The tests fake the database; a request that slips through must not reach the real one.
      args: ['--host-resolver-rules=MAP *.supabase.co ~NOTFOUND'],
    },
  },
  webServer: {
    // Test what gets deployed: the production build.
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
});
