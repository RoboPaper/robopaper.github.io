import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { connectedPage } from './mock-github';

type Theme = 'light' | 'dark';

async function open(page: Page, theme: Theme, route = '/#/') {
  await page.goto('/#/');
  await page.evaluate(value => localStorage.setItem('rp:theme', JSON.stringify(value)), theme);
  await page.reload();
  if (route !== '/#/') await page.goto(route);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

async function materialAudit(page: Page) {
  return page.evaluate(() => {
    const blur = [...document.querySelectorAll<HTMLElement>('*')]
      .map(element => getComputedStyle(element).backdropFilter)
      .filter(value => value && value !== 'none');
    const sidebar = document.querySelector<HTMLElement>('.v1-sidebar');
    const style = sidebar ? getComputedStyle(sidebar) : null;
    const rect = sidebar?.getBoundingClientRect();
    return {
      blur: [...new Set(blur)],
      sidebar: rect && style ? {
        x: rect.x, y: rect.y, width: rect.width, height: rect.height,
        radius: style.borderRadius, background: style.backgroundColor,
        image: style.backgroundImage, shadow: style.boxShadow,
      } : null,
      backgroundImage: getComputedStyle(document.querySelector('.app-background')!).backgroundImage,
      scrollWidth: document.documentElement.scrollWidth,
      viewport: innerWidth,
      colorScheme: document.querySelector("meta[name='color-scheme']")?.getAttribute('content'),
    };
  });
}

for (const theme of ['dark', 'light'] as const) {
  test(`${theme}: minimal surfaces, structure and density`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await connectedPage(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, theme);

    await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
    await expect(page.locator('.v1-overview-grid')).toBeVisible();
    await expect(page.locator('.v1-overview-grid section')).toHaveCount(5);
    await expect(page.getByRole('link', { name: 'RoboPaper home' })).toBeVisible();
    await expect(page.locator('header[role="banner"]')).toHaveCount(0);

    const audit = await materialAudit(page);
    expect(audit.blur).toEqual([]);
    expect(audit.backgroundImage).toBe('none');
    expect(audit.colorScheme).toBe(theme);
    expect(audit.scrollWidth).toBe(1440);
    expect(audit.sidebar).not.toBeNull();
    expect(audit.sidebar!.x).toBe(0);
    expect(audit.sidebar!.y).toBe(0);
    expect(audit.sidebar!.height).toBe(900);
    expect(audit.sidebar!.width).toBeGreaterThanOrEqual(280);
    expect(audit.sidebar!.width).toBeLessThanOrEqual(300);
    expect(audit.sidebar!.radius).toBe('0px');
    expect(audit.sidebar!.image).toBe('none');
    expect(audit.sidebar!.shadow).toBe('none');
    const alpha = audit.sidebar!.background.startsWith('rgba') ? Number(audit.sidebar!.background.split(',')[3]) : 1;
    expect(alpha).toBe(1);

    await page.goto('/#/library');
    await expect(page.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
    await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(8);
    await expect(page.locator('.v1-stat')).toHaveCount(4);
    const tableRegion = page.getByRole('region', { name: 'Library papers table' });
    await expect(tableRegion).toHaveAttribute('tabindex', '0');
    await expect(page.getByRole('columnheader', { name: /Paper/ })).toBeVisible();
    expect((await materialAudit(page)).blur).toEqual([]);

    await page.goto('/#/reader/demo-1');
    await expect(page.locator('.v1-pdf-panel')).toBeVisible();
    await expect(page.locator('embedpdf-viewer img[src]').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('.v1-page-field')).toContainText('/ 5', { timeout: 15_000 });
    await expect(page.locator('.v1-context-panel')).toBeVisible();
    await expect(page.locator('.v1-context-section')).toHaveCount(5);
    await expect(page.getByRole('button', { name: 'Previous page' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next page' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zoom out' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Fit page' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Fit width' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download PDF (original)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Fullscreen' })).toBeVisible();
    await expect.poll(() => page.locator('embedpdf-viewer').evaluate(element => element.shadowRoot?.querySelectorAll('img').length ?? 0)).toBeGreaterThan(0);
    expect((await materialAudit(page)).blur).toEqual([]);

    const split = page.getByRole('switch', { name: 'Split view' });
    if (await split.isEnabled()) {
      await split.click();
      await expect(page.locator('.v1-split-pane')).toHaveCount(2);
      expect((await materialAudit(page)).scrollWidth).toBe(1440);
      await split.click();
    }

    await page.goto('/#/settings');
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Settings sections' })).toBeVisible();
    expect((await materialAudit(page)).blur).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('uses one restrained token scale and accessible text/control contrast', async ({ page }) => {
  await page.goto('/#/');
  const values = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const token = (name: string) => root.getPropertyValue(name).trim();
    const parse = (value: string) => {
      const hex = value.replace('#', '');
      const parts = hex.length === 3 ? [...hex].map(char => char + char) : hex.match(/.{2}/g) ?? [];
      return parts.map(part => parseInt(part, 16) / 255);
    };
    const luminance = (color: string) => {
      const [r, g, b] = parse(color).map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string) => {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (high + 0.05) / (low + 0.05);
    };
    return {
      radius: ['xs', 'sm', 'md', 'lg', 'xl'].map(name => token(`--radius-${name}`)),
      pageTitle: getComputedStyle(document.querySelector('.v1-page-title')!).fontSize,
      bodyFont: getComputedStyle(document.body).fontFamily,
      pairs: [
        ['text secondary', contrast(token('--text-secondary'), token('--surface'))],
        ['text tertiary', contrast(token('--text-tertiary'), token('--surface-secondary'))],
        ['accent text', contrast(token('--accent-text'), token('--surface'))],
        ['input boundary', contrast(token('--input'), token('--surface'))],
        ['focus ring', contrast(token('--focus-ring'), token('--surface'))],
      ],
    };
  });
  expect(values.radius).toEqual(['6px', '8px', '10px', '12px', '14px']);
  expect(Number.parseFloat(values.pageTitle)).toBeGreaterThanOrEqual(26);
  expect(Number.parseFloat(values.pageTitle)).toBeLessThanOrEqual(30);
  expect(values.bodyFont).toContain('Inter');
  for (const [name, ratio] of values.pairs) expect(Number(ratio), String(name)).toBeGreaterThanOrEqual(3);
  const textRatios = values.pairs.slice(0, 3).map(([, ratio]) => Number(ratio));
  for (const ratio of textRatios) expect(ratio).toBeGreaterThanOrEqual(4.5);
});
