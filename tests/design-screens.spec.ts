import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { connectedPage } from './mock-github';

const sizes = [
  { name: '1280x800', width: 1280, height: 800 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '2560x1440', width: 2560, height: 1440 },
] as const;
const routes = [
  { name: 'overview', route: '/#/' },
  { name: 'library', route: '/#/library' },
  { name: 'reader', route: '/#/reader/demo-1' },
  { name: 'settings', route: '/#/settings' },
] as const;

async function prepare(page: Page, theme: 'light' | 'dark') {
  await page.goto('/#/');
  await page.evaluate(value => localStorage.setItem('rp:theme', JSON.stringify(value)), theme);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

for (const theme of ['light', 'dark'] as const) {
  for (const size of sizes) {
    for (const item of routes) {
      test(`${theme} ${item.name} at ${size.name}`, async ({ page }) => {
        test.setTimeout(90_000);
        await connectedPage(page);
        await page.setViewportSize({ width: size.width, height: size.height });
        await prepare(page, theme);
        await page.goto(item.route);
        if (item.name === 'reader') {
          await expect(page.locator('.v1-pdf-panel')).toBeVisible();
          await expect(page.locator('embedpdf-viewer img[src]').first()).toBeVisible({ timeout: 60_000 });
          await expect(page.locator('.v1-page-field')).toContainText('/ 5', { timeout: 15_000 });
        } else {
          await page.waitForTimeout(500);
        }
        await page.screenshot({ path: `docs/qa/minimal/after/${theme}/${item.name}-${size.name}.png`, animations: 'disabled', caret: 'hide' });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width);
      });
    }
  }
}

for (const theme of ['light', 'dark'] as const) {
  for (const size of sizes.filter(item => item.width >= 1440)) {
    test(`${theme} reader split at ${size.name}`, async ({ page }) => {
      test.setTimeout(90_000);
      await connectedPage(page);
      await page.setViewportSize({ width: size.width, height: size.height });
      await prepare(page, theme);
      await page.goto('/#/reader/demo-1');
      await expect(page.locator('embedpdf-viewer img[src]').first()).toBeVisible({ timeout: 60_000 });
      const split = page.getByRole('switch', { name: 'Split view' });
      await expect(split).toBeEnabled();
      await split.click();
      await expect(page.locator('.v1-split-pane')).toHaveCount(2);
      await page.waitForTimeout(700);
      mkdirSync(`docs/qa/minimal/after/${theme}`, { recursive: true });
      await page.screenshot({ path: `docs/qa/minimal/after/${theme}/reader-split-${size.name}.png`, animations: 'disabled', caret: 'hide' });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width);
    });
  }
}
