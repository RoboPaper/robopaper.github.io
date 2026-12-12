import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { connectedPage } from './mock-github';

const pages = [
  { name: 'overview', route: '/#/' },
  { name: 'library', route: '/#/library' },
  { name: 'reader', route: '/#/reader/demo-1' },
] as const;
const sizes = [
  { name: '1920', width: 1920, height: 1080 },
  { name: '1280', width: 1280, height: 800 },
  { name: '390', width: 390, height: 844 },
] as const;

async function shot(page: Page, name: string) {
  const session = await page.context().newCDPSession(page);
  const { data } = await session.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  await writeFile(`docs/qa/v2/regression-${name}.png`, Buffer.from(data, 'base64'));
  await session.detach();
}

for (const theme of ['dark', 'light'] as const) {
  for (const size of sizes) {
    for (const item of pages) {
      test(`${theme} ${item.name} ${size.name}`, async ({ page }) => {
        test.setTimeout(60_000);
        await connectedPage(page);
        await page.addInitScript(value => localStorage.setItem('rp:theme', JSON.stringify(value)), theme);
        await page.setViewportSize({ width: size.width, height: size.height });
        await page.goto(item.route);
        if (item.name === 'reader') {
          await expect(page.locator('.v1-pdf-panel')).toBeVisible();
          await expect(page.locator('.v1-page-field')).toContainText('/ 5');
          await expect.poll(() => page.locator('embedpdf-viewer').evaluate(element => element.shadowRoot?.querySelectorAll('img').length ?? 0)).toBeGreaterThan(0);
        } else await page.waitForTimeout(500);
        await page.waitForTimeout(350);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${item.name} horizontal overflow`).toBe(size.width);
        if (item.name === 'overview' && size.width >= 1440) {
          expect(await page.evaluate(() => document.documentElement.scrollHeight), `${item.name} should fill the viewport`).toBeLessThanOrEqual(size.height);
        }
        if (size.width === 390) {
          await expect(page.locator('.v1-mobile-bar')).toBeVisible();
          await expect(page.locator('.v1-sidebar')).toBeHidden();
          if (item.name === 'reader') {
            await expect(page.locator('.v1-context-panel')).toBeHidden();
            await expect(page.locator('.v1-context-mobile-toggle')).toBeVisible();
            const tools = await page.locator('.v1-pdf-tools').evaluate(element => ({ scroll: element.scrollWidth, client: element.clientWidth }));
            expect(tools.scroll).toBeLessThanOrEqual(tools.client + 1);
          }
        } else {
          const sidebar = await page.locator('.v1-sidebar').evaluate(element => element.getBoundingClientRect().width);
          expect(sidebar).toBeGreaterThanOrEqual(280);
          expect(sidebar).toBeLessThanOrEqual(300);
        }
        await shot(page, `${theme}-${item.name}-${size.name}`);
      });
    }
  }
}
