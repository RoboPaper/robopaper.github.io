import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fixtureLibrary } from './fixtures/library';
import { connectedPage, mockGitHub } from './mock-github';

const pdf = (page: Page) => page.locator('embedpdf-viewer');
const raster = (page: Page) => pdf(page).locator('div[style*="--epdf-page-background"] img[draggable="false"][alt=""][src]').first();
const pdfToolbar = (page: Page) => page.getByRole('toolbar', { name: /PDF controls/ });
const navNames: Record<string, string> = { 'Next Page': 'Next page', 'Previous Page': 'Previous page', 'Zoom In': 'Zoom in', 'Zoom Out': 'Zoom out', 'Fit to Page': 'Fit page', 'Fit to Width': 'Fit width' };
const nav = (page: Page, name: string) => pdfToolbar(page).getByRole('button', { name: navNames[name] ?? name, exact: true });
const pageField = (page: Page) => page.locator('.v1-page-field input');
const pdfCommand = async (page: Page, name: string) => {
  await page.getByRole('button', { name: 'PDF options' }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
};
// A cold Pages load must first download and start the PDFium WASM module.
const firstRasterTimeout = 30_000;

test.beforeEach(async ({ page }) => {
  await connectedPage(page);
  // Existing appearance tests deliberately follow OS changes; new-user default is tested separately.
  await page.addInitScript(() => {
    if (!localStorage.getItem('rp:theme')) localStorage.setItem('rp:theme', JSON.stringify('system'));
  });
});

test('starts empty without a connection and never shows a sample library', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto((process.env.ROBOPAPER_BASE_URL ?? 'http://127.0.0.1:4173') + '/#/library');
    await expect(page.getByRole('heading', {name:'Library'})).toBeVisible();
    await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
    await expect(page.getByRole('table')).toContainText('Your library is empty.');
    const sidebar = page.getByRole('complementary', {name:'Library explorer'});
    await expect(page.locator('[data-slot=sidebar]')).toContainText('GitHub disconnected');
    await expect(sidebar.getByText('No collections yet.')).toBeVisible();
    await expect(sidebar.getByText('No tags yet.')).toBeVisible();
    await expect(sidebar.getByRole('button', {name:/^Important/})).toHaveCount(0);
    await expect(page.getByRole('banner').getByText('Demo', {exact:true})).toHaveCount(0);
  } finally { await context.close(); }
});

