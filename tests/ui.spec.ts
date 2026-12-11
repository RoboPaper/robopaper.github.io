import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fixtureLibrary } from './fixtures/library';
import { connectedPage, mockGitHub } from './mock-github';

const pdf = (page: Page) => page.locator('embedpdf-viewer');
const raster = (page: Page) => pdf(page).locator('div[style*="--epdf-page-background"] img[draggable="false"][alt=""][src]').first();
const nav = (page: Page, name: string) => pdf(page).getByRole('toolbar').getByRole('button', { name, exact: true });
// A cold Pages load must first download and start the PDFium WASM module.
const firstRasterTimeout = 30_000;

test.beforeEach(async ({ page }) => {
  await connectedPage(page);
  // Existing appearance tests deliberately follow OS changes; new-user default is tested separately.
  await page.addInitScript(() => {
    if (!localStorage.getItem('rp:overview-view')) localStorage.setItem('rp:overview-view', JSON.stringify('table'));
    if (!localStorage.getItem('rp:theme')) localStorage.setItem('rp:theme', JSON.stringify('system'));
  });
});

test('starts empty without a connection and never shows a sample library', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto((process.env.ROBOPAPER_BASE_URL ?? 'http://127.0.0.1:4173') + '/#/library');
    await expect(page.getByRole('heading', {name:'Library',exact:true})).toBeVisible();
    await page.getByRole('tab',{name:'Table',exact:true}).click();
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
  await expect(page.getByRole('columnheader', {name:/^Tags/})).toHaveCount(0);

  await page.getByRole('menuitemcheckbox', {name:'Tags',exact:true}).click();
  await expect(page.getByRole('columnheader', {name:/^Tags/})).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('searchbox', {name:'Search library'}).fill('tactle priors');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
  await page.getByRole('searchbox', {name:'Search library'}).clear();
  await page.getByRole('button',{name:'Importance filter',exact:true}).click();
  await page.getByRole('option',{name:/^4\+ stars/}).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(4);
  await page.getByRole('button',{name:'Reset',exact:true}).click();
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
  await expect(page.getByRole('heading', {name:/A little clarity/})).toBeVisible();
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
  await expect(page.getByRole('heading', {name:/A little clarity/})).toBeVisible();
  await page.getByRole('link',{name:'Library',exact:true}).click();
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

test('resizes the shared sidebar from overview and reader and remembers the width', async ({ page }) => {
  await page.goto('/#/library');
  const handle = page.getByRole('separator', {name:'Resize library sidebar'});
  await expect(handle).toBeVisible();
  const initial = Number(await handle.getAttribute('aria-valuenow'));
  const gap = page.locator('[data-slot=sidebar-gap]');
  const before = (await gap.boundingBox())!.width;
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 90, box.y + 300, {steps:8});
  await page.mouse.up();
  await expect.poll(async () => Number(await handle.getAttribute('aria-valuenow'))).toBeGreaterThan(initial);
  const widened = (await gap.boundingBox())!.width;
  expect(widened).toBeGreaterThan(before);
  expect(Number(await page.evaluate(() => JSON.parse(localStorage.getItem('rp:library-width') ?? '0')))).toBeGreaterThan(initial);

  await page.reload();
  await expect(page.getByText('Private library connected')).toBeVisible();
  await expect.poll(async () => Number(await page.getByRole('separator', {name:'Resize library sidebar'}).getAttribute('aria-valuenow'))).toBeGreaterThan(initial);

  await page.goto('/#/reader/demo-1');
  await expect(page.getByRole('tab', {name:'Fieldnotes: A Generalist Policy for Tabletop Robots', exact:true})).toBeVisible();
  await expect(page.getByRole('separator', {name:'Resize library sidebar'})).toBeVisible();
  await expect(page.locator('[data-sidebar=trigger]')).toBeVisible();

  await page.locator('[data-sidebar=trigger]').click();
  await expect(page.getByRole('separator', {name:'Resize library sidebar'})).toHaveCount(0);
  await page.locator('[data-sidebar=trigger]').click();
  const restored = page.getByRole('separator', {name:'Resize library sidebar'});
  await restored.dblclick();
  await expect.poll(async () => Number(await restored.getAttribute('aria-valuenow'))).toBe(initial);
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
  await expect(nav(page, '2 / 5')).toBeVisible();
  await nav(page, 'Outline').click();
  await pdf(page).getByRole('treeitem', { name: 'Introduction' }).click();
  await expect(nav(page, '1 / 5')).toBeVisible();
  await expect(pdf(page).getByRole('region', {name:'Outline',exact:true})).toBeVisible();
  await nav(page, 'Thumbnails').click();
  await pdf(page).getByRole('option', { name:'Page 3', exact:true }).dblclick();
  await expect(nav(page, '3 / 5')).toBeVisible();
  await expect(pdf(page).getByRole('region',{name:'Thumbnails',exact:true})).toBeVisible();
  await nav(page,'Thumbnails').first().click();
  await expect(pdf(page).getByRole('region',{name:'Thumbnails',exact:true})).not.toBeVisible();
  await nav(page, 'Search').click();
  const search = pdf(page).getByRole('dialog',{name:'Search'});
  await search.getByRole('textbox', { name:'Search document…' }).fill('manipulation');
  await expect(search.getByText(/(?:of|\/)\s*5|5\s+(?:match|result)/i).first()).toBeVisible();
  await search.getByRole('button', {name:'Close', exact:true}).click();
  await page.getByRole('combobox', {name:'PDF page colors'}).click();
  await page.getByRole('option',{name:'Night',exact:true}).click();
  await expect(raster(page)).toHaveCSS('filter', /invert/);
  await expect(nav(page, 'Search')).toHaveCSS('filter', 'none');
  await page.getByRole('combobox', {name:'PDF page colors'}).click();
  await page.getByRole('option',{name:'Sepia',exact:true}).click();
  await expect(raster(page)).toHaveCSS('filter', /sepia/);
  await page.getByRole('combobox', {name:'PDF page colors'}).click();
  await page.getByRole('option',{name:'Original',exact:true}).click();
  await expect(raster(page)).toHaveCSS('filter', 'none');
  await nav(page, 'View Controls').click();
  await pdf(page).getByRole('menuitem', {name:'Rotate Clockwise',exact:true}).click();
  await nav(page, 'Zoom In').click();
  const sessionBeforeMode = await page.locator('.pdf-shell').getAttribute('data-viewer-session');
  await page.getByRole('button', {name:'Toggle paper inspector'}).click();
  await expect(page.getByRole('complementary', {name:'Paper inspector'})).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', {name:'Enter immersive reading'}).click();
  await expect(page.getByRole('complementary', {name:'Library explorer'})).toBeHidden();
  await page.getByRole('button', {name:'Exit immersive reading'}).click();
  expect(await page.locator('.pdf-shell').getAttribute('data-viewer-session')).toBe(sessionBeforeMode);
  const saved = page.waitForEvent('download');
  await page.getByRole('button', {name:'Download PDF', exact:true}).first().click();
  expect((await saved).suggestedFilename()).toMatch(/\.pdf$/);
  await page.setViewportSize({ width: 410, height: 800 });
  await expect(page.getByRole('complementary', {name:'Library explorer'})).toBeHidden();
  await expect(page.getByRole('complementary', {name:'Paper inspector'})).not.toBeVisible();
  await page.locator('[data-sidebar=trigger]').click();
  await expect(page.getByRole('dialog', {name:'Sidebar'})).toBeVisible();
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
  await page.getByRole('combobox', {name:'PDF page colors'}).click();
  await page.getByRole('option',{name:'Night',exact:true}).click();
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
  await expect(page.getByRole('link', {name: 'GitHub connected'})).toBeVisible();
  await page.goto('/#/library');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);

  await page.goto('/#/settings');
  await page.getByRole('checkbox', {name: /Remember this device/}).uncheck();
  expect(await page.evaluate(() => localStorage.getItem('rp:github-connection'))).toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem('rp:github-connection'))).not.toBeNull();
  await page.reload();
  await expect(page.getByRole('link', {name: 'GitHub connected'})).toBeVisible();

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
  await expect(page.getByRole('banner').getByRole('status')).toHaveCount(0);
  await expect(main.getByRole('button',{name:'Add paper',exact:true})).toHaveCount(1);
  const toggle = page.getByRole('banner').getByRole('button',{name:'Toggle Sidebar'});
  await toggle.click();
  await expect(page.locator('[data-slot=sidebar][data-state=collapsed]')).toBeVisible();
  await toggle.click();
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
  await main.getByRole('button',{name:'Reset',exact:true}).click();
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
  expect(box!.width).toBeGreaterThan(800);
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
  await expect(nav(page, '3 / 5')).toBeVisible();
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
  await expect(nav(page, '3 / 5')).toBeVisible();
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
  await expect(page.getByRole('heading', {name:/A little clarity/})).toBeVisible();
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
  await expect(nav(page, '3 / 5')).toBeVisible();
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
  await expect(nav(page, '1 / 5')).toBeVisible();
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
  await expect(leftPdf.getByRole('button', {name:'1 / 5', exact:true})).toBeVisible();
  await rightPdf.getByRole('button', {name:'Next Page', exact:true}).click();
  await expect(rightPdf.getByRole('button', {name:'2 / 5', exact:true})).toBeVisible();
  await expect(leftPdf.getByRole('button', {name:'1 / 5', exact:true})).toBeVisible();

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
  await expect(nav(page, '2 / 5')).toBeVisible();
  await nav(page, 'Next Page').click();
  await expect(nav(page, '3 / 5')).toBeVisible();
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
  await expect(right.locator('embedpdf-viewer').getByRole('button', {name:'3 / 5', exact:true})).toBeVisible({timeout:firstRasterTimeout});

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
  await expect(nav(page, '2 / 5')).toBeVisible();
  await nav(page, 'Next Page').click();
  await expect(nav(page, '3 / 5')).toBeVisible();
  await page.getByRole('complementary', {name:'Library explorer'}).getByRole('button', {name:/^Touch before Motion/}).click();
  const toggle = page.getByRole('switch', {name:'Split view'});
  await toggle.click();
  const left = page.getByRole('region', {name:'Reading pane 1'});
  const right = page.getByRole('region', {name:'Reading pane 2'});
  const leftTabs = left.getByRole('tablist', {name:'Open papers (left)'});
  const rightTabs = right.getByRole('tablist', {name:'Open papers (right)'});
  await leftTabs.getByRole('tab', {name:/^Fieldnotes: A Generalist Policy/}).dragTo(right);
  await expect(rightTabs.getByRole('tab', {name:/^Fieldnotes/})).toHaveAttribute('aria-selected', 'true');
  await expect(right.locator('embedpdf-viewer').getByRole('button', {name:'3 / 5', exact:true})).toBeVisible({timeout:firstRasterTimeout});

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByRole('tablist', {name:'Open papers'}).getByRole('tab')).toHaveCount(2);
  await expect(page.locator('embedpdf-viewer').getByRole('button', {name:'3 / 5', exact:true})).toBeVisible({timeout:firstRasterTimeout});

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(leftTabs.getByRole('tab')).toHaveCount(1);
  await expect(rightTabs.getByRole('tab')).toHaveCount(1);
  await expect(rightTabs.getByRole('tab', {name:/^Fieldnotes/})).toHaveAttribute('aria-selected', 'true');
  await expect(right.locator('embedpdf-viewer').getByRole('button', {name:'3 / 5', exact:true})).toBeVisible({timeout:firstRasterTimeout});
});

