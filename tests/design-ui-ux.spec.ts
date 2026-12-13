import { test, expect } from '@playwright/test';
import { connectedPage } from './mock-github';

test.describe('UI/UX audit regressions', () => {
  test('keeps one name per destination and one owner per filter', async ({ page }) => {
    await connectedPage(page);
    await page.addInitScript(() => localStorage.setItem('rp:theme', JSON.stringify('light')));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/');

    const groups = page.locator('.v1-sidebar .v1-side-label, .v1-sidebar [data-slot="sidebar-group-label"]');
    await expect(groups).toHaveText(['Workspace', 'Library views', 'Collections', 'Tags']);
    await expect(page.getByText('Recently opened', { exact: true })).toBeVisible();
    await expect(page.getByText('Recently read', { exact: true })).toHaveCount(0);

    await page.locator('.v1-sidebar').getByRole('link', { name: 'Library', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Import arXiv', exact: true })).toBeVisible();
    // Collection and tag ownership moved to the explorer/rail; the table
    // toolbar must not expose a second, unsynchronised pair of controls.
    await expect(page.getByRole('button', { name: 'Collection filter', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Tags filter', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Importance filter', exact: true })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Library filters' }).getByRole('button', { name: 'Status filter', exact: true })).toBeVisible();

    const libraryMaterial = await page.locator('.v1-library-panel').evaluate(element => {
      const style = getComputedStyle(element);
      return { blur: style.backdropFilter, background: style.backgroundColor };
    });
    const sidebarMaterial = await page.locator('.v1-sidebar').evaluate(element => getComputedStyle(element).backdropFilter);
    expect(libraryMaterial.blur).toBe('none');
    expect(sidebarMaterial).toBe('none');
    expect(libraryMaterial.background).toBe('rgb(255, 255, 255)');

    // The first checkbox is 16px visually but its hit target is 24px.
    const checkbox = page.locator('tbody tr').first().getByRole('checkbox').first();
    const box = await checkbox.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + 18.5, box!.y + box!.height / 2);
    await expect(checkbox).toHaveAttribute('aria-checked', 'true');
  });

  test('keeps Reader details and PDF chrome single-purpose', async ({ page }) => {
    await connectedPage(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/reader/demo-1');
    await expect(page.locator('embedpdf-viewer img[src]').first()).toBeVisible({ timeout: 45_000 });

    await expect(page.locator('.v1-reader-title')).toHaveText('Reader');
    await expect(page.locator('.v1-context-head h2')).toHaveText('Paper details');
    await expect(page.locator('.v1-context-label').filter({ hasText: 'Paper details' })).toHaveCount(0);
    await expect(page.locator('.v1-context-label').filter({ hasText: 'Metadata' })).toBeVisible();

    const nativeBars = await page.locator('embedpdf-viewer').evaluate(host => {
      const visible = (element: Element) => { const rect = element.getBoundingClientRect(); return rect.width > 0 && rect.height > 0; };
      return [...host.shadowRoot!.querySelectorAll<HTMLElement>('[data-bar="main"], [role="toolbar"]')].filter(visible).length;
    });
    // The custom RoboPaper toolbar is the single PDF chrome; auxiliary native
    // tools moved into PDF options when the native main bar was removed.
    expect(nativeBars).toBe(0);
    await expect(page.getByRole('toolbar', { name: 'PDF controls' })).toHaveCount(1);
    await page.getByRole('button', { name: 'PDF options' }).click();
    for (const name of ['Search in paper', 'Outline', 'Thumbnails']) {
      await expect(page.getByRole('menuitem', { name, exact: true })).toBeVisible();
    }
    await page.keyboard.press('Escape');

    const fit = await page.locator('.v1-pdf-panel').evaluate(panel => {
      const tools = document.querySelector<HTMLElement>('.v1-pdf-tools')!.getBoundingClientRect();
      const rect = panel.getBoundingClientRect();
      return { panelRight: rect.right, toolsRight: tools.right };
    });
    expect(fit.toolsRight).toBeLessThanOrEqual(fit.panelRight + 1);
  });

  test('lets long Overview titles and tablet actions use their natural space', async ({ page }) => {
    await connectedPage(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/');
    const title = page.locator('.v1-recent-copy strong').filter({ hasText: 'DexBench' });
    await expect(title).toHaveCount(1);
    const metrics = await title.evaluate(element => ({
      scroll: element.scrollHeight, client: element.clientHeight,
      overflow: getComputedStyle(element).overflow,
      doc: document.documentElement.scrollWidth - innerWidth,
    }));
    expect(metrics.scroll).toBeLessThanOrEqual(metrics.client + 1);
    expect(metrics.overflow).toBe('visible');
    expect(metrics.doc).toBe(0);

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/#/library');
    await expect(page.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(8);
    await expect(page.locator('.v1-sidebar')).toBeHidden();
    await expect(page.locator('.v1-mobile-bar')).toBeVisible();
    const layout = await page.evaluate(() => {
      const panel = document.querySelector<HTMLElement>('.v1-library-panel')!.getBoundingClientRect();
      const actions = document.querySelector<HTMLElement>('.v1-page-actions')!.getBoundingClientRect();
      return { panelWidth: panel.width, actionsRight: actions.right, width: innerWidth, doc: document.documentElement.scrollWidth - innerWidth };
    });
    expect(layout.panelWidth).toBeGreaterThan(600);
    expect(layout.actionsRight).toBeLessThanOrEqual(layout.width);
    expect(layout.doc).toBe(0);

    await page.goto('/#/reader/demo-1');
    await expect(page.locator('embedpdf-viewer img[src]').first()).toBeVisible({ timeout: 45_000 });
    const reader = await page.evaluate(() => {
      const tools = document.querySelector<HTMLElement>('.v1-pdf-tools')!.getBoundingClientRect();
      const panel = document.querySelector<HTMLElement>('.v1-pdf-panel')!.getBoundingClientRect();
      return { toolsRight: tools.right, panelRight: panel.right, doc: document.documentElement.scrollWidth - innerWidth };
    });
    expect(reader.toolsRight).toBeLessThanOrEqual(reader.panelRight + 1);
    expect(reader.doc).toBe(0);
  });

  test('labels the remembered-device control and styles a visible keyboard focus', async ({ page }) => {
    await page.goto('/#/settings');
    const remember = page.getByRole('checkbox', { name: 'Remember this device', exact: true });
    await expect(remember).toBeVisible();
    await expect(remember).toHaveCSS('position', 'relative');

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/library');
    await expect(page.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
    await page.keyboard.press('Tab');
    for (let index = 0; index < 10; index++) {
      const focus = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement;
        const style = getComputedStyle(element);
        return { tag: element.tagName, outline: style.outlineStyle, width: style.outlineWidth, inShell: Boolean(element.closest('.v1-shell')) };
      });
      if (focus.tag === 'BODY') break;
      expect(focus.outline).not.toBe('none');
      if (focus.inShell) expect(focus.width).toBe('2px');
      await page.keyboard.press('Tab');
    }
  });
});