test('sorts, filters and opens papers through table, folders and keyboard search', async ({ page }) => {
  await page.goto('/#/library');
  await expect(page.getByRole('heading', {name:'Library'})).toBeVisible();
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(8);
  const explorer = page.getByRole('tree', {name:'Paper collections'});
  await explorer.getByText('World Models', {exact:true}).click();
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
  await page.getByRole('button', {name:/^All papers\b/}).click();
  await page.getByRole('button', {name:'Table display options'}).click();
  await page.getByRole('menuitemcheckbox', {name:'Tags',exact:true}).click();
  await expect(page.getByRole('columnheader', {name:/^Tags/})).toBeVisible();
  await page.getByRole('menuitemcheckbox', {name:'Tags',exact:true}).click();
  await expect(page.getByRole('columnheader', {name:/^Tags/})).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('searchbox', {name:'Search library'}).fill('tactle priors');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
  await page.getByRole('searchbox', {name:'Search library'}).clear();
  await page.getByRole('button',{name:'Importance filter',exact:true}).click();
  await page.getByRole('option',{name:/^4\+ stars/}).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(4);
  await page.getByRole('button',{name:'Clear filters',exact:true}).click();
  await page.getByRole('tab', {name:'Folders', exact:true}).click();
  await expect(page.locator('.folder-paper')).toHaveCount(8);
  await page.getByRole('button', {name:'Collapse all', exact:true}).click();
  await expect(page.locator('.folder-paper')).toHaveCount(0);
  await page.getByRole('button', {name:'Expand all', exact:true}).click();
  await expect(page.locator('.folder-paper')).toHaveCount(8);
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog', {name:'Search papers'}).getByRole('combobox').fill('Robot Play');
  await page.getByRole('dialog', {name:'Search papers'}).getByRole('combobox').press('Enter');
  await expect(page).toHaveURL(/#\/reader\/demo-3$/);
  await expect(page.getByRole('tab', {name:'Learning Interactive World Models from Robot Play', exact:true})).toBeVisible();
});

test('filters by tags and opens papers from the single sidebar in overview and reader', async ({ page }) => {
  await page.goto('/#/library');
  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  await sidebar.getByRole('button', {name:/^Tactile\b/}).click();
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(3);
  await sidebar.getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(page).toHaveURL(/#\/reader\/demo-2$/);
  await expect(page.getByRole('complementary', {name:'Library explorer'})).toHaveCount(1);
  await expect(page.getByRole('link', {name:'RoboPaper home'})).toBeVisible();
  await expect(page.getByRole('button', {name:'Search papers',exact:true}).first()).toBeVisible();
  const explorer = page.getByRole('tree', {name:'Paper collections'});
  await explorer.getByText('World Models', {exact:true}).click();
  await expect(page).toHaveURL(/#\/library$/);
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
  await sidebar.getByRole('button', {name:/^Learning Interactive World Models/}).click();
  await expect(page).toHaveURL(/#\/reader\/demo-3$/);
  await page.getByRole('link', {name:'RoboPaper home'}).click();
  await expect(page.getByRole('heading', {name:'Overview'})).toBeVisible();
});


test('opens each paper in its own tab, reuses existing tabs and closes by button or middle click', async ({ page }) => {
  await page.goto('/#/library');
  const table = page.getByRole('table');
  await table.getByRole('button', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(page).toHaveURL(/#\/reader\/demo-1$/);

  const tabs = page.getByRole('tablist', {name:'Open papers'});
  const fieldnotesTab = tabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/});
  await expect(tabs.getByRole('tab')).toHaveCount(1);
  await expect(fieldnotesTab).toHaveAttribute('aria-selected', 'true');
  await expect(fieldnotesTab).toBeFocused();

  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  await sidebar.getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(page).toHaveURL(/#\/reader\/demo-2$/);
  await expect(tabs.getByRole('tab')).toHaveCount(2);
  await expect(fieldnotesTab).toHaveAttribute('aria-selected', 'false');
  await expect(tabs.getByRole('tab', {name:/^Touch before Motion/})).toHaveAttribute('aria-selected', 'true');

  await sidebar.getByRole('button', {name:/^Learning Interactive World Models/}).click();
  await expect(tabs.getByRole('tab')).toHaveCount(3);
  await expect(page).toHaveURL(/#\/reader\/demo-3$/);

  await sidebar.getByRole('button', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(page).toHaveURL(/#\/reader\/demo-1$/);
  await expect(tabs.getByRole('tab')).toHaveCount(3);
  await expect(fieldnotesTab).toHaveAttribute('aria-selected', 'true');

  await fieldnotesTab.click();
  await expect(page).toHaveURL(/#\/reader\/demo-1$/);
  await expect(tabs.getByRole('tab')).toHaveCount(3);
  await expect(fieldnotesTab).toHaveAttribute('aria-selected', 'true');
  await expect(fieldnotesTab).toBeFocused();

  await sidebar.getByRole('button', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(tabs.getByRole('tab')).toHaveCount(3);
  await expect(fieldnotesTab).toHaveAttribute('aria-selected', 'true');

  await tabs.getByRole('button', {name:/^Close Fieldnotes: A Generalist Policy/}).click();
  await expect(tabs.getByRole('tab')).toHaveCount(2);
  await expect(page).toHaveURL(/#\/reader\/demo-2$/);
  await expect(tabs.getByRole('tab', {name:/^Touch before Motion/})).toHaveAttribute('aria-selected', 'true');

  await tabs.getByRole('tab', {name:/^Touch before Motion/}).click({button:'middle'});
  await expect(tabs.getByRole('tab')).toHaveCount(1);
  await expect(page).toHaveURL(/#\/reader\/demo-3$/);

  await tabs.getByRole('button', {name:/^Close Learning Interactive World Models/}).click();
  await expect(tabs).toHaveCount(0);
  await expect(page).toHaveURL(/#\/reader$/);
  await expect(page.getByRole('heading', {name:'Open a paper'})).toBeVisible();
});

test('keeps open reading tabs when returning to the overview and opening another paper', async ({ page }) => {
  await page.goto('/#/library');
  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  const tabs = page.getByRole('tablist', {name:'Open papers'});
  await sidebar.getByRole('button', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await sidebar.getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(tabs.getByRole('tab')).toHaveCount(2);

  await page.getByRole('link', {name:'RoboPaper home'}).click();
  await expect(page.getByRole('heading', {name:'Overview'})).toBeVisible();
  await page.locator('.v1-sidebar').getByRole('link',{name:'Library',exact:true}).click();
  await page.getByRole('table').getByRole('button', {name:/^DexBench: Evaluating/}).click();
  await expect(page).toHaveURL(/#\/reader\/demo-4$/);
  await expect(tabs.getByRole('tab')).toHaveCount(3);
  await expect(tabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/})).toBeVisible();
  await expect(tabs.getByRole('tab', {name:/^Touch before Motion/})).toBeVisible();
});

test('stays responsive after a burst of sidebar clicks', async ({ page }) => {
  await page.goto('/#/library');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(8);
  await page.evaluate(() => {
    const aside = document.querySelector<HTMLElement>('aside[aria-label="Library explorer"]')!;
    const buttons = [...aside.querySelectorAll('button')];
    const all = buttons.find(button => button.textContent?.trim().startsWith('All papers'))!;
    const tag = buttons.find(button => button.textContent?.trim().startsWith('Tactile'))!;
    for (let i = 0; i < 40; i++) (i % 2 ? all : tag).click();
    all.click();
  });
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(8, {timeout:5000});
  await expect(page.getByRole('heading', {name:'Library'})).toBeVisible();
  await page.getByRole('searchbox', {name:'Search library'}).fill('fieldnotes');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
});

test('keeps the floating sidebar width consistent across pages', async ({ page }) => {
  await page.goto('/#/library');
  await expect(page.getByText('Private library connected')).toBeVisible();
  const sidebar = page.locator('.v1-sidebar');
  let width = (await sidebar.boundingBox())!.width;
  expect(width).toBeGreaterThanOrEqual(280);
  expect(width).toBeLessThanOrEqual(300);
  const handle = page.getByRole('separator',{name:'Resize navigation'});
  const handleBox = (await handle.boundingBox())!;
  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + 120);
  await page.mouse.down();
  await page.mouse.move(handleBox.x + handleBox.width / 2 + 32, handleBox.y + 120, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await sidebar.boundingBox())!.width).toBeGreaterThan(width + 20);
  width = (await sidebar.boundingBox())!.width;
  await page.reload();
  await expect(page.getByText('Private library connected')).toBeVisible();
  await expect.poll(async () => (await sidebar.boundingBox())!.width).toBe(width);
  await expect(page.getByRole('button',{name:/Collapse sidebar|Expand sidebar/})).toHaveCount(0);
  await expect(page.locator('[data-slot=sidebar][data-state=expanded]')).toBeVisible();
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+b' : 'Control+b');
  await expect(page.locator('[data-slot=sidebar][data-state=expanded]')).toBeVisible();
  await expect.poll(async () => (await sidebar.boundingBox())!.width).toBe(width);

  await page.setViewportSize({width:1024,height:900});
  await expect(page.getByRole('button',{name:/Collapse sidebar|Expand sidebar/})).toHaveCount(0);
  await expect(page.locator('[data-slot=sidebar][data-state=expanded]')).toBeVisible();
  expect((await sidebar.boundingBox())!.width).toBe(width);

  await page.goto('/#/reader/demo-1');
  await expect(page.getByRole('tab', {name:'Fieldnotes: A Generalist Policy for Tabletop Robots', exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/Collapse sidebar|Expand sidebar/})).toHaveCount(0);
  expect((await sidebar.boundingBox())!.width).toBe(width);

  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('.v1-mobile-bar')).toBeVisible();
  await expect(sidebar).toBeHidden();
  await page.getByRole('button',{name:'Open workspace navigation'}).click();
  await expect(page.getByRole('dialog',{name:'Workspace navigation'})).toBeVisible();
  await page.getByRole('button',{name:'Close'}).click();
  await expect(page.getByRole('dialog',{name:'Workspace navigation'})).toHaveCount(0);
});

test('expands nested categories and shows every paper under a category in overview', async ({ page }) => {
  const nested = structuredClone(fixtureLibrary);
  nested.categories = [
    ...nested.categories,
    {id:'world-sub', name:'World Submodels', parent_id:'world', order:0},
    {id:'world-deep', name:'Deep World Models', parent_id:'world-sub', order:0},
  ];
  nested.papers = nested.papers.map(paper => paper.id === 'demo-3'
    ? {...paper, category_ids:['world-deep']}
    : paper.id === 'demo-4' ? {...paper, category_ids:['world-sub']} : paper);
  await mockGitHub(page, nested);
  await page.goto('/#/reader/demo-3');
  await expect(page.getByRole('tab', {name:'Learning Interactive World Models from Robot Play', exact:true})).toBeVisible();
  const tree = page.getByRole('tree', {name:'Paper collections'});
  const collection = tree.getByRole('treeitem', {name:'World Models', exact:true});
  await expect(collection).toHaveCSS('cursor', 'default');
  await expect(collection.getByText('World Models', {exact:true})).toHaveCSS('cursor', 'default');
  await expect(collection.locator('svg').first()).toHaveCSS('cursor', 'default');
  await tree.getByText('World Models', {exact:true}).click();
  await expect(page).toHaveURL(/#\/library$/);
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(2);
  await tree.getByText('World Submodels', {exact:true}).click();
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(2);
  await tree.getByText('Deep World Models', {exact:true}).click();
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
  await tree.getByText('World Models', {exact:true}).click();
  await tree.getByRole('button', {name:'Collapse World Models', exact:true}).click();
  await expect(tree.getByText('World Submodels', {exact:true})).toHaveCount(0);
  await tree.getByRole('button', {name:'Expand World Models', exact:true}).click();
  await expect(tree.getByText('World Submodels', {exact:true})).toBeVisible();
});

test('reads PDFium pages, navigates and preserves the viewer across layout changes', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({width:1440,height:900});
  const runtimeRequests: string[] = [];
  page.on('request', request => { if (/embedpdf.*(?:wasm|worker)/i.test(request.url())) runtimeRequests.push(request.url()); });
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({ timeout: firstRasterTimeout });
  await expect.poll(() => raster(page).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await nav(page, 'Next Page').click();
  await expect(pageField(page)).toHaveValue('2');
  await pdfCommand(page, 'Outline');
  await pdf(page).getByRole('treeitem', { name: 'Introduction' }).click();
  await expect(pageField(page)).toHaveValue('1');
  await expect(pdf(page).getByRole('region', {name:'Outline',exact:true})).toBeVisible();
  await pdfCommand(page, 'Thumbnails');
  await pdf(page).getByRole('option', { name:'Page 3', exact:true }).dblclick();
  await expect(pageField(page)).toHaveValue('3');
  await expect(pdf(page).getByRole('region',{name:'Thumbnails',exact:true})).toBeVisible();
  await pdfCommand(page, 'Thumbnails');
  await expect(pdf(page).getByRole('region',{name:'Thumbnails',exact:true})).not.toBeVisible();
  await pdfCommand(page, 'Search in paper');
  const search = pdf(page).getByRole('dialog',{name:'Search'});
  await search.getByRole('textbox', { name:'Search document…' }).fill('manipulation');
  await expect(search.getByText(/(?:of|\/)\s*5|5\s+(?:match|result)/i).first()).toBeVisible();
  await search.getByRole('button', {name:'Close', exact:true}).click();
  await pdfCommand(page, 'Night page colors');
  await expect(raster(page)).toHaveCSS('filter', /invert/);
  await expect(page.getByRole('button',{name:'PDF options'})).toHaveCSS('filter', 'none');
  await pdfCommand(page, 'Sepia page colors');
  await expect(raster(page)).toHaveCSS('filter', /sepia/);
  await pdfCommand(page, 'Original page colors');
  await expect(raster(page)).toHaveCSS('filter', 'none');
  await pdfCommand(page, 'Rotate clockwise');
  await nav(page, 'Zoom In').click();
  const sessionBeforeMode = await page.locator('.pdf-shell').getAttribute('data-viewer-session');
  await expect(page.getByRole('complementary', {name:'Paper details'})).toBeVisible();
  await page.getByRole('button', {name:'Open full paper details'}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name:'Enter immersive reading'}).click();
  await expect(page.getByRole('complementary', {name:'Library explorer'})).toBeHidden();
  await page.getByRole('button', {name:'Exit immersive reading'}).click();
  expect(await page.locator('.pdf-shell').getAttribute('data-viewer-session')).toBe(sessionBeforeMode);
  const saved = page.waitForEvent('download');
  await page.getByRole('button', {name:'Download PDF (original)', exact:true}).first().click();
  expect((await saved).suggestedFilename()).toMatch(/\.pdf$/);
  await page.setViewportSize({ width: 410, height: 800 });
  await expect(page.getByRole('complementary', {name:'Library explorer'})).toBeHidden();
  await expect(page.getByRole('complementary', {name:'Paper details'})).not.toBeVisible();
  await page.getByRole('button', {name:'Open workspace navigation'}).click();
  await expect(page.getByRole('dialog', {name:'Workspace navigation'})).toBeVisible();
  await expect(page.getByRole('complementary', {name:'Library explorer'})).toBeVisible();
});

test('captures light and dark overview, reader and settings states', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium' || !process.env.ROBOPAPER_SCREENSHOTS);
  test.setTimeout(60_000);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width: 1440, height: 900});
  const output = resolve(process.env.ROBOPAPER_SCREENSHOTS!);
  mkdirSync(output, { recursive: true });
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/#/library');
    await expect(page.getByRole('heading', {name:'Library'})).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.screenshot({path: resolve(output, `overview-${theme}.png`), fullPage: true});
    await page.goto('/#/reader/demo-1');
    await expect(raster(page)).toBeVisible({ timeout: firstRasterTimeout });
    await page.screenshot({path: resolve(output, `reader-${theme}.png`)});
    await page.getByRole('link', {name:'Settings', exact:true}).click();
    await expect(page.getByRole('heading', {name:'GitHub connection'})).toBeVisible();
    await page.screenshot({path: resolve(output, `settings-${theme}.png`), fullPage: true});
  }
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/#/library');
  await page.getByRole('tab', {name:'Folders',exact:true}).click();
  await expect(page.locator('.folder-paper')).toHaveCount(8);
  await page.screenshot({path:resolve(output,'folder-view.png'),fullPage:true});
  await page.getByRole('tab', {name:'Table',exact:true}).click();
  await page.setViewportSize({width:1920,height:1080});
  await page.screenshot({path:resolve(output,'overview-wide.png')});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({ timeout: firstRasterTimeout });
  await page.screenshot({path:resolve(output,'reader-wide.png')});
  await pdfCommand(page, 'Night page colors');
  await expect(raster(page)).toHaveCSS('filter',/invert/);
  await page.screenshot({path:resolve(output,'pdf-night.png')});
  await page.setViewportSize({width:430,height:900});
  await page.screenshot({path:resolve(output,'reader-narrow.png')});

});

test('applies and remembers manual and system theme settings', async ({ page }) => {
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/#/settings/appearance');
  await page.getByRole('button', { name: /^dark$/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: /^light$/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: /^system$/i }).click();
  await page.emulateMedia({colorScheme:'dark'});
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('copies text selected on an EmbedPDF page', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium');
  test.setTimeout(60_000);
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({ timeout: firstRasterTimeout });
  const box = await pdf(page).locator('div[style*="--epdf-page-background"]').first().boundingBox();
  expect(box).toBeTruthy();
  const x = box!.x + box!.width * .077;
  const y = box!.y + box!.height * .056;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + box!.width * .31, y, {steps:20});
  await page.mouse.up();
  await expect(pdf(page).getByRole('toolbar', {name:'Text selection actions'})).toBeVisible();
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+c' : 'Control+c');
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('ROBOPAPER TEST FIXTURE');
});

test('remembers a GitHub connection across reloads and forgets it on disconnect', async ({ page }) => {
  await mockGitHub(page, {...fixtureLibrary, papers: fixtureLibrary.papers.slice(0, 1)});
  await page.goto('/#/settings');
  await expect(page.getByRole('heading', {name: 'GitHub connection'})).toBeVisible();
  await expect(page.getByText('Connected', {exact: true})).toBeVisible();
  await page.getByRole('button', {name: 'Disconnect'}).click();
  await expect(page.getByText('Disconnected from GitHub')).toBeVisible();
  await page.getByLabel('Personal access token').fill('not-a-real-token');
  await page.getByRole('checkbox', {name: /Remember this device/}).check();
  await page.getByRole('button', {name: 'Connect', exact: true}).click();
  await expect(page.getByText('Connected as @tester.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('rp:github-connection'))).toContain('"version":1');

  await page.reload();
  await expect(page.locator('.v1-profile-status')).toContainText('connected');
  await page.goto('/#/library');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);

  await page.goto('/#/settings');
  await page.getByRole('checkbox', {name: /Remember this device/}).uncheck();
  expect(await page.evaluate(() => localStorage.getItem('rp:github-connection'))).toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem('rp:github-connection'))).not.toBeNull();
  await page.reload();
  await expect(page.locator('.v1-profile-status')).toContainText('connected');

  await page.goto('/#/settings');
  await page.getByRole('button', {name: 'Disconnect'}).click();
  await expect(page.getByText('Disconnected from GitHub')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('rp:github-connection'))).toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem('rp:github-connection'))).toBeNull();
});

test('uses the native shell and combines facets without making write requests', async ({ page }) => {
  const outbound: string[] = [];
  page.on('request', request => { if (request.url().startsWith('https://api.github.com/') && !['GET','OPTIONS'].includes(request.method())) outbound.push(request.method()); });
  await page.goto('/#/library');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading',{name:'Library'})).toBeVisible();
  await expect(page.locator('[data-slot=sidebar]')).not.toContainText('RoboPaper/paper-library');
  await expect(page.locator('[data-slot=sidebar]').getByRole('button', {name:/^Important/})).toHaveCount(0);
  await expect(page.getByRole('banner')).toHaveCount(0);
  await expect(main.getByRole('button',{name:'Add paper',exact:true})).toHaveCount(1);
  await expect(page.getByRole('button',{name:/Collapse sidebar|Expand sidebar/})).toHaveCount(0);
  await expect(page.locator('[data-slot=sidebar][data-state=expanded]')).toBeVisible();
  const facet = main.getByRole('button',{name:'Status filter',exact:true});
  await facet.click();
  const search = page.getByPlaceholder('Status',{exact:true});
  await search.fill('unread');
  await page.getByRole('option',{name:/^Unread/}).click();
  await search.clear();
  await page.getByRole('option',{name:/^Reading/}).click();
  await page.keyboard.press('Escape');
  await expect(main.getByRole('table').locator('tbody tr')).toHaveCount(6);
  await main.getByRole('button',{name:'Clear filters',exact:true}).click();
  await expect(main.getByRole('table').locator('tbody tr')).toHaveCount(8);
  await main.getByRole('button',{name:'Open paper actions'}).first().click();
  await expect(page.getByRole('menuitem',{name:'Move to collection'})).toBeEnabled();
  await expect(page.getByRole('menuitem',{name:'Copy BibTeX'})).toBeVisible();
  await page.keyboard.press('Escape');
  await main.getByRole('button',{name:'Add paper',exact:true}).click();
  const add = page.getByRole('dialog',{name:'Add paper'});
  await expect(add.getByRole('tab',{name:'Import arXiv'})).toHaveAttribute('aria-selected','true');
  await expect(add.getByRole('link',{name:'Connect GitHub to save'})).toHaveCount(0);
  await add.getByRole('tab',{name:'Import arXiv'}).click();
  await add.getByLabel('arXiv URL or identifier').fill('2212.06817v1');
  await expect(add.getByRole('button',{name:'Fetch metadata'})).toBeEnabled();
  await page.keyboard.press('Escape');
  expect(outbound).toEqual([]);
});


test('reopens a tab at its saved page and keeps the PDF interactive after switching', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  const tabs = page.getByRole('tablist', {name:'Open papers'});
  const fieldnotes = page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/});
  await expect(fieldnotes.getByRole('button', {name:'1 / 5'})).toBeVisible({timeout: firstRasterTimeout});
  await fieldnotes.getByRole('button', {name:'Next Page'}).click();
  await expect(fieldnotes.getByRole('button', {name:'2 / 5'})).toBeVisible();

  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  await sidebar.getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(tabs.getByRole('tab')).toHaveCount(2);
  await page.getByRole('tabpanel', {name:/^Touch before Motion/}).getByRole('button', {name:'Next Page'}).click();
  await expect(page.getByRole('tabpanel', {name:/^Touch before Motion/}).getByRole('button', {name:'2 / 5'})).toBeVisible();

  await tabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(fieldnotes.getByRole('button', {name:'2 / 5'})).toBeVisible();
  await expect(page.getByRole('tabpanel', {name:/^Touch before Motion/})).toHaveCount(0);
  await expect(page.locator('embedpdf-viewer')).toHaveCount(1);
  await fieldnotes.getByRole('button', {name:'Next Page'}).click();
  await expect(fieldnotes.getByRole('button', {name:'3 / 5'})).toBeVisible();

  await tabs.getByRole('tab', {name:/^Touch before Motion/}).click();
  await expect(page.getByRole('tabpanel', {name:/^Touch before Motion/}).getByRole('button', {name:'2 / 5'})).toBeVisible();
  await expect(page.locator('embedpdf-viewer')).toHaveCount(1);
});

