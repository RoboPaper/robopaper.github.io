import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.ROBOPAPER_BASE_URL ?? 'http://127.0.0.1:4173';
const edgeExecutable = process.env.ROBOPAPER_EDGE_EXECUTABLE;
export default defineConfig({
  testDir: './tests',
  testMatch: process.env.ROBOPAPER_LIVE ? '**/live.spec.ts' : process.env.ROBOPAPER_SPATIAL_BENCH ? '**/spatial-bench.spec.ts' : ['**/ui.spec.ts','**/home-navigation.spec.ts'],
  timeout: process.env.ROBOPAPER_LIVE ? 300_000 : 35_000,
  fullyParallel: false,
  workers: process.env.ROBOPAPER_LIVE ? 1 : 2,
  use: { baseURL, actionTimeout: 30_000, deviceScaleFactor: 1, viewport: { width: 1440, height: 1000 } },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: process.env.ROBOPAPER_CHROME ? 'chrome' : undefined } },
    ...(!process.env.ROBOPAPER_LIVE ? [{ name: 'webkit', use: devices['Desktop Safari'] }] : []),
    ...(process.env.ROBOPAPER_FIREFOX ? [{name:'firefox',use:devices['Desktop Firefox']}] : []),
    ...(!process.env.ROBOPAPER_LIVE && (edgeExecutable || process.env.ROBOPAPER_EDGE)
      ? [{ name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge', launchOptions: { executablePath: edgeExecutable } } }]
      : []),
  ],
  webServer: process.env.ROBOPAPER_BASE_URL ? undefined : {
    command: 'pnpm preview --port 4173 --strictPort',
    url: baseURL, reuseExistingServer: !process.env.CI,
  },
});
