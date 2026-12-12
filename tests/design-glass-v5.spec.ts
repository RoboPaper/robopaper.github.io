import { test, expect } from '@playwright/test';
import { connectedPage } from './mock-github';

test('keeps the v5 glass refinement scoped and readable in both themes', async ({ page }) => {
  test.setTimeout(60_000);
  await connectedPage(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const theme of ['light', 'dark'] as const) {
    await page.goto('/#/');
    await page.evaluate(value => localStorage.setItem('rp:theme', JSON.stringify(value)), theme);
    await page.reload();
    const sidebar = page.locator('.v1-sidebar');
    await expect(sidebar).toHaveCSS('backdrop-filter', /blur\(24px\).*saturate/);
    const geometry = await sidebar.evaluate(element => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height, top: rect.top, left: rect.left, image: style.backgroundImage, shadow: style.boxShadow, color: style.color };
    });
    expect(geometry).toMatchObject({ width: 292, top: 26, left: 26 });
    expect(geometry.image).toContain('radial-gradient');
    expect(geometry.shadow).toContain('inset');
    expect(geometry.color).toBe(theme === 'light' ? 'rgb(41, 45, 48)' : 'rgb(245, 244, 240)');

    await page.goto('/#/reader/demo-1');
    await expect(page.locator('.v1-page-field')).toContainText('/ 5');
    await expect(page.locator('.v1-pdf-toolbar')).toHaveCSS('backdrop-filter', /blur\(14px\)/);
    await expect(page.locator('.v1-reader-top-actions')).toHaveCSS('backdrop-filter', /blur\(14px\)/);
    await expect(page.locator('.v1-context-panel')).toHaveCSS('background-image', /radial-gradient/);
    await page.locator('[aria-label="PDF options"]').click();
    const menu = page.locator('[data-slot="dropdown-menu-content"]');
    await expect(menu).toBeVisible();
    await expect(menu).toHaveCSS('backdrop-filter', /blur\(18px\)/);
    await expect(menu).toHaveCSS('background-color', /0\.(7|8|9)/);
  }
});

test('falls back to solid glass when transparency or motion is reduced', async ({ page, context }) => {
  await connectedPage(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/');
  await page.evaluate(() => localStorage.setItem('rp:theme', JSON.stringify('light')));
  await page.reload();
  const session = await context.newCDPSession(page);
  await session.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
  await page.waitForTimeout(350);
  await expect(page.locator('.v1-sidebar')).toHaveCSS('background-color', 'rgba(248, 247, 243, 0.95)');
  await expect(page.locator('.v1-sidebar')).toHaveCSS('backdrop-filter', 'none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.v1-sidebar')).toHaveCSS('transition-duration', '0s');
});