test('restores open tabs after reload and closes inactive tabs without changing the route', async ({ page }) => {
  await page.goto('/#/library');
  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  await sidebar.getByRole('button', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await sidebar.getByRole('button', {name:/^Touch before Motion/}).click();
  const tabs = page.getByRole('tablist', {name:'Open papers'});
  await expect(tabs.getByRole('tab')).toHaveCount(2);

  await page.reload();
  await expect(page).toHaveURL(/#\/reader\/demo-2$/);
  await expect(tabs.getByRole('tab')).toHaveCount(2);
  await expect(tabs.getByRole('tab', {name:/^Touch before Motion/})).toHaveAttribute('aria-selected', 'true');

  await tabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).click({button:'middle'});
  await expect(tabs.getByRole('tab')).toHaveCount(1);
  await expect(page).toHaveURL(/#\/reader\/demo-2$/);

  await tabs.getByRole('button', {name:/^Close Touch before Motion/}).click();
  await expect(tabs).toHaveCount(0);
  await expect(page.getByRole('heading', {name:'Open a paper'})).toBeVisible();
});

test('returns to the old PDF and keeps scrolling after opening a new paper', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  const tabs = page.getByRole('tablist', {name:'Open papers'});
  const fieldnotes = page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/});
  await expect(fieldnotes.getByRole('button', {name:'1 / 5'})).toBeVisible({timeout:firstRasterTimeout});
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});

  await page.mouse.move(700, 420);
  for (let index = 0; index < 5; index++) {
    await page.mouse.wheel(0, 450);
    await page.waitForTimeout(200);
  }
  await expect(fieldnotes.getByRole('button', {name:/^[2-5] \/ 5$/})).toBeVisible();

  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  await sidebar.getByRole('button', {name:/^Touch before Motion/}).click();
  const touch = page.getByRole('tabpanel', {name:/^Touch before Motion/});
  await expect(touch.getByRole('button', {name:'1 / 5'})).toBeVisible({timeout:firstRasterTimeout});
  await expect(tabs.getByRole('tab')).toHaveCount(2);

  await tabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(fieldnotes.getByRole('button', {name:/^[2-5] \/ 5$/})).toBeVisible({timeout:firstRasterTimeout});
  const box = await page.locator('embedpdf-viewer').boundingBox();
  expect(box).toBeTruthy();
  expect(box!.width).toBeGreaterThan(600);
  expect(box!.height).toBeGreaterThan(500);
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});

  const before = await fieldnotes.getByRole('button', {name:/\/ 5$/}).textContent();
  await page.mouse.move(700, 420);
  for (let index = 0; index < 4; index++) {
    await page.mouse.wheel(0, 450);
    await page.waitForTimeout(200);
  }
  await expect.poll(async () => fieldnotes.getByRole('button', {name:/\/ 5$/}).textContent()).not.toBe(before);
  await expect(page.locator('embedpdf-viewer')).toHaveCount(1);
});

test('restores the exact page position and zoom after switching reading tabs', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  const tabs = page.getByRole('tablist', {name:'Open papers'});
  const fieldnotes = page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/});
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await nav(page, 'Next Page').click();
  await nav(page, 'Next Page').click();
  await expect(pageField(page)).toHaveValue('3');
  await nav(page, 'Zoom In').click();
  await nav(page, 'Zoom In').click();
  await page.mouse.move(700, 420);
  await page.mouse.wheel(0, 260);
  await page.waitForTimeout(800);

  const pageFrames = () => pdf(page).locator('div[style*="--epdf-page-background"]');
  const positions = async () => {
    const result: {x:number;y:number;width:number;height:number}[] = [];
    for (let index = 0; index < await pageFrames().count(); index++) {
      const box = await pageFrames().nth(index).boundingBox();
      if (box) result.push({x:box.x, y:box.y, width:box.width, height:box.height});
    }
    return result;
  };
  const pageNumber = async () => fieldnotes.getByRole('button', {name:/\/ 5$/}).textContent();
  const beforePositions = await positions();
  const beforePage = await pageNumber();
  // EmbedPDF virtualizes offscreen pages; the overscan count is not a view-state contract.
  expect(beforePositions.length).toBeGreaterThan(0);

  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  await sidebar.getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(page.getByRole('tabpanel', {name:/^Touch before Motion/})).toBeVisible();
  await expect(tabs.getByRole('tab')).toHaveCount(2);
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});

  await tabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await expect.poll(pageNumber).toBe(beforePage);
  const afterPositions = await positions();
  expect(afterPositions.length).toBe(beforePositions.length);
  afterPositions.forEach((after, index) => {
    const before = beforePositions[index];
    expect(after.x).toBeCloseTo(before.x, 0);
    expect(after.y).toBeCloseTo(before.y, 0);
    expect(after.width).toBeCloseTo(before.width, 0);
    expect(after.height).toBeCloseTo(before.height, 0);
  });
});

test('switches cached papers without downloading, reinitializing or remounting the viewer', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  const pdfRequests: string[] = [];
  page.on('request', request => { if (request.url().includes('/contents/pdfs/')) pdfRequests.push(request.url()); });
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const shell = page.locator('section.pdf-shell');
  const viewerSession = await shell.getAttribute('data-viewer-session');
  expect(viewerSession).toBeTruthy();
  await expect(shell).toHaveAttribute('data-open-documents', '1');
  await expect(shell).toHaveAttribute('data-document-opens', '1');

  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  const tabs = page.getByRole('tablist', {name:'Open papers'});
  await sidebar.getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(page.getByRole('tabpanel', {name:/^Touch before Motion/}).getByRole('button', {name:'1 / 5'})).toBeVisible({timeout:firstRasterTimeout});
  await expect(shell).toHaveAttribute('data-open-documents', '2');
  await expect(shell).toHaveAttribute('data-document-opens', '2');
  await expect.poll(() => pdfRequests.length).toBe(2);

  const started = Date.now();
  await tabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/}).getByRole('button', {name:'1 / 5'})).toBeVisible();
  const switchMs = Date.now() - started;
  await expect.poll(() => pdfRequests.length).toBe(2);
  await expect(shell).toHaveAttribute('data-open-documents', '2');
  await expect(shell).toHaveAttribute('data-document-opens', '2');
  await expect(page.locator('embedpdf-viewer')).toHaveCount(1);
  expect(await shell.getAttribute('data-viewer-session')).toBe(viewerSession);
  expect(switchMs).toBeLessThan(1500);
});

test('keeps the last paper and a bounded document set during rapid switching', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  for (const name of [/^Touch before Motion/, /^Learning Interactive World Models/, /^DexBench/, /^Adapting Visuomotor/, /^From Language Plans/]) {
    await sidebar.getByRole('button', {name}).click();
  }
  await expect(page).toHaveURL(/#\/reader\/demo-6$/);
  const shell = page.locator('section.pdf-shell');
  await expect.poll(async () => Number(await shell.getAttribute('data-open-documents'))).toBe(4);
  await expect(page.getByRole('tabpanel', {name:/^From Language Plans/}).getByRole('button', {name:'1 / 5'})).toBeVisible({timeout:firstRasterTimeout});
  await expect(page.getByRole('tablist', {name:'Open papers'}).getByRole('tab')).toHaveCount(6);
  await expect(page.getByText('Unable to open this PDF')).toHaveCount(0);
  expect(Number(await shell.getAttribute('data-document-opens'))).toBeGreaterThanOrEqual(4);

  await page.getByRole('tablist', {name:'Open papers'}).getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/}).getByRole('button', {name:'1 / 5'})).toBeVisible({timeout:firstRasterTimeout});
  await expect(page.locator('embedpdf-viewer')).toHaveCount(1);
});

test('evicts the least-recently-used document and restores its exact view when reopened', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  const fieldnotes = page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/});
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await nav(page, 'Next Page').click();
  await nav(page, 'Next Page').click();
  await expect(pageField(page)).toHaveValue('3');
  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  const tabs = page.getByRole('tablist', {name:'Open papers'});
  for (const [index, name] of [/^Touch before Motion/, /^Learning Interactive World Models/, /^DexBench/, /^Adapting Visuomotor/].entries()) {
    await sidebar.getByRole('button', {name}).click();
    await expect(tabs.getByRole('tab')).toHaveCount(index + 2);
  }
  const shell = page.locator('section.pdf-shell');
  await expect.poll(async () => Number(await shell.getAttribute('data-open-documents'))).toBe(4);
  const opensBefore = Number(await shell.getAttribute('data-document-opens'));

  await tabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(fieldnotes.getByRole('button', {name:'3 / 5'})).toBeVisible({timeout:firstRasterTimeout});
  await expect.poll(async () => Number(await shell.getAttribute('data-document-opens'))).toBeGreaterThan(opensBefore);
  await expect(shell).toHaveAttribute('data-open-documents', '4');
});

test('restores a paper after reload and after leaving the reader', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  const fieldnotes = page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/});
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await nav(page, 'Next Page').click();
  await nav(page, 'Next Page').click();
  await nav(page, 'Zoom In').click();
  await page.mouse.move(700, 420);
  await page.mouse.wheel(0, 260);
  await page.waitForTimeout(500);
  const frames = () => pdf(page).locator('div[style*="--epdf-page-background"]');
  const positions = async () => {
    const result: {x:number;y:number;width:number;height:number}[] = [];
    for (let index = 0; index < await frames().count(); index++) {
      const box = await frames().nth(index).boundingBox();
      if (box) result.push({x:box.x, y:box.y, width:box.width, height:box.height});
    }
    return result;
  };
  const before = await positions();
  const beforePage = await fieldnotes.getByRole('button', {name:/\/ 5$/}).textContent();
  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  await sidebar.getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(page.getByRole('tabpanel', {name:/^Touch before Motion/})).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/#\/reader\/demo-2$/);
  await expect(page.getByRole('tabpanel', {name:/^Touch before Motion/}).getByRole('button', {name:'1 / 5'})).toBeVisible({timeout:firstRasterTimeout});
  await page.getByRole('tablist', {name:'Open papers'}).getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect.poll(async () => fieldnotes.getByRole('button', {name:/\/ 5$/}).textContent()).toBe(beforePage);
  await page.waitForTimeout(400);
  const afterReload = await positions();
  expect(afterReload.length).toBe(before.length);
  afterReload.forEach((position, index) => {
    expect(position.x).toBeCloseTo(before[index].x, 0);
    expect(position.y).toBeCloseTo(before[index].y, 0);
    expect(position.width).toBeCloseTo(before[index].width, 0);
    expect(position.height).toBeCloseTo(before[index].height, 0);
  });

  await page.getByRole('link', {name:'RoboPaper home'}).click();
  await expect(page.getByRole('heading', {name:'Overview'})).toBeVisible();
  await sidebar.getByRole('button', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(fieldnotes.getByRole('button', {name:beforePage!})).toBeVisible({timeout:firstRasterTimeout});
});

test('keeps the active paper and its page after a resize', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  const fieldnotes = page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/});
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await nav(page, 'Next Page').click();
  await nav(page, 'Next Page').click();
  await expect(pageField(page)).toHaveValue('3');
  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  await sidebar.getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(page.getByRole('tabpanel', {name:/^Touch before Motion/})).toBeVisible();
  await page.setViewportSize({width:1180,height:760});
  await page.getByRole('tablist', {name:'Open papers'}).getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(fieldnotes.getByRole('button', {name:'3 / 5'})).toBeVisible({timeout:firstRasterTimeout});
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await expect(page.locator('section.pdf-shell')).toHaveAttribute('data-open-documents', '2');
});


