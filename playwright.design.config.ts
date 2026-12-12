import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({
  ...base,
  testMatch: '**/design*.spec.ts',
  workers: 1,
  timeout: 90_000,
  webServer: undefined,
  use: { ...base.use, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
});
