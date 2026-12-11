import { defineConfig } from "@playwright/test";
import base from "./playwright.visual.config";
export default defineConfig({
  ...base,
  testMatch: "**/premium-glass.spec.ts",
  outputDir: "test-results-premium",
});