test('restores the exact active view after a page refresh', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  const fieldnotes = page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/});
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await nav(page, 'Next Page').click();
  await nav(page, 'Next Page').click();
  await nav(page, 'Zoom In').click();
  await page.mouse.move(700, 420);
  await page.mouse.wheel(0, 260);
  await page.waitForTimeout(600);
  const frames = () => pdf(page).locator('div[style*="--epdf-page-background"]');
  const positions = async () => {
    const result: {x:number;y:number;width:number;height:number}[] = [];
    for (let index = 0; index < await frames().count(); index++) {
      const box = await frames().nth(index).boundingBox();
      if (box) result.push({x:box.x, y:box.y, width:box.width, height:box.height});
    }
    return result;
  };
  const before = await positions();
  const beforePage = await fieldnotes.getByRole('button', {name:/\/ 5$/}).textContent();
  await page.reload();
  await expect(page).toHaveURL(/#\/reader\/demo-1$/);
  await expect.poll(async () => fieldnotes.getByRole('button', {name:/\/ 5$/}).textContent()).toBe(beforePage);
  await page.waitForTimeout(400);
  const after = await positions();
  expect(after.length).toBe(before.length);
  after.forEach((position, index) => {
    expect(position.x).toBeCloseTo(before[index].x, 0);
    expect(position.y).toBeCloseTo(before[index].y, 0);
    expect(position.width).toBeCloseTo(before[index].width, 0);
    expect(position.height).toBeCloseTo(before[index].height, 0);
  });
});

test('closing a paper resets its next open to the first page and default zoom', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  const fieldnotes = page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/});
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const frames = () => pdf(page).locator('div[style*="--epdf-page-background"]');
  const frameWidth = async () => (await frames().first().boundingBox())?.width ?? 0;
  const defaultWidth = await frameWidth();

  await nav(page, 'Next Page').click();
  await expect(fieldnotes.getByRole('button', {name:'2 / 5'})).toBeVisible();
  await nav(page, 'Next Page').click();
  await expect(fieldnotes.getByRole('button', {name:'3 / 5'})).toBeVisible();
  await nav(page, 'Zoom In').click();
  await nav(page, 'Zoom In').click();
  const zoomedWidth = await frameWidth();
  expect(zoomedWidth).toBeGreaterThan(defaultWidth);

  const sidebar = page.getByRole('complementary', {name:'Library explorer'});
  const tabs = page.getByRole('tablist', {name:'Open papers'});
  await sidebar.getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(page.getByRole('tabpanel', {name:/^Touch before Motion/})).toBeVisible({timeout:firstRasterTimeout});
  await tabs.getByRole('button', {name:/^Close Fieldnotes: A Generalist Policy/}).click();
  await expect(tabs.getByRole('tab')).toHaveCount(1);
  await expect(page).toHaveURL(/#\/reader\/demo-2$/);
  await page.reload();
  await expect(page).toHaveURL(/#\/reader\/demo-2$/);
  await expect(page.getByRole('tabpanel', {name:/^Touch before Motion/})).toBeVisible({timeout:firstRasterTimeout});

  await sidebar.getByRole('button', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/}).getByRole('button', {name:'1 / 5'})).toBeVisible({timeout:firstRasterTimeout});
  await expect.poll(frameWidth).toBeCloseTo(defaultWidth, 0);

  await tabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).click({button:'middle'});
  await expect(tabs.getByRole('tab')).toHaveCount(1);
  await expect(page).toHaveURL(/#\/reader\/demo-2$/);
  await sidebar.getByRole('button', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/}).getByRole('button', {name:'1 / 5'})).toBeVisible({timeout:firstRasterTimeout});
  await expect.poll(frameWidth).toBeCloseTo(defaultWidth, 0);
});

test('closing the only tab resets the paper when it is reopened', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  const fieldnotes = page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/});
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const frames = () => pdf(page).locator('div[style*="--epdf-page-background"]');
  const frameWidth = async () => (await frames().first().boundingBox())?.width ?? 0;
  const defaultWidth = await frameWidth();
  await expect(pageField(page)).toHaveValue('1');
  await nav(page, 'Next Page').click();
  await expect(fieldnotes.getByRole('button', {name:'2 / 5'})).toBeVisible();
  await nav(page, 'Zoom In').click();
  await page.getByRole('tablist', {name:'Open papers'}).getByRole('tab').click({button:'middle'});
  await expect(page).toHaveURL(/#\/reader$/);
  await expect(page.getByRole('tablist', {name:'Open papers'})).toHaveCount(0);
  await page.getByRole('complementary', {name:'Library explorer'}).getByRole('button', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(page.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/}).getByRole('button', {name:'1 / 5'})).toBeVisible({timeout:firstRasterTimeout});
  await expect.poll(frameWidth).toBeCloseTo(defaultWidth, 0);
});

test('splits reading into two independent tabbed panes', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const toggle = page.getByRole('switch', {name:'Split view'});
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');

  const left = page.getByRole('region', {name:'Reading pane 1'});
  const right = page.getByRole('region', {name:'Reading pane 2'});
  const leftTabs = left.getByRole('tablist', {name:'Open papers (left)'});
  const rightTabs = right.getByRole('tablist', {name:'Open papers (right)'});
  await expect(left).toBeVisible();
  await expect(right).toBeVisible();
  await expect(leftTabs.getByRole('tab')).toHaveCount(1);
  await expect(rightTabs.getByRole('tab')).toHaveCount(0);
  await expect(page.locator('embedpdf-viewer')).toHaveCount(1);

  await right.getByText('Click this pane, then open a paper from the library').click();
  await expect(right).toHaveAttribute('data-active', 'true');
  await expect(left).toHaveAttribute('data-active', 'false');

  await page.getByRole('complementary', {name:'Library explorer'}).getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(page).toHaveURL(/#\/reader\/demo-2$/);
  await expect(leftTabs.getByRole('tab')).toHaveCount(1);
  await expect(rightTabs.getByRole('tab')).toHaveCount(1);
  await expect(leftTabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/})).toHaveAttribute('aria-selected', 'true');
  await expect(rightTabs.getByRole('tab', {name:/^Touch before Motion/})).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('embedpdf-viewer')).toHaveCount(2);

  const leftPdf = left.locator('embedpdf-viewer');
  const rightPdf = right.locator('embedpdf-viewer');
  await leftPdf.click({position:{x:200,y:200}});
  await expect(left).toHaveAttribute('data-active', 'true');
  await expect(right).toHaveAttribute('data-active', 'false');
  await rightPdf.click({position:{x:200,y:200}});
  await expect(right).toHaveAttribute('data-active', 'true');
  await expect(left).toHaveAttribute('data-active', 'false');
  await expect(right.getByRole('tabpanel', {name:/^Touch before Motion/})).toBeVisible();
  await expect(left.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/})).toBeVisible();
  await expect(left.locator('.v1-page-field input')).toHaveValue('1');
  await right.getByRole('button', {name:'Next page', exact:true}).click();
  await expect(right.locator('.v1-page-field input')).toHaveValue('2');
  await expect(left.locator('.v1-page-field input')).toHaveValue('1');

  await rightTabs.getByRole('button', {name:/^Close Touch before Motion/}).click();
  await expect(rightTabs.getByRole('tab')).toHaveCount(0);
  await expect(page).toHaveURL(/#\/reader\/demo-1$/);
  await expect(left).toHaveAttribute('data-active', 'true');
  await expect(right.getByText('Click this pane, then open a paper from the library')).toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  const singleTabs = page.getByRole('tablist', {name:'Open papers'});
  await expect(singleTabs.getByRole('tab')).toHaveCount(1);
  await expect(page.locator('embedpdf-viewer')).toHaveCount(1);
  await expect(page).toHaveURL(/#\/reader\/demo-1$/);
});

test('drags a paper tab from the left pane to the right pane', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await nav(page, 'Next Page').click();
  await expect(pageField(page)).toHaveValue('2');
  await nav(page, 'Next Page').click();
  await expect(pageField(page)).toHaveValue('3');
  await page.getByRole('complementary', {name:'Library explorer'}).getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(page).toHaveURL(/#\/reader\/demo-2$/);
  await page.getByRole('switch', {name:'Split view'}).click();

  const left = page.getByRole('region', {name:'Reading pane 1'});
  const right = page.getByRole('region', {name:'Reading pane 2'});
  const leftTabs = left.getByRole('tablist', {name:'Open papers (left)'});
  const rightTabs = right.getByRole('tablist', {name:'Open papers (right)'});
  await expect(leftTabs.getByRole('tab')).toHaveCount(2);
  await expect(rightTabs.getByRole('tab')).toHaveCount(0);

  await leftTabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).dragTo(right);
  await expect(leftTabs.getByRole('tab')).toHaveCount(1);
  await expect(rightTabs.getByRole('tab')).toHaveCount(1);
  await expect(leftTabs.getByRole('tab', {name:/^Touch before Motion/})).toHaveAttribute('aria-selected', 'true');
  await expect(rightTabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/})).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/#\/reader\/demo-1$/);
  await expect(right.getByRole('tabpanel', {name:/^Fieldnotes: A Generalist Policy/})).toBeVisible();
  await expect(left.getByRole('tabpanel', {name:/^Touch before Motion/})).toBeVisible();
  await expect(page.locator('embedpdf-viewer')).toHaveCount(2);
  await expect(right.locator('.v1-page-field input')).toHaveValue('3', {timeout:firstRasterTimeout});

  await page.reload();
  await expect(page.getByRole('switch', {name:'Split view'})).toHaveAttribute('aria-checked', 'true');
  const reloadedLeft = page.getByRole('region', {name:'Reading pane 1'});
  const reloadedRight = page.getByRole('region', {name:'Reading pane 2'});
  await expect(reloadedLeft.getByRole('tablist', {name:'Open papers (left)'}).getByRole('tab')).toHaveCount(1);
  await expect(reloadedRight.getByRole('tablist', {name:'Open papers (right)'}).getByRole('tab')).toHaveCount(1);
  await expect(reloadedRight.getByRole('tablist', {name:'Open papers (right)'}).getByRole('tab', {name:/^Fieldnotes/})).toHaveAttribute('aria-selected', 'true');

  await reloadedRight.getByRole('tablist', {name:'Open papers (right)'}).getByRole('tab', {name:/^Fieldnotes/}).dragTo(reloadedLeft);
  await expect(reloadedLeft.getByRole('tablist', {name:'Open papers (left)'}).getByRole('tab')).toHaveCount(2);
  await expect(reloadedRight.getByRole('tablist', {name:'Open papers (right)'}).getByRole('tab')).toHaveCount(0);

  await page.getByRole('switch', {name:'Split view'}).click();
  await expect(page.getByRole('tablist', {name:'Open papers'}).getByRole('tab')).toHaveCount(2);
  await expect(page.locator('embedpdf-viewer')).toHaveCount(1);
});

