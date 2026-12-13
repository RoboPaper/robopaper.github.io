import { test, expect } from '@playwright/test';
import { connectedPage } from './mock-github';

for (const width of [1024, 900, 768, 390]) {
  test(`responsive shell at ${width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await connectedPage(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/#/');
    await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
    await page.waitForTimeout(400);
    const overview = await page.evaluate(() => {
      const sidebar = document.querySelector<HTMLElement>('.v1-sidebar')!;
      const bar = document.querySelector<HTMLElement>('.v1-mobile-bar')!;
      const page = document.querySelector<HTMLElement>('.v1-page')!.getBoundingClientRect();
      return {
        sidebar: getComputedStyle(sidebar).display,
        bar: getComputedStyle(bar).display,
        page: { x: Math.round(page.x), width: Math.round(page.width) },
        scrollWidth: document.documentElement.scrollWidth,
        modules: [...document.querySelectorAll<HTMLElement>('.v1-rhythm, .v1-collections-card, .v1-recent-card, .v1-shortcuts')].map(card => Math.round(card.getBoundingClientRect().width)),
      };
    });
    expect(overview.scrollWidth).toBe(width);
    expect(overview.page.width).toBeLessThanOrEqual(width);
    if (width > 900) {
      expect(overview.sidebar).not.toBe('none');
      expect(overview.bar).toBe('none');
      expect(overview.page.x).toBeGreaterThanOrEqual(280);
    } else {
      expect(overview.sidebar).toBe('none');
      expect(overview.bar).toBe('flex');
      expect(overview.page.x).toBeLessThanOrEqual(20);
    }
    expect(overview.modules).toHaveLength(4);
    for (const moduleWidth of overview.modules) expect(moduleWidth).toBeGreaterThanOrEqual(300);

    if (width === 390) {
      await page.getByRole('button', { name: 'Open workspace navigation' }).click();
      const sheet = page.getByRole('dialog', { name: 'Workspace navigation' });
      await expect(sheet).toBeVisible();
      const sheetWidth = await sheet.evaluate(element => element.getBoundingClientRect().width);
      expect(sheetWidth).toBeLessThanOrEqual(320);
      await sheet.getByRole('link', { name: 'Library', exact: true }).click();
      await expect(sheet).toHaveCount(0);
      await expect(page.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
    }

    await page.goto('/#/library');
    await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(8);
    const library = await page.evaluate(() => {
      const table = document.querySelector<HTMLElement>('.v1-table-scroll')!;
      return { scrollWidth: table.scrollWidth, clientWidth: table.clientWidth, pageScroll: document.documentElement.scrollWidth };
    });
    expect(library.pageScroll).toBe(width);
    expect(library.scrollWidth).toBeGreaterThanOrEqual(library.clientWidth);

    await page.goto('/#/reader/demo-1');
    await expect(page.locator('embedpdf-viewer img[src]').first()).toBeVisible({ timeout: 60_000 });
    const reader = await page.evaluate(() => {
      const context = document.querySelector<HTMLElement>('.v1-context-panel')!;
      const toggle = document.querySelector<HTMLElement>('.v1-context-mobile-toggle')!;
      const tools = document.querySelector<HTMLElement>('.v1-pdf-tools')!;
      const stage = document.querySelector<HTMLElement>('.embedpdf-stage')!;
      return {
        context: getComputedStyle(context).display,
        toggle: getComputedStyle(toggle).display,
        stageHeight: stage.getBoundingClientRect().height,
        toolsOverflow: tools.scrollWidth - tools.clientWidth,
        pageScroll: document.documentElement.scrollWidth,
      };
    });
    expect(reader.pageScroll).toBe(width);
    expect(reader.stageHeight).toBeGreaterThan(200);
    expect(reader.toolsOverflow).toBeLessThanOrEqual(1);
    expect(reader.context).toBe('none');
    expect(reader.toggle).not.toBe('none');
  });
}
