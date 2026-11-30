import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

test('sorts, filters and opens papers through table, folders and keyboard search', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', {name:'Paper library'})).toBeVisible();
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(8);
  await page.getByRole('searchbox', {name:'Search library'}).fill('tactle priors');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
  await page.getByRole('searchbox', {name:'Search library'}).clear();
  await page.getByLabel('Importance filter').selectOption('4+');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(4);
  await page.getByLabel('Importance filter').selectOption('');
  await page.getByRole('button', {name:'Folders', exact:true}).click();
  await expect(page.locator('.folder-paper')).toHaveCount(8);
  await page.getByRole('button', {name:'Collapse all'}).click();
  await expect(page.locator('.folder-paper')).toHaveCount(0);
  await page.getByRole('button', {name:'Expand all'}).click();
  await expect(page.locator('.folder-paper')).toHaveCount(8);
  await page.keyboard.press('Control+k');
  await page.getByRole('searchbox', {name:'Global search input'}).fill('Robot Play');
  await page.getByRole('searchbox', {name:'Global search input'}).press('Enter');
  await expect(page).toHaveURL(/#\/reader\/demo-3$/);
  await expect(page.getByRole('heading', {name:'Learning Interactive World Models from Robot Play'})).toBeVisible();
});

test('renders selectable PDF pages, navigates and changes canvas colors', async ({ page }) => {
  await page.goto('/#/reader/demo-1');
  await expect(page.locator('.canvasWrapper canvas').first()).toBeVisible();
  const abstract = page.locator('.textLayer').getByText('Abstract', { exact: true });
  await expect(abstract).toBeVisible();
  expect(await abstract.evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = document.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    const text = selection.toString();
    selection.removeAllRanges();
    return text;
  })).toBe('Abstract');
  await page.getByRole('button', {name:'Next PDF page'}).click();
  await expect(page.getByLabel('PDF page number')).toHaveValue('2');
  await page.getByRole('button', {name:'Outline', exact:true}).click();
  await page.getByRole('button', {name:'Introduction', exact:true}).click();
  await expect(page.getByLabel('PDF page number')).toHaveValue('1');
  await page.getByRole('button', {name:'Thumbnails'}).click();
  await page.getByRole('button', {name:'Open thumbnail page 3'}).click();
  await expect(page.getByLabel('PDF page number')).toHaveValue('3');
  await page.getByRole('button', {name:'Thumbnails'}).click();
  await page.getByRole('button', {name:'Search PDF'}).click();
  await page.getByLabel('Find in PDF').fill('manipulation');
  await expect(page.locator('.pdf-find [aria-live]')).toHaveText(/\d+ \/ \d+/);
  await expect(page.locator('.textLayer .highlight').first()).toBeVisible();
  await page.getByRole('button', {name:'Close PDF search'}).click();
  await page.getByLabel('PDF page colors').selectOption('night');
  await expect(page.locator('.canvasWrapper canvas').first()).toHaveCSS('filter', /invert/);
  await page.getByLabel('PDF page colors').selectOption('sepia');
  await expect(page.locator('.canvasWrapper canvas').first()).toHaveCSS('filter', /sepia/);
  await page.getByLabel('PDF page colors').selectOption('original');
  await expect(page.locator('.canvasWrapper canvas').first()).toHaveCSS('filter', 'none');
  await page.getByRole('button', {name:'Rotate PDF'}).click();
  await page.getByRole('button', {name:'Zoom in'}).click();
  await page.getByRole('separator', {name:'Resize library explorer'}).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('separator', {name:'Resize library explorer'})).toHaveAttribute('aria-valuenow', '19');
  await page.getByRole('button', {name:'Toggle paper inspector'}).click();
  await expect(page.getByRole('complementary', {name:'Paper inspector'})).toHaveCount(0);
  await page.getByRole('button', {name:'Toggle paper inspector'}).click();
  await expect(page.getByRole('complementary', {name:'Paper inspector'})).toBeVisible();
  const saved = page.waitForEvent('download');
  await page.getByRole('button', {name:'Download PDF', exact:true}).first().click();
  expect((await saved).suggestedFilename()).toMatch(/\.pdf$/);
  await page.setViewportSize({ width: 410, height: 800 });
  await expect(page.getByRole('complementary', {name:'Library explorer'})).toHaveCount(0);
  await expect(page.getByRole('complementary', {name:'Paper inspector'})).toHaveCount(0);
  await page.getByRole('button', {name:'Toggle library explorer'}).click();
  await expect(page.getByRole('complementary', {name:'Library explorer'})).toBeVisible();
});

test('captures light and dark overview, reader and settings states', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium' || !process.env.ROBOPAPER_SCREENSHOTS);
  await page.setViewportSize({width: 1440, height: 1050});
  const output = resolve(process.env.ROBOPAPER_SCREENSHOTS!);
  mkdirSync(output, { recursive: true });
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/');
    await expect(page.getByRole('heading', {name:'Paper library'})).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.screenshot({path: resolve(output, `overview-${theme}.png`), fullPage: true});
    await page.goto('/#/reader/demo-1');
    await expect(page.locator('.canvasWrapper canvas').first()).toBeVisible();
    await page.screenshot({path: resolve(output, `reader-${theme}.png`)});
    await page.getByRole('link', {name:'Settings', exact:true}).click();
    await expect(page.getByRole('heading', {name:'GitHub connection'})).toBeVisible();
    await page.screenshot({path: resolve(output, `settings-${theme}.png`), fullPage: true});
  }
});

test('applies and remembers manual and system theme settings', async ({ page }) => {
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'dark', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'light', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'system', exact: true }).click();
  await page.emulateMedia({colorScheme:'dark'});
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
