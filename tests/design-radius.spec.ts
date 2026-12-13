import { test, expect } from '@playwright/test';
import { connectedPage } from './mock-github';

test('uses one restrained radius scale across shell, cards, tables and reader', async ({ page }) => {
  test.setTimeout(60_000);
  await connectedPage(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/');
  await page.waitForTimeout(600);

  const tokens = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return ['xs', 'sm', 'md', 'lg', 'xl'].map(name => root.getPropertyValue(`--radius-${name}`).trim());
  });
  expect(tokens).toEqual(['6px', '8px', '10px', '12px', '14px']);

  const overview = await page.evaluate(() => {
    const radius = (selector: string) => getComputedStyle(document.querySelector(selector)!).borderRadius;
    const card = document.querySelector('.v1-card')!.getBoundingClientRect();
    const next = document.querySelectorAll('.v1-card')[1].getBoundingClientRect();
    return {
      card: radius('.v1-card'), nav: radius('.v1-nav-item'), action: radius('.primary-action'),
      cardTop: card.top, cardBottom: card.bottom, nextTop: next.top, nextBottom: next.bottom,
      rows: [...document.querySelectorAll('.v1-recent-row')].length,
    };
  });
  expect(overview.card).toBe('12px');
  expect(overview.nav).toBe('8px');
  expect(overview.action).toBe('8px');
  expect(overview.nextTop).toBe(overview.cardTop);
  expect(overview.nextBottom).toBe(overview.cardBottom);
  expect(overview.rows).toBe(5);

  await page.goto('/#/library');
  await expect(page.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
  await expect(page.locator('.v1-library-panel')).toBeVisible();
  const library = await page.evaluate(() => ({
    panel: getComputedStyle(document.querySelector('.v1-library-panel')!).borderRadius,
    stat: getComputedStyle(document.querySelector('.v1-stat')!).borderRadius,
    tableHead: getComputedStyle(document.querySelector('th')!).borderRadius,
    oversized: [...document.querySelectorAll<HTMLElement>('.v1-card, .v1-library-panel, .v1-rail, .v1-sidebar')]
      .map(el => getComputedStyle(el).borderRadius).filter(value => /20px|24px|28px/.test(value)),
  }));
  expect(library.panel).toBe('12px');
  expect(library.stat).toBe('8px');
  expect(library.tableHead).toBe('0px');
  expect(library.oversized).toEqual([]);

  await page.goto('/#/reader/demo-1');
  await expect(page.locator('.v1-pdf-panel')).toBeVisible();
  await expect(page.locator('embedpdf-viewer img[src]').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('.v1-page-field')).toContainText('/ 5', { timeout: 15_000 });
  const reader = await page.evaluate(() => ({
    panel: getComputedStyle(document.querySelector('.v1-pdf-panel')!).borderRadius,
    field: getComputedStyle(document.querySelector('.v1-page-field')!).borderRadius,
    tool: getComputedStyle(document.querySelector('.v1-tool-button')!).borderRadius,
    split: getComputedStyle(document.querySelector('.reader-view-switch')!).borderRadius,
  }));
  expect(reader.panel).toBe('12px');
  expect(reader.field).toBe('6px');
  expect(reader.tool).toBe('6px');
  expect(reader.split).toBe('8px');
});