test('opens a library paper in the clicked pane and leaves the other pane untouched', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await page.getByRole('switch', {name:'Split view'}).click();
  const left = page.getByRole('region', {name:'Reading pane 1'});
  const right = page.getByRole('region', {name:'Reading pane 2'});
  const leftTabs = left.getByRole('tablist', {name:'Open papers (left)'});
  const rightTabs = right.getByRole('tablist', {name:'Open papers (right)'});
  await right.getByText('Click this pane, then open a paper from the library').click();
  await page.getByRole('complementary', {name:'Library explorer'}).getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(rightTabs.getByRole('tab', {name:/^Touch before Motion/})).toHaveAttribute('aria-selected', 'true');
  await expect(page).toHaveURL(/#\/reader\/demo-2$/);

  await left.locator('embedpdf-viewer').click({position:{x:200,y:200}});
  await expect(left).toHaveAttribute('data-active', 'true');
  await page.getByRole('complementary', {name:'Library explorer'}).getByRole('button', {name:/^Learning Interactive World Models/}).click();
  await expect(page).toHaveURL(/#\/reader\/demo-3$/);
  await expect(leftTabs.getByRole('tab')).toHaveCount(2);
  await expect(rightTabs.getByRole('tab')).toHaveCount(1);
  await expect(leftTabs.getByRole('tab', {name:/^Learning Interactive World Models/})).toHaveAttribute('aria-selected', 'true');
  await expect(rightTabs.getByRole('tab', {name:/^Touch before Motion/})).toHaveAttribute('aria-selected', 'true');
  await expect(left.getByRole('tabpanel', {name:/^Learning Interactive World Models/})).toBeVisible();
  await expect(right.getByRole('tabpanel', {name:/^Touch before Motion/})).toBeVisible();

  await leftTabs.getByRole('button', {name:/^Close Learning Interactive World Models/}).click();
  await expect(leftTabs.getByRole('tab')).toHaveCount(1);
  await expect(rightTabs.getByRole('tab')).toHaveCount(1);
  await expect(page).toHaveURL(/#\/reader\/demo-1$/);
  await expect(right.getByRole('tabpanel', {name:/^Touch before Motion/})).toBeVisible();
});

test('closing the routed tab does not reopen it', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await page.getByRole('switch', {name:'Split view'}).click();
  const left = page.getByRole('region', {name:'Reading pane 1'});
  const right = page.getByRole('region', {name:'Reading pane 2'});
  const leftTabs = left.getByRole('tablist', {name:'Open papers (left)'});
  const rightTabs = right.getByRole('tablist', {name:'Open papers (right)'});
  await right.getByText('Click this pane, then open a paper from the library').click();
  await expect(right).toHaveAttribute('data-active', 'true');
  await leftTabs.getByRole('button', {name:/^Close Fieldnotes: A Generalist Policy/}).click();
  await expect(page).toHaveURL(/#\/reader$/);
  await expect(leftTabs.getByRole('tab')).toHaveCount(0);
  await expect(rightTabs.getByRole('tab')).toHaveCount(0);
  await page.getByRole('complementary', {name:'Library explorer'}).getByRole('button', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(leftTabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/})).toHaveAttribute('aria-selected', 'true');
  await expect(rightTabs.getByRole('tab')).toHaveCount(0);
});

test('keeps the two-pane arrangement and position when toggling single and split', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await nav(page, 'Next Page').click();
  await expect(pageField(page)).toHaveValue('2');
  await nav(page, 'Next Page').click();
  await expect(pageField(page)).toHaveValue('3');
  await page.getByRole('complementary', {name:'Library explorer'}).getByRole('button', {name:/^Touch before Motion/}).click();
  const toggle = page.getByRole('switch', {name:'Split view'});
  await toggle.click();
  const left = page.getByRole('region', {name:'Reading pane 1'});
  const right = page.getByRole('region', {name:'Reading pane 2'});
  const leftTabs = left.getByRole('tablist', {name:'Open papers (left)'});
  const rightTabs = right.getByRole('tablist', {name:'Open papers (right)'});
  await leftTabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).dragTo(right);
  await expect(rightTabs.getByRole('tab', {name:/^Fieldnotes/})).toHaveAttribute('aria-selected', 'true');
  await expect(right.locator('.v1-page-field input')).toHaveValue('3', {timeout:firstRasterTimeout});

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('tablist', {name:'Open papers'}).getByRole('tab')).toHaveCount(2);
  await expect(page.locator('.v1-page-field input')).toHaveValue('3', {timeout:firstRasterTimeout});

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(leftTabs.getByRole('tab')).toHaveCount(1);
  await expect(rightTabs.getByRole('tab')).toHaveCount(1);
  await expect(rightTabs.getByRole('tab', {name:/^Fieldnotes/})).toHaveAttribute('aria-selected', 'true');
  await expect(right.locator('.v1-page-field input')).toHaveValue('3', {timeout:firstRasterTimeout});
});

test('closing a split pane tab resets its next open', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await nav(page, 'Next Page').click();
  await expect(pageField(page)).toHaveValue('2');
  await nav(page, 'Next Page').click();
  await expect(pageField(page)).toHaveValue('3');
  await page.getByRole('switch', {name:'Split view'}).click();
  const left = page.getByRole('region', {name:'Reading pane 1'});
  const right = page.getByRole('region', {name:'Reading pane 2'});
  const rightTabs = right.getByRole('tablist', {name:'Open papers (right)'});
  await left.getByRole('tablist', {name:'Open papers (left)'}).getByRole('tab', {name:/^Fieldnotes/}).dragTo(right);
  await expect(rightTabs.getByRole('tab', {name:/^Fieldnotes/})).toHaveAttribute('aria-selected', 'true');
  await expect(right.locator('.v1-page-field input')).toHaveValue('3', {timeout:firstRasterTimeout});

  await rightTabs.getByRole('button', {name:/^Close Fieldnotes/}).click();
  await expect(page).toHaveURL(/#\/reader$/);
  await expect(rightTabs.getByRole('tab')).toHaveCount(0);
  await page.getByRole('complementary', {name:'Library explorer'}).getByRole('button', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(rightTabs.getByRole('tab', {name:/^Fieldnotes/})).toHaveAttribute('aria-selected', 'true');
  await expect(right.locator('.v1-page-field input')).toHaveValue('1', {timeout:firstRasterTimeout});
});

test('keeps PDF actions inside the PDF toolbar', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const bar = page.getByRole('toolbar',{name:/PDF controls/});
  const download = bar.getByRole('button',{name:'Download PDF (original)'});
  const barBox = await bar.boundingBox();
  const downloadBox = await download.boundingBox();
  const stageBox = await page.locator('.embedpdf-stage').boundingBox();
  expect(barBox && downloadBox && stageBox).toBeTruthy();
  expect(downloadBox!.y).toBeGreaterThanOrEqual(barBox!.y);
  expect(downloadBox!.y + downloadBox!.height).toBeLessThanOrEqual(barBox!.y + barBox!.height + 1);
  expect(stageBox!.y).toBeCloseTo(barBox!.y + barBox!.height, 0);

  await page.getByRole('switch', {name:'Split view'}).click();
  const left = page.getByRole('region', {name:'Reading pane 1'});
  const right = page.getByRole('region', {name:'Reading pane 2'});
  await right.getByText('Click this pane, then open a paper from the library').click();
  await page.getByRole('complementary',{name:'Library explorer'}).getByRole('button',{name:/^Touch before Motion/}).click();
  await expect(right.locator('.v1-page-field')).toContainText('/ 5', {timeout:firstRasterTimeout});
  for (const pane of [left, right]) {
    const paneBar = pane.getByRole('toolbar',{name:/PDF controls/});
    const paneDownload = paneBar.getByRole('button',{name:'Download PDF (original)'});
    const barBox = await paneBar.boundingBox();
    const downloadBox = await paneDownload.boundingBox();
    const stageBox = await pane.locator('.embedpdf-stage').boundingBox();
    expect(barBox && downloadBox && stageBox).toBeTruthy();
    expect(downloadBox!.y).toBeGreaterThanOrEqual(barBox!.y);
    expect(downloadBox!.y + downloadBox!.height).toBeLessThanOrEqual(barBox!.y + barBox!.height + 1);
    expect(stageBox!.y).toBeCloseTo(barBox!.y + barBox!.height, 0);
  }
});
test('serves the brand identity and keeps theme-color in sync', async ({ page, request }) => {
  const assets = ['/favicon.ico', '/robopaper-icon.svg', '/robopaper-icon-dark.svg', '/robopaper-horizontal-editable.svg', '/robopaper-horizontal-dark.svg'];
  for (const src of assets) {
    const response = await request.get(src);
    expect(response.ok(), `${src} should be served`).toBeTruthy();
    expect((await response.body()).byteLength, `${src} should not be empty`).toBeGreaterThan(300);
  }
  await page.goto('/#/library');
  await expect(page).toHaveTitle('RoboPaper — Personal Research Workspace');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f6f6f7');
  await expect(page.locator('link[rel="icon"][href="/favicon.ico"]')).toHaveCount(1);
  const home = page.getByRole('link', {name:'RoboPaper home'});
  await expect(home).toBeVisible();
  await expect(home.getByText('RoboPaper', {exact:true})).toBeVisible();
  await page.getByRole('button', {name:'Toggle theme'}).click();
  await page.getByRole('menuitem', {name:'Dark'}).click();
  await expect(page.locator('html')).toHaveClass(/(^|\s)dark(\s|$)/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0f1011');
  await page.setViewportSize({width:410, height:900});
  await expect(page.locator('.v1-mobile-bar').getByRole('link', {name:'RoboPaper home'})).toBeVisible();
});
test('aligns the full-height sidebar and workspace panels', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({colorScheme});
    await page.goto('/#/library');
    await expect(page.getByRole('heading', {name:'Library',exact:true})).toBeVisible();
    const geometry = await page.evaluate(() => {
      const sidebar = document.querySelector('.v1-sidebar')!.getBoundingClientRect();
      const workspace = document.querySelector('.v1-workspace')!.getBoundingClientRect();
      return { sidebar: {top:sidebar.top,bottom:sidebar.bottom,width:sidebar.width}, workspace:{top:workspace.top,paddingTop:getComputedStyle(document.querySelector('.v1-workspace')!).paddingTop,right:workspace.right}, scrollWidth:document.documentElement.scrollWidth, height:innerHeight, innerWidth };
    });
    expect(geometry.sidebar.top).toBe(0);
    expect(geometry.sidebar.bottom).toBe(geometry.height);
    expect(geometry.sidebar.width).toBeGreaterThanOrEqual(280);
    expect(geometry.sidebar.width).toBeLessThanOrEqual(300);
    expect(geometry.workspace.paddingTop).toBe('0px');
    expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.innerWidth);
  }
});
test('uses a static neutral canvas without wallpaper requests', async ({page}) => {
  const images:string[]=[];
  page.on('request',request=>{if(request.url().includes('/backgrounds/') && request.resourceType()==='image')images.push(request.url());});
  for (const colorScheme of ['light','dark'] as const) {
    await page.emulateMedia({colorScheme});
    await page.goto('/#/library');
    await expect(page.locator('.v1-scene-photo')).toHaveCount(0);
    await expect(page.locator('.app-background')).toHaveCSS('background-image','none');
    await expect(page.locator('.app-background')).toHaveCSS('background-color', colorScheme === 'light' ? 'rgb(246, 246, 247)' : 'rgb(15, 16, 17)');
  }
  expect(images).toEqual([]);
});

test('keeps one PDF session while toggling paper details and split reading', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({width:1440,height:1000});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const stage = page.locator('.pdf-shell').first();
  await nav(page,'Next Page').click();
  await expect(pageField(page)).toHaveValue('2');
  const session = await stage.getAttribute('data-viewer-session');
  const opens = await stage.getAttribute('data-document-opens');
  const context = page.getByRole('complementary',{name:'Paper details'});
  const viewer = page.locator('embedpdf-viewer');
  await expect(context).toBeVisible();
  const wide = (await viewer.boundingBox())!.width;
  await page.getByRole('button',{name:'Hide paper details'}).click();
  await expect(context).toHaveCount(0);
  await expect.poll(async () => (await viewer.boundingBox())!.width).toBeGreaterThan(wide);
  await page.getByRole('button',{name:'Show paper details'}).click();
  await expect(context).toBeVisible();
  await expect(pageField(page)).toHaveValue('2');
  expect(await stage.getAttribute('data-viewer-session')).toBe(session);
  expect(await stage.getAttribute('data-document-opens')).toBe(opens);

  await page.getByRole('switch',{name:'Split view'}).click();
  const left = page.getByRole('region',{name:'Reading pane 1'});
  const right = page.getByRole('region',{name:'Reading pane 2'});
  await right.getByText('Click this pane, then open a paper from the library').click();
  await page.getByRole('complementary',{name:'Library explorer'}).getByRole('button',{name:/^Touch before Motion/}).click();
  await expect(right.locator('embedpdf-viewer').locator('img[src]').first()).toBeVisible({timeout:firstRasterTimeout});
  await expect(left.getByRole('toolbar',{name:/PDF controls/})).toBeVisible();
  await expect(right.getByRole('toolbar',{name:/PDF controls/})).toBeVisible();
  await expect(left.locator('.v1-page-field input')).toHaveValue('2');
});
test('immersive controls wait for focus, menus and inspectors before hiding', async ({page}) => {
  test.setTimeout(45_000);
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const root = page.locator('.v1-reader');
  await page.getByRole('button',{name:'Enter immersive reading'}).click();
  await page.locator('main').focus();
  await page.mouse.move(8,500);
  await expect(root).toHaveAttribute('data-chrome-hidden','true',{timeout:5000});
  await page.mouse.move(400,500);
  await expect(root).toHaveAttribute('data-chrome-hidden','false');
  const info = page.getByRole('button',{name:'Open full paper details'});
  await info.click();
  await page.waitForTimeout(2800);
  await expect(root).toHaveAttribute('data-chrome-hidden','false');
  await page.keyboard.press('Escape');
  await pdfCommand(page, 'Search in paper');
  const search = pdf(page).getByRole('dialog',{name:'Search'});
  await search.getByRole('textbox',{name:'Search document…'}).fill('manipulation');
  await page.waitForTimeout(2800);
  await expect(root).toHaveAttribute('data-chrome-hidden','false');
  await search.getByRole('button',{name:'Close',exact:true}).click();
  await page.locator('main').focus();
  await page.mouse.move(9,500);
  await expect(root).toHaveAttribute('data-chrome-hidden','true',{timeout:5000});
  await page.keyboard.press('Tab');
  await expect(root).toHaveAttribute('data-chrome-hidden','false');
  await page.keyboard.press('Escape');
  await expect(root).toHaveAttribute('data-mode','spatial');
});

