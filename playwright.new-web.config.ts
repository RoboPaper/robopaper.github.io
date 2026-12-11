import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results-new-web",
  testMatch: "new-web.spec.ts",
  timeout: 60000,
  workers: 1,
  use: {
    actionTimeout: 10000,
    baseURL: process.env.ROBOPAPER_NEW_WEB_URL ?? "http://127.0.0.1:4180",
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        deviceScaleFactor: 1,
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: "webkit",
      use: {
        ...devices["Desktop Safari"],
        deviceScaleFactor: 1,
        viewport: { width: 1440, height: 1000 },
      },
    },
    ...(process.env.ROBOPAPER_FIREFOX
      ? [
          {
            name: "firefox",
            use: {
              ...devices["Desktop Firefox"],
              deviceScaleFactor: 1,
              viewport: { width: 1440, height: 1000 },
            },
          },
        ]
      : []),
  ],
  webServer: process.env.ROBOPAPER_NEW_WEB_URL
    ? undefined
    : {
        command: `${process.execPath} node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4180 --strictPort`,
        url: "http://127.0.0.1:4180/new-web/",
        reuseExistingServer: !process.env.CI,
      },
});