test('closing a split pane tab resets its next open', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await nav(page, 'Next Page').click();
  await expect(nav(page, '2 / 5')).toBeVisible();
  await nav(page, 'Next Page').click();
  await expect(nav(page, '3 / 5')).toBeVisible();
  await page.getByRole('switch', {name:'Split view'}).click();
  const left = page.getByRole('region', {name:'Reading pane 1'});
  const right = page.getByRole('region', {name:'Reading pane 2'});
  const rightTabs = right.getByRole('tablist', {name:'Open papers (right)'});
  await left.getByRole('tablist', {name:'Open papers (left)'}).getByRole('tab', {name:/^Fieldnotes/}).dragTo(right);
  await expect(rightTabs.getByRole('tab', {name:/^Fieldnotes/})).toHaveAttribute('aria-selected', 'true');
  await expect(right.locator('embedpdf-viewer').getByRole('button', {name:'3 / 5', exact:true})).toBeVisible({timeout:firstRasterTimeout});

  await rightTabs.getByRole('button', {name:/^Close Fieldnotes/}).click();
  await expect(page).toHaveURL(/#\/reader$/);
  await expect(rightTabs.getByRole('tab')).toHaveCount(0);
  await page.getByRole('complementary', {name:'Library explorer'}).getByRole('button', {name:/^Fieldnotes: A Generalist Policy/}).click();
  await expect(rightTabs.getByRole('tab', {name:/^Fieldnotes/})).toHaveAttribute('aria-selected', 'true');
  await expect(right.locator('embedpdf-viewer').getByRole('button', {name:'1 / 5', exact:true})).toBeVisible({timeout:firstRasterTimeout});
});