test('retains notes drafts when details closes', async ({page}) => {
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const details = page.getByRole('dialog',{name:'Paper details'});
  await page.getByRole('button',{name:'Open full paper details'}).click();
  await details.getByRole('button',{name:'Notes',exact:true}).click();
  await details.getByRole('textbox',{name:'Markdown source'}).fill('A draft kept while reading.');
  await details.getByRole('button',{name:'Close',exact:true}).click();
  await expect(details).toHaveCount(0);
  await page.getByRole('button',{name:'Open full paper details'}).click();
  await details.getByRole('button',{name:'Notes',exact:true}).click();
  await expect(details.getByRole('textbox',{name:'Markdown source'})).toHaveValue('A draft kept while reading.');
});
test('edits core details fields on the active split document and syncs with the library', async ({page}) => {
  const server = await mockGitHub(page,fixtureLibrary,{writable:true});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await page.getByRole('switch',{name:'Split view'}).click();
  const right = page.getByRole('region',{name:'Reading pane 2'});
  await right.getByText('Click this pane, then open a paper from the library').click();
  await page.getByRole('complementary',{name:'Library explorer'}).getByRole('button',{name:/^Touch before Motion/}).click();
  await page.getByRole('button',{name:'Open paper details'}).click();
  const info = page.getByRole('dialog',{name:'Paper details'});
  await info.getByRole('button',{name:'3 stars',exact:true}).click();
  await expect.poll(() => server.library.papers.find(p => p.id === 'demo-2')!.importance).toBe(3);
  await info.getByRole('button',{name:'Close',exact:true}).click();
  await page.locator('.v1-sidebar').getByRole('link',{name:'Library',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Library',exact:true})).toBeVisible();
});
test('captures minimal themes and responsive material audit', async ({page},testInfo) => {
  test.skip(testInfo.project.name !== 'chromium' || !process.env.ROBOPAPER_SCREENSHOTS);
  test.setTimeout(90_000);
  const output = resolve(process.env.ROBOPAPER_SCREENSHOTS!,'audit'); mkdirSync(output,{recursive:true});
  await page.setViewportSize({width:1440,height:1000});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await nav(page,'Fit to Page').click();
  await page.locator('.v1-pdf-toolbar').screenshot({path:resolve(output,'controls-detail.png'),animations:'disabled'});
  const info = page.getByRole('button',{name:'Open full paper details'});
  const capture = async (name:string) => page.screenshot({path:resolve(output,name+'.png'),animations:'disabled'});
  for (const theme of ['light','dark'] as const) {
    await page.emulateMedia({colorScheme:theme});
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    await capture(`spatial-fit-page-${theme}`);
    await info.click();
    await capture(`inspector-${theme}`);
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Enter immersive reading'}).click();
    await capture(`immersive-fit-page-${theme}`);
    await page.getByRole('button',{name:'Exit immersive reading'}).click();
  }
  await page.emulateMedia({colorScheme:'light'});
  for (const width of [1920,1024,390]) {
    await page.setViewportSize({width,height:1000});
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await capture(`reader-${width}`);
  }
  await page.setViewportSize({width:1440,height:1000});
  await page.emulateMedia({contrast:'more',reducedMotion:'reduce'});
  await capture('increased-contrast');
  await expect(page.locator('.app-background')).toHaveCSS('background-image','none');
  await page.emulateMedia({contrast:'no-preference'});
  await page.evaluate(() => {document.documentElement.style.fontSize='200%';});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1440);
  await capture('text-200-percent');
});


test('renders solid materials under native Firefox forced colors', async ({playwright,browserName}) => {
  test.skip(browserName !== 'firefox');
  const browser = await playwright.firefox.launch({firefoxUserPrefs:{'browser.display.document_color_use':2,'browser.display.use_system_colors':false,'browser.display.background_color':'#ffffff','browser.display.foreground_color':'#000000'}});
  try {
    const page = await browser.newPage();
    await page.goto(process.env.ROBOPAPER_BASE_URL ?? 'http://127.0.0.1:4173');
    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
    await expect(page.locator('.app-background')).toHaveCSS('background-image','none');
  } finally { await browser.close(); }
});


test('keeps inspector and menus available in browser fullscreen', async ({page,browserName}) => {
  test.skip(browserName !== 'chromium');
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const session=await page.locator('.pdf-shell').getAttribute('data-viewer-session');
  await page.getByRole('button',{name:'Fullscreen',exact:true}).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.tagName)).toBe('HTML');
  await page.getByRole('button',{name:'Open full paper details'}).click();
  const inspector=page.getByRole('dialog',{name:'Paper details'});
  await expect(inspector).toBeVisible();
  await inspector.getByRole('combobox',{name:'Change reading status'}).click();
  await expect(page.getByRole('option',{name:'Completed',exact:true})).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Enter immersive reading'}).click();
  await page.evaluate(() => document.exitFullscreen());
  await expect(page.locator('.v1-reader')).toHaveAttribute('data-mode','immersive');
  expect(await page.locator('.pdf-shell').getAttribute('data-viewer-session')).toBe(session);
});


