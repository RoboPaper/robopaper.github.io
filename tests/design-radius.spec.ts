import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { connectedPage } from './mock-github';

const radius = {
  xs: '6px',
  sm: '8px',
  md: '12px',
  lg: '20px',
  xl: '24px',
  '2xl': '28px',
  full: '9999px',
};

async function open(page: Page, route: string, width = 1440, height = 900) {
  await connectedPage(page);
  await page.addInitScript(() => localStorage.setItem('rp:theme', JSON.stringify('light')));
  await page.setViewportSize({ width, height });
  await page.goto(route);
}

async function css(page: Page, selector: string) {
  return page.locator(selector).first().evaluate(element => {
    const style = getComputedStyle(element);
    return { radius: style.borderRadius, overflow: style.overflow };
  });
}

test('uses one radius scale and keeps Overview rows aligned', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, '/#/');
  await expect(page.locator('.v1-overview-grid')).toBeVisible();
  await expect(page.locator('.v1-recent-row')).toHaveCount(5);

  const tokens = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return {
      xs: style.getPropertyValue('--radius-xs').trim(),
      sm: style.getPropertyValue('--radius-sm').trim(),
      md: style.getPropertyValue('--radius-md').trim(),
      lg: style.getPropertyValue('--radius-lg').trim(),
      xl: style.getPropertyValue('--radius-xl').trim(),
      '2xl': style.getPropertyValue('--radius-2xl').trim(),
      full: style.getPropertyValue('--radius-full').trim(),
    };
  });
  expect(tokens).toEqual(radius);

  const geometry = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.v1-overview-grid .v1-card')].map(element => {
      const box = element.getBoundingClientRect();
      return {
        label: element.getAttribute('aria-label'),
        top: +box.top.toFixed(1),
        height: +box.height.toFixed(1),
        bottom: +box.bottom.toFixed(1),
        radius: getComputedStyle(element).borderRadius,
        clipped: element.scrollHeight > element.clientHeight + 1,
      };
    });
    const sidebar = document.querySelector('.v1-sidebar')!.getBoundingClientRect();
    return { cards, sidebarBottom: +sidebar.bottom.toFixed(1) };
  });
  const [rhythm, collections, recent, index, research] = geometry.cards;
  expect(rhythm.radius).toBe(radius.lg);
  expect(collections.radius).toBe(radius.lg);
  expect(rhythm.bottom).toBeCloseTo(collections.bottom, 1);
  expect(recent.bottom).toBeCloseTo(geometry.sidebarBottom, 1);
  expect(research.bottom).toBeCloseTo(geometry.sidebarBottom, 1);
  expect(recent.bottom).toBeCloseTo(index.bottom + index.height + 18, 1);
  expect(geometry.cards.some(card => card.clipped)).toBe(false);

  expect((await css(page, '.v1-search')).radius).toBe(radius.md);
  expect((await css(page, '.primary-action')).radius).toBe(radius.md);
  expect((await css(page, '.v1-nav-item')).radius).toBe(radius.md);
  expect((await css(page, '.v1-account-action')).radius).toBe(radius.sm);
  expect((await css(page, '.v1-sidebar')).radius).toBe(radius['2xl']);
  expect((await css(page, '.v1-index-action')).radius).toBe(radius.sm);
  expect((await css(page, '.v1-research-link')).radius).toBe(radius.sm);
  expect((await css(page, '.v1-collection-row')).radius).toBe(radius.md);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.locator('.v1-overview-grid')).toBeVisible();
  const mobile = await page.evaluate(() => ({
    cards: [...document.querySelectorAll('.v1-overview-grid .v1-card')].map(element => +element.getBoundingClientRect().height.toFixed(1)),
    overflow: document.documentElement.scrollWidth - innerWidth,
  }));
  expect(mobile.overflow).toBe(0);
  expect(mobile.cards[0]).toBe(330);
  expect(mobile.cards[1]).toBe(300);
});