test('merges PDF actions into the reading tab bar', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});

  const row = page.locator('.reader-tabs-row');
  const download = page.locator('.reader-actions-host').first().getByRole('button', {name:'Download PDF'});
  const rowBox = await row.boundingBox();
  const downloadBox = await download.boundingBox();
  const stageBox = await page.locator('.embedpdf-stage').boundingBox();
  expect(rowBox && downloadBox && stageBox).toBeTruthy();
  expect(downloadBox!.y).toBeGreaterThanOrEqual(rowBox!.y);
  expect(downloadBox!.y + downloadBox!.height).toBeLessThanOrEqual(rowBox!.y + rowBox!.height + 1);
  expect(stageBox!.y).toBeCloseTo(rowBox!.y + rowBox!.height + 4, 0);

  await page.getByRole('switch', {name:'Split view'}).click();
  const left = page.getByRole('region', {name:'Reading pane 1'});
  const right = page.getByRole('region', {name:'Reading pane 2'});
  await right.getByText('Click this pane, then open a paper from the library').click();
  await page.getByRole('complementary', {name:'Library explorer'}).getByRole('button', {name:/^Touch before Motion/}).click();
  await expect(right.locator('.embedpdf-stage').getByRole('button', {name:'1 / 5', exact:true})).toBeVisible({timeout:firstRasterTimeout});

  for (const pane of [left, right]) {
    const bar = pane.locator('.reader-split-tabbar');
    const paneDownload = pane.locator('.reader-actions-host').getByRole('button', {name:'Download PDF'});
    const barBox = await bar.boundingBox();
    const paneDownloadBox = await paneDownload.boundingBox();
    const paneStageBox = await pane.locator('.embedpdf-stage').boundingBox();
    expect(barBox && paneDownloadBox && paneStageBox).toBeTruthy();
    expect(paneDownloadBox!.y).toBeGreaterThanOrEqual(barBox!.y);
    expect(paneDownloadBox!.y + paneDownloadBox!.height).toBeLessThanOrEqual(barBox!.y + barBox!.height + 1);
    expect(paneStageBox!.y).toBeCloseTo(barBox!.y + barBox!.height + 8, 0);
  }
});

