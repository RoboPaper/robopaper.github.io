import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testMatch: "**/home-navigation.spec.ts",
  projects: base.projects?.map((project) => ({
    ...project,
    use: {
      ...project.use,
      deviceScaleFactor: 1,
      viewport: { width: 1440, height: 1000 },
    },
  })),
  outputDir: "test-results-home",
  workers: 1,
  use: { ...base.use, viewport: { width: 1440, height: 1000 } },
  webServer: process.env.ROBOPAPER_BASE_URL
    ? undefined
    : {
        command: `${process.execPath} node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort`,
        url: "http://127.0.0.1:4173",
        reuseExistingServer: !process.env.CI,
      },
});