test('maps Library cards, controls, rows and overlays to the scale', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '/#/library');
  await expect(page.locator('tbody tr')).toHaveCount(8);

  expect((await css(page, '.v1-stat')).radius).toBe(radius.lg);
  expect((await css(page, '.v1-library-panel')).radius).toBe(radius.lg);
  expect((await css(page, '.v1-rail')).radius).toBe(radius.lg);
  expect((await css(page, '.v1-search')).radius).toBe(radius.md);
  expect((await css(page, '.v1-toolbar-facet')).radius).toBe(radius.md);
  expect((await css(page, '[data-slot="tabs-list"]')).radius).toBe(radius.md);
  expect((await css(page, '[data-slot="tabs-trigger"]')).radius).toBe(radius.sm);
  expect((await css(page, '.v1-pagination [data-slot="button"]')).radius).toBe(radius.md);
  expect((await css(page, 'thead th:first-child')).radius).toBe(`${radius.lg} 0px 0px`);
  expect((await css(page, 'thead th:last-child')).radius).toBe(`0px ${radius.lg} 0px 0px`);

  const row = page.locator('tbody tr').first();
  await row.hover();
  const hoverRadii = await row.evaluate(element => {
    const first = element.querySelector('td')!;
    const last = element.querySelector('td:last-child')!;
    return [getComputedStyle(first).borderRadius, getComputedStyle(last).borderRadius];
  });
  expect(hoverRadii).toEqual([`${radius.sm} 0px 0px ${radius.sm}`, `0px ${radius.sm} ${radius.sm} 0px`]);

  await page.getByRole('button', { name: 'Table display options' }).click();
  expect((await css(page, '[data-slot="dropdown-menu-content"]')).radius).toBe(radius.md);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Importance filter', exact: true }).click();
  expect((await css(page, '[data-slot="popover-content"]')).radius).toBe(radius.lg);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Add paper' }).click();
  const dialog = page.locator('[data-slot="dialog-content"]');
  await expect(dialog).toBeVisible();
  expect((await css(page, '[data-slot="dialog-content"]')).radius).toBe(radius.xl);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  await page.locator('[aria-label="Rows per page"]').click();
  expect((await css(page, '[data-slot="select-content"]')).radius).toBe(radius.md);
  await page.keyboard.press('Escape');

  await page.getByRole('tab', { name: 'Folders', exact: true }).click();
  await expect(page.locator('.folder-paper')).toHaveCount(8);
  expect((await css(page, '.v1-library-panel')).radius).toBe(radius.lg);
});

test('maps Reader and Sidebar surfaces without changing with theme', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '/#/reader/demo-1');
  await expect(page.locator('embedpdf-viewer')).toBeVisible();

  expect((await css(page, '.v1-pdf-panel')).radius).toBe(radius.lg);
  expect((await css(page, '.v1-context-panel')).radius).toBe(radius.lg);
  expect((await css(page, '.v1-reader-top-actions')).radius).toBe(radius.md);
  expect((await css(page, '.v1-tool-button')).radius).toBe(radius.md);
  expect((await css(page, '.v1-page-field')).radius).toBe(radius.md);
  expect((await css(page, '.reader-view-switch')).radius).toBe(radius.md);
  expect((await css(page, '.reader-view-switch-knob')).radius).toBe(radius.sm);
  expect((await css(page, '.v1-pdf-tabs [role="tab"]')).radius).toBe(radius.sm);
  expect((await css(page, '.v1-outline-item')).radius).toBe(radius.sm);
  expect((await css(page, '.v1-tag')).radius).toBe(radius.full);

  const light = await css(page, '.v1-sidebar');
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.getByRole('menuitem', { name: 'Dark', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await css(page, '.v1-sidebar')).toEqual(light);
  expect((await css(page, '.v1-pdf-panel')).radius).toBe(radius.lg);
  expect((await css(page, '.v1-context-panel')).radius).toBe(radius.lg);

  await page.getByRole('switch', { name: 'Split view' }).click();
  await expect(page.getByRole('switch', { name: 'Split view' })).toHaveAttribute('aria-checked', 'true');
  expect((await css(page, '.reader-split-pane')).radius).toBe(radius.md);
});