test('serves the brand identity with aligned light and dark logos', async ({ page, request }) => {
  const assets = ['/favicon.ico', '/robopaper-icon.svg', '/robopaper-icon-dark.svg', '/robopaper-horizontal-editable.svg', '/robopaper-horizontal-dark.svg'];
  for (const src of assets) {
    const response = await request.get(src);
    expect(response.ok(), `${src} should be served`).toBeTruthy();
    expect((await response.body()).byteLength, `${src} should not be empty`).toBeGreaterThan(300);
  }
  const darkWordmarkSource = await (await request.get('/robopaper-horizontal-dark.svg')).text();
  expect(darkWordmarkSource).toContain('#F2EBDD');
  expect(darkWordmarkSource).toContain('#D3B477');

  await page.goto('/#/library');
  await expect(page).toHaveTitle('RoboPaper — Personal Research Workspace');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#F5F5F7');
  await expect(page.locator('link[rel="icon"][href="/favicon.ico"]')).toHaveCount(1);
  await expect(page.locator('link[rel="icon"][href="/robopaper-icon.svg"]')).toHaveCount(1);

  const home = page.getByRole('link', {name:'RoboPaper home'});
  const lightWordmark = home.locator('img[src="/robopaper-horizontal-editable.svg"]');
  const darkWordmark = home.locator('img[src="/robopaper-horizontal-dark.svg"]');
  await expect(lightWordmark).toBeVisible();
  await expect(darkWordmark).toBeHidden();
  const lightBox = await lightWordmark.boundingBox();
  const linkBox = await home.boundingBox();
  const sidebarBox = await page.locator('[data-slot=sidebar-inner]').boundingBox();
  expect(lightBox && linkBox && sidebarBox).toBeTruthy();
  expect(lightBox!.x).toBeCloseTo(linkBox!.x, 0);
  expect(lightBox!.height).toBe(24);
  expect(lightBox!.width).toBeGreaterThan(90);
  // The wordmark sits inside the navigation with its own start inset, never outside the rail.
  expect(lightBox!.x).toBeGreaterThanOrEqual(sidebarBox!.x + 8);
  expect(lightBox!.x + lightBox!.width).toBeLessThanOrEqual(sidebarBox!.x + sidebarBox!.width);

  const toggle = page.getByRole('banner').getByRole('button', {name:'Toggle Sidebar'});
  await toggle.click();
  await expect(page.locator('.rail-brand img:visible')).toHaveCount(1);
  await expect(lightWordmark).toBeHidden();
  await toggle.click();
  await expect(lightWordmark).toBeVisible();

  await page.getByRole('button', {name:'Toggle theme'}).click();
  await page.getByRole('menuitem', {name:'Dark'}).click();
  await expect(page.locator('html')).toHaveClass(/(^|\s)dark(\s|$)/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#08090A');
  await expect(lightWordmark).toBeHidden();
  await expect(darkWordmark).toBeVisible();
  const darkBox = await darkWordmark.boundingBox();
  expect(darkBox && lightBox).toBeTruthy();
  expect(darkBox!.x).toBeCloseTo(lightBox!.x, 0);
  expect(darkBox!.y).toBeCloseTo(lightBox!.y, 0);
  expect(darkBox!.width).toBeCloseTo(lightBox!.width, 0);
  expect(darkBox!.height).toBeCloseTo(lightBox!.height, 0);
  expect(await darkWordmark.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBe(410);

  await toggle.click();
  await expect(page.locator('.rail-brand img:visible')).toHaveCount(1);
  await expect(darkWordmark).toBeHidden();
  await toggle.click();
  await expect(darkWordmark).toBeVisible();

  await page.setViewportSize({width:410, height:900});
  const mobileHome = page.getByRole('banner').getByRole('link', {name:'RoboPaper home'});
  await expect(mobileHome).toBeVisible();
  await expect(mobileHome.locator('img[src="/robopaper-icon-dark.svg"]')).toBeVisible();
});

test('aligns both workspace panels and reveals the resize rail for keyboard focus', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({colorScheme});
    await page.goto('/#/library');
    await expect(page.getByRole('heading', {name:'Library',exact:true})).toBeVisible();
    const geometry = await page.evaluate(() => {
      const viewportHeight = document.documentElement.clientHeight;
      const panels = ['[data-slot=sidebar-inner]', '[data-slot=sidebar-inset]'].map(selector => {
        const element = document.querySelector(selector)!;
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {top:rect.top,bottom:rect.bottom,left:rect.left,right:rect.right,radius:style.borderRadius,border:style.borderWidth};
      });
      return {panels, viewportHeight};
    });
    // Linear shell: both surfaces are flush, full-height and separated by one hairline.
    expect(geometry.panels[0].top).toBe(0);
    expect(geometry.panels[0].bottom).toBeCloseTo(geometry.viewportHeight, 0);
    expect(geometry.panels[1].top).toBe(0);
    expect(geometry.panels[1].bottom).toBeCloseTo(geometry.viewportHeight, 0);
    expect(geometry.panels[0].right).toBeCloseTo(geometry.panels[1].left, 0);
    expect(geometry.panels[0].radius).toBe('0px');
    expect(geometry.panels[1].radius).toBe('0px');
    await page.getByRole('heading',{name:'Library',exact:true}).click();
    const resize = page.getByRole('separator', {name:'Resize library sidebar'});
    await expect(resize.locator('span')).toHaveCSS('opacity', '0');
    await resize.focus();
    const original = Number(await resize.getAttribute('aria-valuenow'));
    await resize.press('ArrowRight');
    await expect(resize.locator('span')).toHaveCSS('opacity', '0.55');
    await expect(resize).toHaveAttribute('aria-valuenow', String(original + 16));
  }
});

test('loads one same-origin atmosphere image per appearance and drops it for increased contrast', async ({page,browserName},testInfo) => {
  const images:string[]=[];
  page.on('request',request=>{if(request.url().includes('/backgrounds/') && request.resourceType()==='image')images.push(request.url());});
  await page.goto('/#/library');
  const background=page.locator('.app-background');
  await expect(background).toHaveCSS('background-image',/linear-atmosphere-light/);
  await expect.poll(()=>images.length).toBe(1);
  expect(images.every(url=>new URL(url).origin===new URL(page.url()).origin)).toBe(true);
  await page.addInitScript(()=>localStorage.setItem('rp:theme',JSON.stringify('dark')));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(background).toHaveCSS('background-image',/linear-atmosphere-dark/);
  await expect.poll(()=>images.length).toBe(2);
  await page.emulateMedia({colorScheme:'dark',contrast:'more'});
  if (browserName === 'firefox') {
    // Gecko's Playwright contrast override updates matchMedia but leaves already-parsed sheets stale.
    testInfo.annotations.push({type:'emulation-limit',description:'Firefox contrast is set before stylesheet load; native forced-colors is tested separately.'});
    await page.reload();
  }
  await expect(background).toHaveCSS('background-image','none');
});

