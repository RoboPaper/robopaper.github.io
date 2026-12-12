import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { connectedPage } from './mock-github';

const pages = [
  { name: 'overview', route: '/#/', heading: 'Overview' },
  { name: 'library', route: '/#/library', heading: 'Library' },
  { name: 'reader', route: '/#/reader/demo-1' },
] as const;

async function shot(page: Page, name: string) {
  const session = await page.context().newCDPSession(page);
  const { data } = await session.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  await writeFile(`docs/qa/v2/regression-${name}.png`, Buffer.from(data, 'base64'));
  await session.detach();
}

async function prepare(page: Page, theme: 'dark' | 'light', route: string) {
  await connectedPage(page);
  await page.addInitScript(value => localStorage.setItem('rp:theme', JSON.stringify(value)), theme);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(route);
}

async function sidebarMetrics(page: Page) {
  return page.locator('.v1-sidebar').evaluate(element => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const alpha = Number(style.backgroundColor.match(/[\d.]+\)$/)?.[0]?.replace(')', '') ?? 1);
    return { x: box.x, y: box.y, width: box.width, height: box.height, alpha, opacity: style.opacity, filter: style.backdropFilter };
  });
}

for (const theme of ['dark', 'light'] as const) {
  for (const item of pages) {
    test(`${theme} ${item.name} 1440 design`, async ({ page }) => {
      test.setTimeout(60_000);
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
      await prepare(page, theme, item.route);

      await expect(page.locator('header[role="banner"]')).toHaveCount(0);
      await expect(page.locator('.v1-sidebar')).toBeVisible();

      const sidebar = await sidebarMetrics(page);
      expect(sidebar.width).toBeGreaterThanOrEqual(280);
      expect(sidebar.width).toBeLessThanOrEqual(300);
      expect(sidebar.x).toBeLessThanOrEqual(32);
      expect(sidebar.y).toBeLessThanOrEqual(32);
      expect(sidebar.alpha).toBeGreaterThanOrEqual(0.7);
      expect(sidebar.alpha).toBeLessThan(0.95);
      expect(sidebar.filter).toContain('blur');
      expect(sidebar.opacity).toBe('1');

      if (item.name === 'reader') {
        await expect(page.locator('.v1-breadcrumb')).toContainText('Reading view');
        await expect(page.locator('.reader-tabs-row')).toHaveCount(0);
        await expect(page.locator('.v1-context-panel')).toBeVisible();
        await expect(page.locator('.v1-pdf-panel')).toBeVisible();
        await expect(page.locator('.v1-page-field')).toContainText('/ 5');
        await expect(page.locator('.v1-outline-item').first()).toBeVisible();
        await expect(page.locator('.v1-context-section')).toHaveCount(6);
        await expect(page.getByRole('button', { name: 'Previous page' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Next page' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Zoom out' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Fit page' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Fit width' })).toBeVisible();
        await expect(page.getByRole('button', { name: /Bookmark page|Remove bookmark/ })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Download PDF' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Fullscreen' })).toBeVisible();
        await expect.poll(() => page.locator('embedpdf-viewer').evaluate(element => element.shadowRoot?.querySelectorAll('img').length ?? 0)).toBeGreaterThan(0);
        const geometry = await page.evaluate(() => {
          const rect = (selector: string) => {
            const element = document.querySelector(selector)!;
            const box = element.getBoundingClientRect();
            return { top: box.top, bottom: box.bottom, width: box.width, left: box.left };
          };
          return { pdf: rect('.v1-pdf-panel'), context: rect('.v1-context-panel'), toolbar: rect('.v1-pdf-toolbar'), breadcrumb: rect('.v1-breadcrumb') };
        });
        expect(Math.abs(geometry.pdf.top - geometry.context.top)).toBeLessThanOrEqual(1);
        expect(Math.abs(geometry.pdf.bottom - geometry.context.bottom)).toBeLessThanOrEqual(1);
        const ratio = geometry.pdf.width / (geometry.pdf.width + geometry.context.width);
        expect(ratio).toBeGreaterThanOrEqual(0.65);
        expect(ratio).toBeLessThanOrEqual(0.74);
        expect(geometry.breadcrumb.top).toBeLessThan(80);
      } else {
        await expect(page.getByRole('heading', { name: item.heading, level: 1 })).toBeVisible();
        const alignment = await page.evaluate(() => {
          const top = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().top;
          return { heading: top('.v1-page-heading-main'), actions: top('.v1-page-actions') };
        });
        expect(Math.abs(alignment.heading - alignment.actions)).toBeLessThanOrEqual(2);
        if (item.name === 'overview') {
          const cards = await page.locator('.v1-overview-grid .v1-card').evaluateAll(nodes => nodes.map(card => {
            const box = card.getBoundingClientRect();
            return { label: card.getAttribute('aria-label'), width: Math.round(box.width), height: Math.round(box.height), top: Math.round(box.top), bottom: Math.round(box.bottom) };
          }));
          expect(cards).toHaveLength(5);
          const byLabel = (label: string) => cards.find(card => card.label === label)!;
          const now = byLabel('Now reading');
          const rhythm = byLabel('Reading rhythm');
          const recent = byLabel('Recently added');
          const collections = byLabel('Research collections');
          const inbox = byLabel('Inbox and research links');
          expect(now.height).toBeGreaterThanOrEqual(250);
          expect(now.height).toBeLessThanOrEqual(310);
          expect(now.height).toBe(rhythm.height);
          expect(recent.height).toBeGreaterThanOrEqual(420);
          expect(recent.height).toBeLessThanOrEqual(500);
          expect(now.width).toBe(recent.width);
          expect(now.width).toBeGreaterThan(rhythm.width);
          expect(recent.height).toBeGreaterThan(collections.height + inbox.height);
          expect(Math.abs(recent.bottom - inbox.bottom)).toBeLessThanOrEqual(2);
          expect(collections.height).toBeGreaterThanOrEqual(190);
          expect(inbox.height).toBeGreaterThanOrEqual(180);
          const fill = await page.evaluate(() => ({ page: document.querySelector('.v1-overview')!.getBoundingClientRect().bottom, vh: innerHeight, scroll: document.documentElement.scrollHeight }));
          expect(fill.page).toBeLessThanOrEqual(fill.vh);
          expect(fill.scroll).toBe(fill.vh);
          await expect(page.locator('.v1-scene-photo')).toHaveCSS('filter', 'none');
          await expect(page.locator('.v1-scene-grade, .v1-scene-vignette')).toHaveCount(0);
        } else {
          for (const header of ['Paper', 'Year', 'Status', 'Collection']) await expect(page.getByRole('columnheader', { name: header })).toBeVisible();
          await expect(page.getByText('Total Papers', { exact: true })).toBeVisible();
          await expect(page.getByText('Read', { exact: true }).first()).toBeVisible();
          await expect(page.getByText('In Progress', { exact: true })).toBeVisible();
          await expect(page.getByText('To Read', { exact: true })).toBeVisible();
        }
      }

      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1440);
      await shot(page, `${theme}-${item.name}-1440`);
      expect(errors, errors.join('\n')).toEqual([]);
    });
  }
}
