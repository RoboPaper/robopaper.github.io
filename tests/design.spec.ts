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
  await writeFile(`docs/qa/v1/${name}.png`, Buffer.from(data, 'base64'));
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
    return { x: box.x, y: box.y, width: box.width, height: box.height, alpha, opacity: style.opacity };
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
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

      await expect(page.locator('header[role="banner"]')).toHaveCount(0);
      await expect(page.locator('.v1-sidebar')).toBeVisible();

      const sidebar = await sidebarMetrics(page);
      expect(sidebar.width).toBeGreaterThanOrEqual(280);
      expect(sidebar.width).toBeLessThanOrEqual(300);
      expect(sidebar.x).toBeLessThanOrEqual(32);
      expect(sidebar.y).toBeLessThanOrEqual(32);
      expect(sidebar.alpha).toBeLessThan(0.6);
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
          const cards = await page.locator('.v1-overview-grid .v1-card').evaluateAll(elements => elements.map(element => {
            const box = element.getBoundingClientRect();
            return { label: element.getAttribute('aria-label'), x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height), bottom: Math.round(box.bottom) };
          }));
          expect(cards.map(card => card.label)).toEqual(['Continue reading', 'Reading rhythm', 'Research collections', 'Recently added', 'Index', 'Research links']);
          const now = cards[0], rhythm = cards[1], collections = cards[2], recent = cards[3], index = cards[4], research = cards[5];
          expect(now.width).toBe(recent.width);
          expect(rhythm.width).toBe(collections.width);
          expect(index.width).toBe(research.width);
          expect(index.width + research.width + 18).toBe(collections.width);
          expect(now.width).toBeGreaterThan(rhythm.width);
          expect(now.y).toBe(rhythm.y);
          expect(recent.y).toBe(collections.y);
          expect(recent.bottom).toBe(index.bottom);
          expect(recent.bottom).toBe(research.bottom);
          expect(now.height).toBeGreaterThanOrEqual(280);
          expect(recent.height).toBeGreaterThanOrEqual(400);
          expect(recent.height).toBeGreaterThan(now.height);
          await expect(page.locator('.v1-recent-row')).toHaveCount(5);
          await expect(page.locator('.v1-collection-row')).toHaveCount(5);
          await expect(page.locator('.v1-research-link')).toHaveCount(4);
          await expect(page.locator('.v1-research-links-card .v1-card-label svg')).toHaveCount(1);
          const fill = await page.evaluate(() => ({ page: document.querySelector('.v1-overview')!.getBoundingClientRect().bottom, vh: innerHeight, scroll: document.documentElement.scrollHeight }));
          expect(fill.page).toBeLessThanOrEqual(fill.vh);
          expect(fill.scroll).toBe(fill.vh);
          const material = await page.locator('.v1-overview-grid .v1-card').first().evaluate(element => {
            const style = getComputedStyle(element);
            return { background: style.backgroundColor, border: style.borderColor, radius: style.borderRadius, filter: style.backdropFilter };
          });
          expect(material.background).toBe(theme === 'light' ? 'rgba(247, 245, 239, 0.64)' : 'rgba(13, 17, 20, 0.56)');
          expect(material.border).toBe(theme === 'light' ? 'rgba(255, 255, 255, 0.62)' : 'rgba(255, 255, 255, 0.3)');
          expect(material.radius).toBe('24px');
          expect(material.filter).toContain('blur(24px)');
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

test('keeps the original light glass theme across reload and routes', async ({ page }) => {
  await connectedPage(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    localStorage.setItem('rp:theme', JSON.stringify('light'));
    document.documentElement.classList.add('dark');
  });
  await page.goto('/#/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).toHaveClass(/light/);
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  const card = page.locator('.v1-overview-grid .v1-card').first();
  await expect(card).toBeVisible();
  await expect(card).toHaveCSS('background-color', 'rgba(247, 245, 239, 0.64)');
  await expect(card).toHaveCSS('border-radius', '24px');
  await expect(card).toHaveCSS('backdrop-filter', /blur\(24px\)/);

  await page.goto('/#/library');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.goto('/#/');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.v1-overview-grid .v1-card').first()).toHaveCSS('background-color', 'rgba(247, 245, 239, 0.64)');
});

test('keeps the Overview heading above the fixed photograph in Light Mode', async ({ page }) => {
  await connectedPage(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem('rp:theme', JSON.stringify('light')));
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Overview', level: 1 })).toBeVisible();
  await expect(page.getByText('A quiet research workspace for the papers, collections and threads you are following.', { exact: true })).toBeVisible();
  const layers = await page.evaluate(() => {
    const workspace = getComputedStyle(document.querySelector('.v1-workspace')!);
    const background = getComputedStyle(document.querySelector('.app-background')!);
    const title = getComputedStyle(document.querySelector('.v1-page-title')!);
    return { workspacePosition: workspace.position, workspaceZ: workspace.zIndex, backgroundZ: background.zIndex, titleColor: title.color };
  });
  expect(layers).toEqual({ workspacePosition: 'relative', workspaceZ: '1', backgroundZ: '0', titleColor: 'rgb(41, 45, 48)' });
  await page.goto('/#/library');
  await expect(page.getByRole('heading', { name: 'Library', level: 1 })).toBeVisible();
  await page.goto('/#/settings/appearance');
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
});