test('spatial reader preserves instances across eight mode and inspector combinations', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await page.setViewportSize({width:1440,height:1000});
  const failures: string[] = [];
  page.on('pageerror', error => failures.push(error.message));
  const output = process.env.ROBOPAPER_SCREENSHOTS;
  const capture = async (name: string) => {
    if (output && testInfo.project.name === 'chromium') {
      mkdirSync(resolve(output), {recursive:true});
      await page.screenshot({path:resolve(output, `${name}.png`), animations:'disabled'});
    }
  };
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const root = page.locator('.reader-layout');
  const stage = page.locator('.pdf-shell');
  await nav(page,'Next Page').click();
  await expect(nav(page,'2 / 5')).toBeVisible();
  const session = await stage.getAttribute('data-viewer-session');
  const opens = await stage.getAttribute('data-document-opens');
  const info = page.getByRole('button',{name:'Toggle paper inspector'});
  const inspector = page.getByRole('complementary',{name:'Paper inspector'});
  await expect(inspector).not.toBeVisible();
  await expect(page.locator('.adaptive-inspector')).toHaveCount(0);
  for (const mode of ['spatial','immersive']) {
    if (mode === 'immersive') await page.getByRole('button',{name:'Enter immersive reading'}).click();
    await expect(root).toHaveAttribute('data-mode',mode);
    await capture(`${mode}-single-hidden`);
    const size = await page.locator('embedpdf-viewer').boundingBox();
    await info.click();
    await expect(inspector).toBeVisible();
    await expect(inspector).toContainText('Date added');
    expect((await page.locator('embedpdf-viewer').boundingBox())!.width).toBe(size!.width);
    expect(await stage.getAttribute('data-viewer-session')).toBe(session);
    expect(await stage.getAttribute('data-document-opens')).toBe(opens);
    await expect(nav(page,'2 / 5')).toBeVisible();
    await capture(`${mode}-single-inspector`);
    await page.keyboard.press('Escape');
    await expect(inspector).not.toBeVisible();
    await expect(root).toHaveAttribute('data-mode',mode);
  }
  await page.keyboard.press('Escape');
  await expect(root).toHaveAttribute('data-mode','spatial');
  await page.getByRole('switch',{name:'Split view'}).click();
  const left = page.getByRole('region',{name:'Reading pane 1'});
  const right = page.getByRole('region',{name:'Reading pane 2'});
  await right.getByText('Click this pane, then open a paper from the library').click();
  await page.getByRole('complementary',{name:'Library explorer'}).getByRole('button',{name:/^Touch before Motion/}).click();
  await expect(right.locator('embedpdf-viewer').locator('img[src]').first()).toBeVisible({timeout:firstRasterTimeout});
  await right.locator('embedpdf-viewer').getByRole('button',{name:'Next Page',exact:true}).click();
  const sessions = await page.locator('.pdf-shell').evaluateAll(elements => elements.map(el => el.getAttribute('data-viewer-session')));
  for (const mode of ['spatial','immersive']) {
    if (mode === 'immersive') await page.getByRole('button',{name:'Enter immersive reading'}).click();
    await capture(`${mode}-split-hidden`);
    await info.click();
    await expect(inspector).toContainText('Touch before Motion');
    await capture(`${mode}-split-inspector`);
    await page.keyboard.press('Escape');
    await left.locator('embedpdf-viewer').click({position:{x:30,y:150}});
    await info.click();
    await expect(inspector).toContainText('Fieldnotes');
    await page.keyboard.press('Escape');
    await right.locator('embedpdf-viewer').click({position:{x:30,y:150}});
    await expect(right.locator('embedpdf-viewer').getByRole('button',{name:'2 / 5',exact:true})).toBeVisible();
    expect(await page.locator('.pdf-shell').evaluateAll(elements => elements.map(el => el.getAttribute('data-viewer-session')))).toEqual(sessions);
  }
  await page.keyboard.press('Escape');
  const divider = page.getByRole('separator',{name:'Resize reading panes'});
  const before = await left.boundingBox();
  await divider.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await left.boundingBox())!.width).toBeGreaterThan(before!.width);
  expect(failures).toEqual([]);
});