test('compacts reader chrome and restores PDF theme following after manual page colors', async ({page},testInfo) => {
  await page.addInitScript(() => localStorage.setItem('rp:pdf-theme',JSON.stringify('original')));
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await expect(page.getByRole('banner')).toHaveCount(0);
  await expect(page.getByRole('button',{name:/Collapse sidebar|Expand sidebar/})).toHaveCount(0);
  await expect(page.locator('[data-slot=sidebar][data-state=expanded]')).toBeVisible();
  const bar=(await page.getByRole('toolbar',{name:/PDF controls/}).boundingBox())!;
  expect(bar.y).toBeLessThan(120);
  const viewerSession=await page.locator('.pdf-shell').getAttribute('data-viewer-session');
  await page.getByRole('button',{name:'Toggle theme'}).click();
  await page.getByRole('menuitem',{name:'Dark',exact:true}).click();
  await expect(page.getByRole('menu')).not.toBeVisible();
  await expect(page.locator('.pdf-shell')).toHaveClass(/pdf-auto/);
  await expect(raster(page)).toHaveCSS('filter',/invert/);
  await page.getByRole('button',{name:'Toggle theme'}).click();
  await page.getByRole('menuitem',{name:'Light',exact:true}).click();
  await expect(page.getByRole('menu')).not.toBeVisible();
  await expect(raster(page)).toHaveCSS('filter','none');
  expect(await page.locator('.pdf-shell').getAttribute('data-viewer-session')).toBe(viewerSession);
  const output=process.env.ROBOPAPER_SCREENSHOTS;
  if(output && testInfo.project.name==='chromium') {
    mkdirSync(resolve(output),{recursive:true});
    await page.screenshot({path:resolve(output,'compact-reader-light.png'),animations:'disabled'});
    await pdfCommand(page, 'Outline');
    await pdf(page).getByRole('treeitem',{name:'Introduction'}).click();
    await expect(pdf(page).getByRole('region',{name:'Outline',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Open full paper details'}).click();
    await page.screenshot({path:resolve(output,'compact-reader-outline-info.png'),animations:'disabled'});
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Toggle theme'}).click();
    await page.getByRole('menuitem',{name:'Dark',exact:true}).click();
  await expect(page.getByRole('menu')).not.toBeVisible();
    await expect(raster(page)).toHaveCSS('filter',/invert/);
    await page.screenshot({path:resolve(output,'compact-reader-dark.png'),animations:'disabled'});
    await pdfCommand(page, 'Outline');
    await page.getByRole('switch',{name:'Split view'}).click();
    const right=page.getByRole('region',{name:'Reading pane 2'});
    await right.getByText('Click this pane, then open a paper from the library').click();
    await page.getByRole('complementary',{name:'Library explorer'}).getByRole('button',{name:/^Touch before Motion/}).click();
    await expect(right.locator('embedpdf-viewer').locator('img[src]').first()).toBeVisible({timeout:firstRasterTimeout});
    await expect(page.locator('.pdf-loading')).toHaveCount(0);
    for (const pane of [page.getByRole('region',{name:'Reading pane 1'}),right]) {
      const viewer=pane.locator('embedpdf-viewer');
      await expect(viewer.locator('[data-bar="main"]')).toHaveCount(0);
      await expect(pane.getByRole('button',{name:'Next page',exact:true})).toBeVisible();
      await expect(pane.getByRole('button',{name:'Zoom in',exact:true})).toBeVisible();
    }
    await page.screenshot({path:resolve(output,'compact-reader-split-dark.png'),animations:'disabled'});
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator('.reader-split')).toHaveCount(0);
    await expect(page.locator('.pdf-shell')).toHaveCount(1);
    await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
    await expect(page.locator('.pdf-loading')).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
    await page.screenshot({path:resolve(output,'compact-reader-mobile.png'),animations:'disabled'});

  }
});


test('keeps split PDF tools compact with persistent outline access', async ({page}) => {
  test.setTimeout(90_000);
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await page.getByRole('switch',{name:'Split view'}).click();
  const left=page.getByRole('region',{name:'Reading pane 1'});
  const right=page.getByRole('region',{name:'Reading pane 2'});
  await right.getByText('Click this pane, then open a paper from the library').click();
  await page.getByRole('complementary',{name:'Library explorer'}).getByRole('button',{name:/^Touch before Motion/}).click();
  for(const pane of [left,right]) {
    await expect(pane.locator('embedpdf-viewer').locator('div[style*="--epdf-page-background"] img[src]').first()).toBeVisible({timeout:firstRasterTimeout});
    const bar = pane.getByRole('toolbar',{name:/PDF controls/});
    await expect(bar).toHaveCount(1);
    await expect(bar.getByRole('button',{name:'Zoom in',exact:true})).toBeVisible();
    await expect(bar.getByRole('button',{name:'Next page',exact:true})).toBeVisible();
    expect((await bar.boundingBox())!.height).toBeLessThanOrEqual(84);
  }
  await left.getByRole('button',{name:'PDF options'}).click();
  await page.getByRole('menuitem',{name:'Outline',exact:true}).click();
  const outline=left.getByRole('region',{name:'Outline',exact:true});
  await outline.getByRole('treeitem',{name:'Introduction'}).click();
  await expect(outline).toBeVisible();
  await outline.getByRole('button',{name:'Close',exact:true}).click();
  await expect(outline).not.toBeVisible();
});
test('defaults new visits to dark and preserves saved light and system appearances', async ({ browser }) => {
  const context = await browser.newContext({colorScheme:'light'});
  const fresh = await context.newPage();
  try {
    await fresh.goto(process.env.ROBOPAPER_BASE_URL ?? 'http://127.0.0.1:4173/');
    await expect(fresh.locator('html')).toHaveAttribute('data-theme','dark');
    await fresh.evaluate(() => localStorage.setItem('rp:theme', JSON.stringify('light')));
    await fresh.reload();
    await expect(fresh.locator('html')).toHaveAttribute('data-theme','light');
    await fresh.evaluate(() => localStorage.setItem('rp:theme', JSON.stringify('system')));
    await fresh.reload();
    await expect(fresh.locator('html')).toHaveAttribute('data-theme','light');
    await fresh.emulateMedia({colorScheme:'dark'});
    await expect(fresh.locator('html')).toHaveAttribute('data-theme','dark');
  } finally { await context.close(); }
});

test('keeps motion optional and navigation usable with reduced motion', async ({ page }) => {
  const errors:string[] = []; page.on('pageerror',error => errors.push(error.message));
  await page.goto('/#/library');
  const surface = page.locator('.v1-sidebar');
  await expect(surface).toHaveCSS('border-radius','0px');
  await expect(surface).toHaveCSS('backdrop-filter','none');
  await page.getByRole('link',{name:'Reader',exact:true}).click();
  await expect(page).toHaveURL(/#\/reader/);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('.app-background')).toHaveCSS('animation-name','none');
  await page.keyboard.press('Control+k');
  const search = page.getByRole('dialog',{name:'Search papers'});
  await expect(search.getByRole('combobox')).toBeFocused();
  await search.getByRole('combobox').press('Escape');
  await expect(search).toHaveCount(0);
  await page.locator('.v1-sidebar').getByRole('link',{name:'Overview',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Overview'})).toBeVisible();
  expect(errors).toEqual([]);
});

test('audits minimal themes, controls, content contrast and responsive surfaces', async ({page,browserName},testInfo) => {
  test.skip(testInfo.project.name !== 'chromium' || !process.env.ROBOPAPER_SCREENSHOTS);
  test.setTimeout(90_000);
  const output = resolve(process.env.ROBOPAPER_SCREENSHOTS!,'minimal-audit'); mkdirSync(output,{recursive:true});
  await page.setViewportSize({width:1440,height:1000});
  const errors:string[]=[]; page.on('pageerror',error => errors.push(error.message));
  const capture = async (name:string) => {
    await page.screenshot({path:resolve(output,name+'.png'),animations:'disabled'});
  };
  const themes:Record<string,unknown>={};
  for (const theme of ['dark','light'] as const) {
    await page.emulateMedia({colorScheme:theme}); await page.goto('/#/library');
    await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(8);
    await capture('overview-'+theme);
    themes[theme] = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const rgb = (name:string) => {const probe=document.createElement('span');probe.style.color=root.getPropertyValue(name);document.body.append(probe);const value=getComputedStyle(probe).color;probe.remove();return value;};
      const luminance=(value:string) => value.match(/[\d.]+/g)!.slice(0,3).map(Number).map(n=>{const v=n/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);
      const ratio=(a:string,b:string) => {const x=luminance(rgb(a)),y=luminance(rgb(b));return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
      return {primary:ratio('--foreground','--card'),secondary:ratio('--muted-foreground','--card'),button:ratio('--primary-foreground','--primary'),panelRadius:getComputedStyle(document.querySelector('.v1-sidebar')!).borderRadius};
    });
    const stats=themes[theme] as {primary:number;secondary:number;button:number};
    for (const value of [stats.primary,stats.secondary,stats.button]) expect(value).toBeGreaterThanOrEqual(4.5);
    await page.getByRole('button',{name:'Status filter',exact:true}).click();
    await expect(page.getByRole('option',{name:/Unread/})).toBeVisible(); await capture('filter-'+theme); await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Add paper',exact:true}).click();
    await expect(page.getByRole('dialog')).toBeVisible(); await capture('add-paper-'+theme); await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Import arXiv',exact:true}).click();
    await expect(page.getByRole('dialog')).toBeVisible(); await capture('import-'+theme); await page.keyboard.press('Escape');
    await page.keyboard.press('Control+k'); await expect(page.getByRole('dialog',{name:'Search papers'})).toBeVisible();
    await capture('search-'+theme); await page.keyboard.press('Escape');
    await page.goto('/#/reader/demo-1'); await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout}); await capture('reader-'+theme);
    await page.getByRole('link',{name:'Settings',exact:true}).click(); await expect(page.getByRole('heading',{name:'GitHub connection',exact:true})).toBeVisible(); await capture('settings-'+theme);
  }
  for (const width of [1920,1280,1024,390]) {
    await page.setViewportSize({width,height:900}); await page.goto('/#/library'); await expect(page.getByRole('heading',{name:'Library',exact:true})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await capture('overview-'+width);
  }
  await page.setViewportSize({width:1440,height:1000}); await page.emulateMedia({contrast:'more',reducedMotion:'reduce'}); await page.goto('/#/library');
  await expect(page.locator('.v1-sidebar')).toHaveCSS('backdrop-filter','none'); await capture('increased-contrast');
  const {writeFileSync}=await import('node:fs'); writeFileSync(resolve(output,'audit.json'),JSON.stringify({browser:browserName,themes,errors},null,2));
  expect(errors).toEqual([]);
});

test('saves a local PDF through the add form using isolated GitHub writes', async ({page}) => {
  const {makePdf} = await import('./fixtures/library');
  const {library} = await mockGitHub(page,fixtureLibrary,{writable:true});
  await page.goto('/#/library');
  await page.getByRole('button',{name:'Add paper',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Add paper',exact:true});
  await dialog.getByRole('tab',{name:'Upload PDF',exact:true}).click();
  await dialog.getByLabel('Choose PDF file').setInputFiles({name:'add-form.pdf',mimeType:'application/pdf',buffer:Buffer.from(makePdf('Add form integration',3))});
  await expect(dialog.getByText('add-form.pdf',{exact:true})).toBeVisible();
  await dialog.getByLabel('Full title',{exact:true}).fill('Add form integration');
  await dialog.getByRole('button',{name:'Save paper',exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  expect(library.papers.some(paper => paper.title==='Add form integration' && paper.pdf.size_bytes>0)).toBe(true);
});

test('confirms an arXiv version update through the import form with mocked Actions', async ({page}) => {
  const source=structuredClone(fixtureLibrary); source.papers[0].arxiv_id='2401.00001'; source.papers[0].arxiv_version=1;
  const {library}=await mockGitHub(page,source);
  const {editableSchema}=await import('../src/services/model');
  const metadata=editableSchema.parse({...source.papers[0],title:'Imported arXiv version update',arxiv_version:2});
  let stage='preview';
  const headers={'access-control-allow-origin':'*','content-type':'application/json'};
  await page.route('https://api.github.com/**/actions/**', async route => {
    if (route.request().method()==='POST') {
      const inputs=route.request().postDataJSON().inputs;
      stage=inputs.stage;
      expect(inputs.arxiv_id).toBe('2401.00001v2');
      if(stage==='import') Object.assign(library.papers[0],JSON.parse(inputs.metadata));
      return route.fulfill({status:200,headers,body:JSON.stringify({workflow_run_id:1234})});
    }
    return route.fulfill({status:200,headers,body:JSON.stringify({id:1234,status:'completed',conclusion:'success'})});
  });
  await page.route('https://api.github.com/**/contents/result.json?*',route => route.fulfill({status:200,headers,
    body:JSON.stringify({ok:true,value:stage==='preview'?metadata:{paper_id:library.papers[0].id,commit:'c'.repeat(40)}})}));
  await page.goto('/#/library'); await page.getByRole('button',{name:'Import arXiv',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Add paper',exact:true});
  await dialog.getByLabel('arXiv URL or identifier').fill('2401.00001v2');
  await dialog.getByRole('button',{name:'Fetch metadata',exact:true}).click();
  await expect(dialog.getByLabel('Full title',{exact:true})).toHaveValue(metadata.title);
  await dialog.getByRole('button',{name:'Confirm import',exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  expect(library.papers[0].arxiv_version).toBe(2);
});

test('opens both Import and Add paper on arXiv and retains optional PDF upload', async ({page})=>{
  await page.goto('/#/library');
  await page.getByRole('button',{name:'Add paper',exact:true}).click();
  let dialog=page.getByRole('dialog',{name:'Add paper',exact:true});
  await expect(dialog.getByRole('tab',{name:'Import arXiv',exact:true})).toHaveAttribute('aria-selected','true');
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.getByRole('button',{name:'Import arXiv',exact:true}).click();
  dialog=page.getByRole('dialog',{name:'Add paper',exact:true});
  await expect(dialog.getByRole('tab',{name:'Import arXiv',exact:true})).toHaveAttribute('aria-selected','true');
  await dialog.getByRole('tab',{name:'Upload PDF',exact:true}).click();
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.getByRole('button',{name:'Import arXiv',exact:true}).click();
  await expect(dialog.getByRole('tab',{name:'Import arXiv',exact:true})).toHaveAttribute('aria-selected','true');
});

test('imports multiple arXiv links into separate collections and retries only failed papers',async({page},testInfo)=>{
  const {mockArxivJobs}=await import('./mock-arxiv');
  const jobs=await mockArxivJobs(page,{failImportOnce:'2401.00002'});
  await page.goto('/#/library');await page.getByRole('button',{name:'Import arXiv',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Add paper',exact:true});
  await dialog.getByLabel('arXiv URL or identifier',{exact:true}).fill('https://arxiv.org/abs/2401.00001\n2401.00002\nnot-an-arxiv-link\n2401.00001v2');
  await dialog.getByRole('button',{name:'Fetch metadata',exact:true}).click();
  await expect(dialog.getByRole('listitem',{name:'Paper on line 2'}).getByText('Batch paper 2',{exact:true})).toBeVisible();
  const choose=async(line:number,name:string)=>{
    await expect(dialog).toHaveCSS('opacity','1');
    await dialog.getByRole('combobox',{name:`Collection for line ${line}`,exact:true}).click();
    await page.getByRole('option',{name,exact:true}).click();
    await expect(page.getByRole('option')).toHaveCount(0);
  };
  await choose(1,'World Models');await choose(2,'Dexterous Manipulation');
  if(testInfo.project.name==='chromium' && process.env.ROBOPAPER_SCREENSHOTS) {
    mkdirSync(resolve(process.env.ROBOPAPER_SCREENSHOTS),{recursive:true});
    await dialog.screenshot({path:resolve(process.env.ROBOPAPER_SCREENSHOTS,'arxiv-batch-collections.png'),animations:'disabled'});
  }
  await dialog.getByRole('button',{name:'Import 2 papers',exact:true}).click();
  await expect(dialog.getByRole('listitem',{name:'Paper on line 1'}).getByRole('status')).toHaveText('Imported');
  await expect(dialog.getByRole('button',{name:'Retry remaining imports',exact:true})).toBeEnabled();
  await dialog.getByRole('button',{name:'Retry remaining imports',exact:true}).click();
  await expect(dialog.getByRole('listitem',{name:'Paper on line 2'}).getByRole('status')).toHaveText('Imported');
  expect(jobs.calls.filter(call=>call.stage==='preview').map(call=>call.id)).toEqual(['2401.00001','2401.00002']);
  expect(jobs.calls.filter(call=>call.stage==='import').map(call=>call.id)).toEqual(['2401.00001v2','2401.00002v2','2401.00002v2']);
  expect(jobs.library.papers.find(paper=>paper.id==='batch-1')?.category_ids).toEqual(['world']);
  expect(jobs.library.papers.find(paper=>paper.id==='batch-2')?.category_ids).toEqual(['dex']);
  expect(jobs.library.papers.filter(paper=>paper.id==='batch-1')).toHaveLength(1);
});

test('retries failed metadata without losing another papers selected collections',async({page})=>{
  const {mockArxivJobs}=await import('./mock-arxiv');
  const jobs=await mockArxivJobs(page,{failPreviewOnce:'2401.00001'});
  await page.goto('/#/library');await page.getByRole('button',{name:'Import arXiv',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Add paper',exact:true});
  await dialog.getByLabel('arXiv URL or identifier',{exact:true}).fill('2401.00001\n2401.00002');
  await dialog.getByRole('button',{name:'Fetch metadata',exact:true}).click();
  await expect(dialog.getByRole('listitem',{name:'Paper on line 2'}).getByText('Batch paper 2',{exact:true})).toBeVisible();
  await expect(dialog).toHaveCSS('opacity','1');
  await dialog.getByRole('combobox',{name:'Collection for line 2',exact:true}).click();
  await page.getByRole('option',{name:'World Models',exact:true}).click();
  await expect(page.getByRole('option')).toHaveCount(0);
  await dialog.getByRole('button',{name:'Fetch remaining metadata',exact:true}).click();
  await expect(dialog.getByRole('listitem',{name:'Paper on line 1'}).getByText('Batch paper 1',{exact:true})).toBeVisible();
  await expect(dialog.getByRole('combobox',{name:'Collection for line 2',exact:true})).toContainText('World Models');
  expect(jobs.calls.map(call=>call.id)).toEqual(['2401.00001','2401.00002','2401.00001']);
});

test('stops the arXiv queue after the current paper and resumes remaining imports',async({page})=>{
  const {mockArxivJobs}=await import('./mock-arxiv');
  const jobs=await mockArxivJobs(page,{holdFirstImport:true});
  await page.goto('/#/library');await page.getByRole('button',{name:'Import arXiv',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Add paper',exact:true});
  await dialog.getByLabel('arXiv URL or identifier',{exact:true}).fill('2401.00001\n2401.00002');
  await dialog.getByRole('button',{name:'Fetch metadata',exact:true}).click();
  await expect(dialog.getByRole('listitem',{name:'Paper on line 2'}).getByText('Batch paper 2',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Import 2 papers',exact:true}).click();
  await jobs.firstImport;
  await dialog.getByRole('button',{name:'Stop after current paper',exact:true}).click();jobs.release();
  const next=dialog.getByRole('button',{name:'Import 1 paper',exact:true});
  await expect(next).toBeEnabled();
  expect(jobs.calls.filter(call=>call.stage==='import')).toHaveLength(1);
  await next.click();
  await expect(dialog.getByRole('listitem',{name:'Paper on line 2'}).getByRole('status')).toHaveText('Imported');
  expect(jobs.calls.filter(call=>call.stage==='import')).toHaveLength(2);
});

test('keeps the Reader header compact and frames the PDF workspace', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({ timeout: firstRasterTimeout });
  await expect(page.locator('.v1-page-field')).toContainText('/ 5', { timeout: 15_000 });
  await expect(page.locator('.reader-status')).toHaveCount(1);

  const single = await page.evaluate(() => {
    const rect = (selector: string) => document.querySelector<HTMLElement>(selector)!.getBoundingClientRect();
    const style = (selector: string) => getComputedStyle(document.querySelector<HTMLElement>(selector)!);
    const header = rect('.v1-reader-top');
    const title = rect('.v1-reader-title');
    const actions = rect('.v1-reader-top-actions');
    const panel = rect('.v1-pdf-panel');
    const reader = rect('.v1-reader');
    const toolbar = rect('.v1-pdf-toolbar');
    const status = rect('.reader-status');
    const stage = rect('.embedpdf-stage');
    const statusElement = document.querySelector<HTMLElement>('.reader-status')!;
    const panelStyle = style('.v1-pdf-panel');
    const toolbarStyle = style('.v1-pdf-toolbar');
    const statusStyle = style('.reader-status');
    return {
      header: { top: header.top, height: header.height },
      titleCenter: title.top + title.height / 2,
      actionsCenter: actions.top + actions.height / 2,
      actionsRight: actions.right,
      readerRight: reader.right,
      panel: { top: panel.top, left: panel.left, right: panel.right, bottom: panel.bottom, radius: panelStyle.borderRadius, border: panelStyle.borderTopWidth, shadow: panelStyle.boxShadow, background: panelStyle.backgroundColor, overflow: panelStyle.overflow },
      toolbar: { top: toolbar.top, left: toolbar.left, right: toolbar.right, radius: toolbarStyle.borderRadius, shadow: toolbarStyle.boxShadow, borderBottom: toolbarStyle.borderBottomWidth },
      status: { top: status.top, bottom: status.bottom, left: status.left, right: status.right, height: status.height, radius: statusStyle.borderRadius, position: statusStyle.position, parent: statusElement.parentElement?.className ?? '', inShell: Boolean(statusElement.closest('.pdf-shell')), inCenter: Boolean(statusElement.closest('.reader-center')), inStage: Boolean(statusElement.closest('.embedpdf-stage')), inWorkspace: Boolean(statusElement.closest('.v1-pdf-panel')) },
      stage: { top: stage.top, bottom: stage.bottom, radius: style('.embedpdf-stage').borderRadius },
      stageBottom: stage.bottom,
      panelBottom: panel.bottom,
      doc: document.documentElement.scrollWidth - innerWidth,
      text: statusElement.innerText.trim(),
    };
  });
  expect(single.header.top).toBe(16);
  expect(single.header.height).toBe(44);
  expect(Math.abs(single.titleCenter - single.actionsCenter)).toBeLessThanOrEqual(1);
  expect(single.actionsRight).toBeLessThanOrEqual(single.readerRight + 1);
  expect(single.panel).toMatchObject({ radius: '12px', border: '1px', shadow: 'none', background: 'rgb(255, 255, 255)' });
  expect(single.panel.overflow).toBe('clip');
  expect(single.toolbar.left).toBeCloseTo(single.panel.left + 1, 0);
  expect(single.toolbar.right).toBeCloseTo(single.panel.right - 1, 0);
  expect(single.toolbar.radius).toBe('0px');
  expect(single.toolbar.shadow).toBe('none');
  expect(single.toolbar.borderBottom).toBe('1px');
  expect(single.stage.radius).toBe('0px');
  expect(single.stage.top).toBeCloseTo(single.toolbar.top + 73, 0);
  expect(single.status.left).toBeCloseTo(single.panel.left + 1, 0);
  expect(single.status.right).toBeCloseTo(single.panel.right - 1, 0);
  expect(single.status.height).toBeGreaterThanOrEqual(28);
  expect(single.status.height).toBeLessThanOrEqual(32);
  expect(single.status.radius).toBe('0px');
  expect(single.status.position).toBe('static');
  expect(single.status.parent).toContain('v1-pane');
  expect(single.status.inShell).toBe(false);
  expect(single.status.inCenter).toBe(false);
  expect(single.status.inStage).toBe(false);
  expect(single.status.inWorkspace).toBe(true);
  expect(single.status.top).toBeGreaterThanOrEqual(single.stageBottom - 0.5);
  expect(single.status.bottom).toBeLessThanOrEqual(single.panelBottom + 0.5);
  expect(single.text).toMatch(/^Reading position /);
  expect(single.doc).toBe(0);

  // Floating menus and tooltips come from portals, so the framed clip must not cut them.
  await page.getByRole('button', { name: 'PDF options' }).click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  const menuBox = await menu.boundingBox();
  expect(menuBox).toBeTruthy();
  expect(menuBox!.x).toBeGreaterThanOrEqual(0);
  expect(menuBox!.y).toBeGreaterThanOrEqual(0);
  expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(1440);
  expect(menuBox!.y + menuBox!.height).toBeLessThanOrEqual(900);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Next page', exact: true }).hover();
  const tooltip = page.getByRole('tooltip', { name: 'Next page', exact: true });
  await expect(tooltip).toBeVisible();
  const tooltipBox = await tooltip.boundingBox();
  expect(tooltipBox).toBeTruthy();
  expect(tooltipBox!.y).toBeGreaterThanOrEqual(0);
  expect(tooltipBox!.y + tooltipBox!.height).toBeLessThanOrEqual(900);
  await page.mouse.move(8, 8);

  // Exercise the real sync action instead of relying on a static success label.
  const syncNow = page.getByRole('button', { name: 'Sync now', exact: true });
  if (await syncNow.isVisible()) {
    await syncNow.click();
    await expect(page.locator('.reader-status')).toHaveAttribute('data-state', 'saved', { timeout: 15_000 });
    await expect(page.locator('.reader-status-state')).toContainText('Reading position synced');
  }

  await page.getByRole('switch', { name: 'Split view' }).click();
  const right = page.getByRole('region', { name: 'Reading pane 2' });
  await right.getByText('Click this pane, then open a paper from the library').click();
  await page.getByRole('complementary', { name: 'Library explorer' }).getByRole('button', { name: /^Touch before Motion/ }).click();
  await expect(page.locator('.reader-status')).toHaveCount(2);
  await expect.poll(() => page.locator('.reader-split-pane embedpdf-viewer img[src]').count(), { timeout: firstRasterTimeout }).toBeGreaterThanOrEqual(2);

  const split = await page.evaluate(() => {
    const statuses = [...document.querySelectorAll<HTMLElement>('.reader-status')];
    const panes = [...document.querySelectorAll<HTMLElement>('.reader-split-pane')];
    return {
      statuses: statuses.map(status => {
        const panel = status.closest<HTMLElement>('.v1-pdf-panel')!;
        const stage = panel.querySelector<HTMLElement>('.embedpdf-stage')!;
        const pane = status.closest<HTMLElement>('.v1-pane')!;
        return { parent: status.parentElement?.className ?? '', stageBottom: stage.getBoundingClientRect().bottom, top: status.getBoundingClientRect().top, inPdf: Boolean(status.closest('.pdf-shell, .reader-center, .embedpdf-stage')), paneId: pane.id };
      }),
      panes: panes.map(pane => ({ radius: getComputedStyle(pane).borderRadius, border: getComputedStyle(pane).borderTopWidth })),
      frame: (() => { const panel = document.querySelector<HTMLElement>('.v1-pdf-panel')!; const divider = document.querySelector<HTMLElement>('.reader-split-divider')!; return { radius: getComputedStyle(panel).borderRadius, border: getComputedStyle(panel).borderTopWidth, dividerWidth: divider.getBoundingClientRect().width, dividerBackground: getComputedStyle(divider).backgroundColor }; })(),
      doc: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(split.statuses).toHaveLength(2);
  for (const status of split.statuses) {
    expect(status.parent).toContain('v1-pane');
    expect(status.inPdf).toBe(false);
    expect(status.top).toBeGreaterThanOrEqual(status.stageBottom - 0.5);
    expect(status.paneId).toMatch(/reader-pane-[01]-panel/);
  }
  expect(split.panes.every(pane => pane.radius === '0px' && pane.border === '0px')).toBe(true);
  expect(split.frame).toMatchObject({ radius: '12px', border: '1px', dividerWidth: 9 });
  expect(split.frame.dividerBackground).not.toBe('rgba(0, 0, 0, 0)');
  expect(split.doc).toBe(0);

  for (const [width, height] of [[1280, 800], [1920, 1080], [2560, 1440]] as const) {
    await page.setViewportSize({ width, height });
    const resized = await page.evaluate(() => {
      const header = document.querySelector<HTMLElement>('.v1-reader-top')!.getBoundingClientRect();
      const statuses = [...document.querySelectorAll<HTMLElement>('.reader-status')];
      return {
        header: { top: header.top, height: header.height },
        statuses: statuses.map(status => {
          const panel = status.closest<HTMLElement>('.v1-pdf-panel')!;
          const stage = panel.querySelector<HTMLElement>('.embedpdf-stage')!;
          return { top: status.getBoundingClientRect().top, stageBottom: stage.getBoundingClientRect().bottom, parent: status.parentElement?.className ?? '', inPdf: Boolean(status.closest('.pdf-shell, .reader-center, .embedpdf-stage')) };
        }),
        doc: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(resized.header).toEqual({ top: 16, height: 44 });
    expect(resized.statuses).toHaveLength(2);
    for (const status of resized.statuses) {
      expect(status.parent).toContain('v1-pane');
      expect(status.inPdf).toBe(false);
      expect(status.top).toBeGreaterThanOrEqual(status.stageBottom - 0.5);
    }
    expect(resized.doc).toBe(0);
  }
});

test('keeps PDF paper white on the dark framed canvas', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('rp:theme', JSON.stringify('dark')));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/reader/demo-1');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(raster(page)).toBeVisible({ timeout: firstRasterTimeout });
  const dark = await page.evaluate(() => {
    const shell = document.querySelector<HTMLElement>('.pdf-shell')!;
    const canvas = document.querySelector<HTMLElement>('.reader-center')!;
    const panel = document.querySelector<HTMLElement>('.v1-pdf-panel')!;
    return {
      shellClass: shell.className,
      canvas: getComputedStyle(canvas).backgroundColor,
      panel: { radius: getComputedStyle(panel).borderRadius, border: getComputedStyle(panel).borderTopWidth, background: getComputedStyle(panel).backgroundColor },
      text: document.querySelector<HTMLElement>('.reader-status')?.innerText.trim() ?? '',
    };
  });
  const filter = await raster(page).evaluate(image => getComputedStyle(image).filter);
  expect(dark.shellClass).toContain('pdf-original');
  expect(filter).toBe('none');
  expect(dark.canvas).not.toBe('rgb(255, 255, 255)');
  expect(dark.panel).toEqual({ radius: '12px', border: '1px', background: 'rgb(22, 23, 25)' });
  expect(dark.text).toMatch(/^Reading position /);
});

test('shows a truthful retryable failure when reading sync fails', async ({ page }) => {
  await page.route('https://api.github.com/repos/RoboPaper/paper-library/git/commits', route => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'sync unavailable' }) }));
  await page.goto('/#/reader/demo-1');
  await expect(page.locator('.reader-status')).toBeVisible();
  const syncNow = page.getByRole('button', { name: 'Sync now', exact: true });
  await expect(syncNow).toBeVisible({ timeout: 15_000 });
  await syncNow.click();
  await expect(page.locator('.reader-status')).toHaveAttribute('data-state', 'error', { timeout: 15_000 });
  await expect(page.locator('.reader-status-state')).toContainText('Reading position sync failed');
  await expect(page.getByRole('button', { name: 'Sync now', exact: true })).toBeVisible();
});