test('immersive controls wait for focus, menus and inspectors before hiding', async ({page}) => {
  test.setTimeout(45_000);
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const root = page.locator('.reader-layout');
  await page.getByRole('button',{name:'Enter immersive reading'}).click();
  await page.locator('main').focus();
  await page.mouse.move(8,500);
  await expect(root).toHaveAttribute('data-chrome-hidden','true',{timeout:5000});
  await page.mouse.move(400,500);
  await expect(root).toHaveAttribute('data-chrome-hidden','false');
  const info = page.getByRole('button',{name:'Toggle paper inspector'});
  await info.focus();
  await page.waitForTimeout(2800);
  await expect(root).toHaveAttribute('data-chrome-hidden','false');
  await info.click();
  await page.waitForTimeout(2800);
  await expect(root).toHaveAttribute('data-chrome-hidden','false');
  await page.keyboard.press('Escape');
  await nav(page,'Search').click();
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

test('retains notes drafts when details closes and supports nested collection editing', async ({page}) => {
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const info = page.getByRole('button',{name:'Toggle paper inspector'});
  await info.click();
  const inspector = page.getByRole('complementary',{name:'Paper inspector'});
  await expect(inspector.getByRole('button',{name:'Details',exact:true})).toBeFocused();
  await inspector.getByRole('button',{name:'Edit collections'}).click();
  await inspector.getByRole('button',{name:'Collections',exact:true}).click();
  await page.getByRole('option',{name:'World Models',exact:true}).click();
  await expect(inspector).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(inspector).toBeVisible();
  await inspector.getByRole('button',{name:'Details',exact:true}).click();
  const details = page.getByRole('dialog',{name:'Paper details'});
  await details.getByRole('button',{name:'Notes',exact:true}).click();
  await details.getByRole('textbox',{name:'Markdown source'}).fill('A draft kept while reading.');
  await details.getByRole('button',{name:'Close',exact:true}).click();
  await info.click();
  await inspector.getByRole('button',{name:'Details',exact:true}).click();
  await details.getByRole('button',{name:'Notes',exact:true}).click();
  await expect(details.getByRole('textbox',{name:'Markdown source'})).toHaveValue('A draft kept while reading.');
});

test('edits core inspector fields on the active split document and syncs with the library', async ({page}) => {
  const server = await mockGitHub(page,fixtureLibrary,{writable:true});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await page.getByRole('switch',{name:'Split view'}).click();
  const right = page.getByRole('region',{name:'Reading pane 2'});
  await right.getByText('Click this pane, then open a paper from the library').click();
  await page.getByRole('complementary',{name:'Library explorer'}).getByRole('button',{name:/^Touch before Motion/}).click();
  await page.getByRole('button',{name:'Toggle paper inspector'}).click();
  const info = page.getByRole('complementary',{name:'Paper inspector'});
  await info.getByRole('button',{name:'3 stars',exact:true}).click();
  await expect.poll(() => server.library.papers.find(p => p.id === 'demo-2')!.importance).toBe(3);
  await info.getByRole('combobox',{name:'Change reading status'}).click();
  await page.getByRole('option',{name:'Completed',exact:true}).click();
  await expect.poll(() => server.library.papers.find(p => p.id === 'demo-2')!.status).toBe('completed');
  await info.getByRole('button',{name:'Edit collections'}).click();
  await info.getByRole('button',{name:'Collections',exact:true}).click();
  await page.getByRole('option',{name:'World Models',exact:true}).click();
  await page.keyboard.press('Escape');
  await info.getByRole('button',{name:'Save collections',exact:true}).click();
  await expect.poll(() => server.library.papers.find(p => p.id === 'demo-2')!.category_ids).toContain('world');
  await info.getByRole('button',{name:'Add tag',exact:true}).click();
  await info.getByRole('combobox',{name:'Tag name'}).fill('Spatial test');
  await info.getByRole('button',{name:'Add',exact:true}).click();
  await expect(info.getByText('Spatial test',{exact:true})).toBeVisible();
  await info.getByRole('button',{name:'Remove tag Spatial test',exact:true}).click();
  await expect(info.getByText('Spatial test',{exact:true})).not.toBeVisible();
  expect(server.library.papers.find(p => p.id === 'demo-1')!.importance).toBe(5);
  await page.keyboard.press('Escape');
  await page.getByRole('link',{name:'RoboPaper home'}).click();
  await page.getByRole('link',{name:'Library',exact:true}).click();
  const row = page.getByRole('row').filter({hasText:'Touch before Motion'});
  await expect(row).toContainText('Completed');
  await expect(row).toContainText('World Models');
});

test('captures spatial themes, backgrounds and responsive material audit', async ({page},testInfo) => {
  test.skip(testInfo.project.name !== 'chromium' || !process.env.ROBOPAPER_SCREENSHOTS);
  test.setTimeout(90_000);
  const output = resolve(process.env.ROBOPAPER_SCREENSHOTS!,'audit'); mkdirSync(output,{recursive:true});
  await page.setViewportSize({width:1440,height:1000});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await nav(page,'Fit to Page').click();
  await pdf(page).locator('[part~=toolbar-pager]').first().screenshot({path:resolve(output,'controls-detail.png'),animations:'disabled'});
  const info = page.getByRole('button',{name:'Toggle paper inspector'});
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
    for (const background of ['cool-light-1','cool-light-2','cool-dark-1','cool-dark-2','silver','teal']) {
      await page.evaluate(file => document.documentElement.style.setProperty('--background-image',`url('/backgrounds/${file}.webp')`),background);
      await page.locator('.app-background').evaluate(async el => {const url=getComputedStyle(el).backgroundImage.slice(5,-2); const img=new Image(); img.src=url; await img.decode();});
      await capture(`background-${theme}-${background}`);
    }
    await page.evaluate(() => document.documentElement.style.removeProperty('--background-image'));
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
    await expect(page.locator('[data-slot="sidebar-inner"]')).toHaveCSS('backdrop-filter',/^(none|blur\(0px\))/);
  } finally { await browser.close(); }
});


test('keeps inspector and menus available in browser fullscreen', async ({page,browserName}) => {
  test.skip(browserName !== 'chromium');
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  const session=await page.locator('.pdf-shell').getAttribute('data-viewer-session');
  await page.getByRole('button',{name:'Fullscreen',exact:true}).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.tagName)).toBe('HTML');
  await page.getByRole('button',{name:'Toggle paper inspector'}).click();
  const inspector=page.getByRole('complementary',{name:'Paper inspector'});
  await expect(inspector).toBeVisible();
  await inspector.getByRole('combobox',{name:'Change reading status'}).click();
  await expect(page.getByRole('option',{name:'Completed',exact:true})).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Enter immersive reading'}).click();
  await page.evaluate(() => document.exitFullscreen());
  await expect(page.locator('.reader-layout')).toHaveAttribute('data-mode','immersive');
  expect(await page.locator('.pdf-shell').getAttribute('data-viewer-session')).toBe(session);
});


test('compacts reader chrome and restores PDF theme following after manual page colors', async ({page},testInfo) => {
  await page.addInitScript(() => localStorage.setItem('rp:pdf-theme',JSON.stringify('original')));
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await expect(page.getByRole('banner')).toHaveCount(0);
  await expect(page.locator('[data-sidebar=trigger]')).toBeVisible();
  const bar=(await page.locator('.reader-tabs-row').boundingBox())!;
  expect(bar.y).toBeLessThan(30);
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
    await nav(page,'Outline').click();
    await pdf(page).getByRole('treeitem',{name:'Introduction'}).click();
    await expect(pdf(page).getByRole('region',{name:'Outline',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Toggle paper inspector'}).click();
    await page.screenshot({path:resolve(output,'compact-reader-outline-info.png'),animations:'disabled'});
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Toggle theme'}).click();
    await page.getByRole('menuitem',{name:'Dark',exact:true}).click();
  await expect(page.getByRole('menu')).not.toBeVisible();
    await expect(raster(page)).toHaveCSS('filter',/invert/);
    await page.screenshot({path:resolve(output,'compact-reader-dark.png'),animations:'disabled'});
    await nav(page,'Outline').click();
    await page.getByRole('switch',{name:'Split view'}).click();
    const right=page.getByRole('region',{name:'Reading pane 2'});
    await right.getByText('Click this pane, then open a paper from the library').click();
    await page.getByRole('complementary',{name:'Library explorer'}).getByRole('button',{name:/^Touch before Motion/}).click();
    await expect(right.locator('embedpdf-viewer').locator('img[src]').first()).toBeVisible({timeout:firstRasterTimeout});
    await expect(page.locator('.pdf-loading')).toHaveCount(0);
    for (const pane of [page.getByRole('region',{name:'Reading pane 1'}),right]) {
      const viewer=pane.locator('embedpdf-viewer');
      await expect(viewer.locator('[data-bar="main"]')).toHaveCount(0);
      await expect(viewer.getByRole('button',{name:'Next Page',exact:true})).toBeVisible();
      await expect(viewer.getByRole('button',{name:'Zoom In',exact:true})).toBeVisible();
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


test('folds split PDF tools into a single row with persistent outline access', async ({page}) => {
  test.setTimeout(90_000);
  await page.goto('/#/reader/demo-1');
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  await page.getByRole('switch',{name:'Split view'}).click();
  const left=page.getByRole('region',{name:'Reading pane 1'});
  const right=page.getByRole('region',{name:'Reading pane 2'});
  await right.getByText('Click this pane, then open a paper from the library').click();
  await page.getByRole('complementary',{name:'Library explorer'}).getByRole('button',{name:/^Touch before Motion/}).click();
  for(const pane of [left,right]) {
    const viewer=pane.locator('embedpdf-viewer');
    await expect(viewer.locator('div[style*="--epdf-page-background"] img[src]').first()).toBeVisible({timeout:firstRasterTimeout});
    await expect(viewer.getByRole('toolbar')).toHaveCount(1);
    await expect(viewer.getByRole('button',{name:'Zoom In',exact:true})).toBeVisible();
    await expect(viewer.getByRole('button',{name:'Next Page',exact:true})).toBeVisible();
    expect((await viewer.getByRole('toolbar').boundingBox())!.height).toBeLessThanOrEqual(44);
  }
  const viewer=left.locator('embedpdf-viewer');
  await viewer.getByRole('button',{name:'More',exact:true}).click();
  await viewer.getByRole('menu').getByText('Outline',{exact:true}).click();
  const outline=viewer.getByRole('region',{name:'Outline',exact:true});
  await outline.getByRole('treeitem',{name:'Introduction'}).click();
  await expect(outline).toBeVisible();
  await outline.getByRole('button',{name:'Close',exact:true}).click();
  await expect(outline).not.toBeVisible();
});

test('defaults new visits to light and preserves saved dark and system appearances', async ({ browser }) => {
  const context = await browser.newContext({colorScheme:'light'});
  const fresh = await context.newPage();
  try {
    await fresh.goto(process.env.ROBOPAPER_BASE_URL ?? 'http://127.0.0.1:4173/');
    await expect(fresh.locator('html')).toHaveAttribute('data-theme','light');
    await fresh.evaluate(() => localStorage.setItem('rp:theme', JSON.stringify('dark')));
    await fresh.reload();
    await expect(fresh.locator('html')).toHaveAttribute('data-theme','dark');
    await fresh.evaluate(() => localStorage.setItem('rp:theme', JSON.stringify('system')));
    await fresh.reload();
    await expect(fresh.locator('html')).toHaveAttribute('data-theme','light');
    await fresh.emulateMedia({colorScheme:'dark'});
    await expect(fresh.locator('html')).toHaveAttribute('data-theme','dark');
  } finally { await context.close(); }
});

test('keeps the 2D environment calm and navigation usable with reduced motion', async ({ page }) => {
  const errors:string[] = []; page.on('pageerror',error => errors.push(error.message));
  await page.goto('/#/library');
  const surface = page.locator('[data-slot="sidebar-inner"]');
  await surface.hover({position:{x:100,y:15}});
  await expect.poll(() => surface.evaluate(element => (element as HTMLElement).style.getPropertyValue('--light-strength'))).toBe('');
  const indicator = page.locator('.navigation-selection');
  const original = await indicator.boundingBox();
  await page.getByRole('link',{name:'Reader',exact:true}).click();
  await expect(page).toHaveURL(/#\/reader/);
  await expect.poll(async () => (await indicator.boundingBox())!.y).toBeGreaterThan(original!.y + 10);
  await page.emulateMedia({reducedMotion:'reduce'});
  await surface.hover({position:{x:120,y:15}});
  await expect.poll(() => surface.evaluate(element => (element as HTMLElement).style.getPropertyValue('--light-strength'))).toBe('');
  await expect(page.locator('.app-background')).toHaveCSS('animation-name','none');
  expect(await page.locator('.app-background').evaluate(element => getComputedStyle(element,'::after').animationName)).toBe('none');
  await page.keyboard.press('Control+k');
  const search = page.getByRole('dialog',{name:'Search papers'});
  await expect(search.getByRole('combobox')).toBeFocused();
  await search.getByRole('combobox').press('Escape');
  await expect(search).toHaveCount(0);
  await page.getByRole('link',{name:'Overview',exact:true}).click();
  await expect(page.getByRole('heading',{name:/A little clarity/})).toBeVisible();
  expect(errors).toEqual([]);
});

test('audits Liquid Glass themes, controls, content contrast and responsive surfaces', async ({page,browserName},testInfo) => {
  test.skip(testInfo.project.name !== 'chromium' || !process.env.ROBOPAPER_SCREENSHOTS);
  test.setTimeout(90_000);
  const output = resolve(process.env.ROBOPAPER_SCREENSHOTS!,'liquid-audit'); mkdirSync(output,{recursive:true});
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
      return {primary:ratio('--foreground','--card'),secondary:ratio('--muted-foreground','--card'),button:ratio('--primary-foreground','--primary'),panelRadius:getComputedStyle(document.querySelector('[data-slot="sidebar-inner"]')!).borderRadius};
    });
    const stats=themes[theme] as {primary:number;secondary:number;button:number};
    for (const value of [stats.primary,stats.secondary,stats.button]) expect(value).toBeGreaterThanOrEqual(4.5);
    await page.getByRole('button',{name:'Status filter',exact:true}).click();
    await expect(page.getByRole('option',{name:/Unread/})).toBeVisible(); await capture('filter-'+theme); await page.keyboard.press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await page.getByRole('button',{name:'Add paper',exact:true}).click();
    await expect(page.getByRole('dialog')).toBeVisible(); await capture('add-paper-'+theme); await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button',{name:'Import',exact:true}).click();
    await expect(page.getByRole('dialog')).toBeVisible(); await capture('import-'+theme); await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.keyboard.press('Control+k'); await expect(page.getByRole('dialog',{name:'Search papers'})).toBeVisible();
    await capture('search-'+theme); await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goto('/#/reader/demo-1'); await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout}); await capture('reader-'+theme);
    await page.getByRole('link',{name:'Settings',exact:true}).click(); await expect(page.getByRole('heading',{name:'GitHub connection',exact:true})).toBeVisible(); await capture('settings-'+theme);
  }
  for (const width of [1920,1280,1024,390]) {
    await page.setViewportSize({width,height:900}); await page.goto('/#/library'); await expect(page.getByRole('heading',{name:'Library',exact:true})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await capture('overview-'+width);
  }
  await page.setViewportSize({width:1440,height:1000}); await page.emulateMedia({contrast:'more',reducedMotion:'reduce'}); await page.goto('/#/library');
  await expect(page.locator('[data-slot="sidebar-inner"]')).toHaveCSS('backdrop-filter',/^(none|blur\(0px\))/); await capture('increased-contrast');
  const {writeFileSync}=await import('node:fs'); writeFileSync(resolve(output,'audit.json'),JSON.stringify({browser:browserName,themes,errors},null,2));
  expect(errors).toEqual([]);
});

test('saves a local PDF through the glass form using isolated GitHub writes', async ({page}) => {
  const {makePdf} = await import('./fixtures/library');
  const {library} = await mockGitHub(page,fixtureLibrary,{writable:true});
  await page.goto('/#/library');
  await page.getByRole('button',{name:'Add paper',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Add paper',exact:true});
  await dialog.getByRole('tab',{name:'Upload PDF',exact:true}).click();
  await dialog.getByLabel('Choose PDF file').setInputFiles({name:'glass-form.pdf',mimeType:'application/pdf',buffer:Buffer.from(makePdf('Glass form integration',3))});
  await expect(dialog.getByText('glass-form.pdf',{exact:true})).toBeVisible();
  await dialog.getByLabel('Full title',{exact:true}).fill('Glass form integration');
  await dialog.getByRole('button',{name:'Save paper',exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(raster(page)).toBeVisible({timeout:firstRasterTimeout});
  expect(library.papers.some(paper => paper.title==='Glass form integration' && paper.pdf.size_bytes>0)).toBe(true);
});

test('confirms an arXiv version update through the glass import form with mocked Actions', async ({page}) => {
  const source=structuredClone(fixtureLibrary); source.papers[0].arxiv_id='2401.00001'; source.papers[0].arxiv_version=1;
  const {library}=await mockGitHub(page,source);
  const {editableSchema}=await import('../src/services/model');
  const metadata=editableSchema.parse({...source.papers[0],title:'Glass arXiv version update',arxiv_version:2});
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
  await page.goto('/#/library'); await page.getByRole('button',{name:'Import',exact:true}).click();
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
  await page.getByRole('button',{name:'Import',exact:true}).click();
  dialog=page.getByRole('dialog',{name:'Add paper',exact:true});
  await expect(dialog.getByRole('tab',{name:'Import arXiv',exact:true})).toHaveAttribute('aria-selected','true');
  await dialog.getByRole('tab',{name:'Upload PDF',exact:true}).click();
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.getByRole('button',{name:'Import',exact:true}).click();
  await expect(dialog.getByRole('tab',{name:'Import arXiv',exact:true})).toHaveAttribute('aria-selected','true');
});

test('imports multiple arXiv links into separate collections and retries only failed papers',async({page},testInfo)=>{
  const {mockArxivJobs}=await import('./mock-arxiv');
  const jobs=await mockArxivJobs(page,{failImportOnce:'2401.00002'});
  await page.goto('/#/library');await page.getByRole('button',{name:'Import',exact:true}).click();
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
  await page.goto('/#/library');await page.getByRole('button',{name:'Import',exact:true}).click();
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
  await page.goto('/#/library');await page.getByRole('button',{name:'Import',exact:true}).click();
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
