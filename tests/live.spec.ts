import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { makePdf } from './fixtures/library';
import { MAX_PDF } from '../src/services/model';

const repository = 'RoboPaper/paper-library';
const branch = process.env.ROBOPAPER_TEST_BRANCH ?? '';
const enabled = Boolean(process.env.ROBOPAPER_LIVE && branch.startsWith('integration/'));
test.skip(!enabled, 'Set ROBOPAPER_LIVE and an isolated integration branch.');
const token = enabled ? getToken() : '';
const rtTitle = /RT-2: Vision-Language-Action Models/;
const root = 'https://api.github.com/repos/' + repository;
const viewer = (page: Page) => page.locator('embedpdf-viewer');
const rasters = (page: Page) => viewer(page).locator('div[style*="--epdf-page-background"] img[draggable="false"][alt=""][src]');

async function captureDialog(page: Page, name: string) {
  if (!process.env.ROBOPAPER_SCREENSHOTS) return;
  const folder = resolve(process.env.ROBOPAPER_SCREENSHOTS);
  mkdirSync(folder, { recursive: true });
  await page.getByRole('dialog', {name:'Add paper'}).screenshot({path: resolve(folder, name + '.png')});
}
function getToken() {
  if (process.env.ROBOPAPER_TEST_TOKEN) return process.env.ROBOPAPER_TEST_TOKEN;
  const auth = spawnSync('git', ['credential', 'fill'], { encoding: 'utf8', input: 'protocol=https\nhost=github.com\n\n',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  const password = auth.stdout?.split('\n').find(line => line.startsWith('password='))?.slice(9);
  if (!password) throw new Error('No authorized test credential is available.');
  return password;
}

async function connect(page: Page) {
  await page.goto('/#/settings');
  await page.getByLabel('Branch', { exact: true }).fill(branch);
  await page.getByLabel('Personal access token').fill(token);
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(page.getByText(/^Connected as @/)).toBeVisible({ timeout: 30_000 });
}

async function index() {
  const response = await fetch(`${root}/contents/data/papers.json?ref=${encodeURIComponent(branch)}`, {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw+json' },
  });
  expect(response.status).toBe(200);
  return await response.json() as { papers: Array<{ title: string; id: string; importance: number; status: string; category_ids: string[]; pdf: { path: string; size_bytes: number }; notes?: string }> };
}

test('renders and measures a real private robotics PDF over authenticated CORS', async ({ page }) => {
  await connect(page);
  const cdp = await page.context().newCDPSession(page);
  const heapBefore = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  const network: string[] = [];
  page.on('request', req => { if (/embedpdf.*(?:worker|wasm)|\/contents\/pdfs\//.test(req.url())) network.push(req.url()); });
  await page.getByRole('link', {name:'Overview', exact:true}).click();
  const started = Date.now();
  await page.getByRole('button', {name:rtTitle}).first().click();
  await expect(rasters(page).first()).toBeVisible({timeout:90_000});
  const firstRender = Date.now() - started;
  await expect.poll(() => rasters(page).first().evaluate((img:HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('combobox',{name:'PDF page colors'}).click();
  await page.getByRole('option',{name:'Night',exact:true}).click();
  await expect(rasters(page).first()).toHaveCSS('filter', /invert/);
  const zoomControl = viewer(page).getByRole('textbox',{name:'Zoom Level'});
  const oldZoom = Number(await zoomControl.inputValue());
  const zoomStart = Date.now();
  await viewer(page).getByRole('button', {name:'Zoom In',exact:true}).click();
  await expect(rasters(page).first()).toBeVisible();
  await expect.poll(async () => Number(await zoomControl.inputValue())).toBeGreaterThan(oldZoom);
  const zoomMs = Date.now() - zoomStart;
  expect(network.filter(url => url.includes('/contents/pdfs/'))).toHaveLength(1);
  expect(network.some(url => url.includes('embedpdf-worker'))).toBe(true);
  expect(network.some(url => url.endsWith('.wasm'))).toBe(true);
  const origin = new URL(page.url()).origin;
  expect(network.filter(url => url.includes('embedpdf')).every(url => new URL(url).origin === origin)).toBe(true);
  const data = await index();
  const paper = data.papers.find(p => rtTitle.test(p.title))!;
  expect(paper.pdf.size_bytes).toBeGreaterThan(5 * 1024 * 1024);
  const rasterCount = await rasters(page).count();
  const heapWithPDF = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  await expect.poll(() => page.workers().length).toBeGreaterThan(0);
  await page.getByRole('link', {name:'Settings',exact:true}).click();
  await expect.poll(() => page.workers().length).toBe(0);
  console.log(JSON.stringify({ check:'private-pdf', pdfBytes:paper.pdf.size_bytes, firstRasterMs:firstRender, zoomInteractionMs:zoomMs, rasterCount, heapBefore, heapWithPDF, workersAfterLeaving:page.workers().length }));
  await page.goto('/#/reader/' + paper.id);
  await page.reload();
  await expect(page.getByRole('heading', {name:'Paper unavailable'})).toBeVisible();
  expect(await page.evaluate(() => Object.values(localStorage).some(value => value.includes('github_pat_') || value.includes('gho_')))).toBe(false);
});

test('commits real upload, cross-session edits, replacement and deletion to GitHub', async ({ page, browser }) => {
  await connect(page);
  const label = 'Integration ' + Date.now();
  await page.getByRole('link', {name:'Overview', exact:true}).click();
  await page.getByRole('button', {name:'New category', exact:true}).click();
  await page.getByLabel('Name', {exact:true}).fill(label);
  await page.getByRole('button', {name:'Save changes'}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0, {timeout:40_000});
  await page.getByRole('button', {name:'Add paper', exact:true}).last().click();
  const dialog = page.getByRole('dialog');
  await captureDialog(page, 'add-paper-upload');
  await dialog.getByLabel('Choose PDF file').setInputFiles({ name:'bad.pdf', mimeType:'application/pdf', buffer:Buffer.from('wrong type') });
  await expect(dialog.getByRole('alert')).toContainText(/valid PDF/);
  await dialog.getByLabel('Choose PDF file').setInputFiles({ name:'long.pdf', mimeType:'application/pdf', buffer:Buffer.from(makePdf(label, 150, 6 * 1024 * 1024)) });
  await expect(dialog.getByText('long.pdf')).toBeVisible({timeout:40_000});
  await dialog.getByLabel('Full title').fill(label);
  await dialog.getByRole('button',{name:'Categories',exact:true}).click();
  await page.getByRole('option',{name:label,exact:true}).click();
  await page.keyboard.press('Escape');
  await dialog.getByLabel(/New tags/).fill(label);
  await dialog.getByLabel('New root category').fill(label + ' root');
  await dialog.getByRole('button', {name:'Save paper'}).click();
  await Promise.race([
    expect(dialog).toHaveCount(0, {timeout:100_000}),
    dialog.getByRole('alert').waitFor({timeout:105_000}).then(async () => { throw new Error((await dialog.getByRole('alert').textContent()) ?? 'Upload failed'); }),
  ]);
  const pdfReady = Date.now();
  await expect(rasters(page).first()).toBeVisible({timeout:75_000});
  const openMs = Date.now() - pdfReady;
  const recorded = (await index()).papers.find(item => item.title===label)!;
  expect(recorded.pdf.size_bytes).toBeGreaterThan(6 * 1024 * 1024);
  expect(recorded.category_ids).toHaveLength(2);
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
  const recent = await fetch(`${root}/commits?sha=${encodeURIComponent(branch)}&path=${encodeURIComponent(recorded.pdf.path)}&per_page=1`, { headers });
  const [{ sha }] = await recent.json() as [{ sha: string }];
  const uploadCommit = await fetch(`${root}/commits/${sha}`, { headers }).then(r => r.json()) as { files: [{ filename: string }] };
  expect(uploadCommit.files.map(file => file.filename).sort()).toEqual(['data/categories.json', 'data/papers.json', 'data/tags.json', recorded.pdf.path].sort());
  await expect(page.locator('.pdf-footer')).toContainText('150 pages');
  const before = await rasters(page).count();
  expect(before).toBeLessThan(35);
  await viewer(page).getByRole('button',{name:'1 / 150',exact:true}).click();
  const jump = viewer(page).getByRole('textbox',{name:'Go to page',exact:true});
  await jump.press(process.platform === 'darwin' ? 'Meta+a' : 'Control+a');
  await jump.pressSequentially('145');
  await expect(jump).toHaveValue('145');
  await jump.press('Enter');
  await expect(viewer(page).getByRole('button',{name:'145 / 150',exact:true})).toBeVisible({timeout:15_000});
  await expect(rasters(page).first()).toBeVisible();
  const later = await rasters(page).count();
  expect(later).toBeLessThan(35);
  console.log(JSON.stringify({check:'long-pdf',pages:150,pdfBytes:recorded.pdf.size_bytes,postCommitToFirstRasterMs:openMs,visibleRasters:before,jumpRasters:later}));

  const second = await browser.newContext();
  try {
    const other = await second.newPage();
    await connect(other);
    await other.getByRole('link', {name:'Overview', exact:true}).click();
    await other.locator('.paper-title').filter({hasText:label}).click();
    await expect(other.getByRole('heading', {name:label})).toBeVisible();
    await Promise.all([
      page.getByRole('complementary', {name:'Paper inspector'}).getByRole('button', {name:'4 stars', exact:true}).click(),
      (async () => {
        await other.getByRole('combobox',{name:'Change reading status'}).click();
        await other.getByRole('option',{name:'Reading',exact:true}).click();
      })(),
    ]);
    await expect.poll(async () => {
      const p = (await index()).papers.find(item => item.id === recorded.id);
      return [p?.importance,p?.status];
    }, {timeout:60_000,intervals:[2000,3000]}).toEqual([4,'reading']);

    await page.getByText('Notes', {exact:true}).click();
    await page.getByRole('textbox', {name:'Markdown source'}).fill('# 已验证');
    await page.getByRole('button', {name:'Save notes'}).click();
    await expect(page.locator('.notification[role=status]').filter({hasText:'Saved notes'})).toBeVisible({timeout:40_000});
    expect((await index()).papers.find(item => item.id === recorded.id)?.notes).toBe('# 已验证');

    const inspector = page.getByRole('complementary', {name:'Paper inspector'});
    await inspector.getByRole('button', {name:'Move paper',exact:true}).click();
    await inspector.getByRole('button',{name:'Categories',exact:true}).click();
    await page.getByRole('option',{name:label,exact:true}).click();
    await page.keyboard.press('Escape');
    await inspector.getByRole('button', {name:'Save categories',exact:true}).click();
    await expect(page.locator('.notification[role=status]').filter({hasText:'Moved paper'})).toBeVisible({timeout:40_000});
    expect((await index()).papers.find(item => item.id === recorded.id)?.category_ids).toHaveLength(1);
    await inspector.getByRole('button', {name:'Edit paper', exact:true}).first().click();
    await dialog.getByLabel('Full title').fill(label+' updated');
    await dialog.getByLabel('Choose PDF file').setInputFiles({ name:'replacement.pdf', mimeType:'application/pdf', buffer:Buffer.from(makePdf(label+' updated', 3)) });
    await expect(dialog.getByText('replacement.pdf')).toBeVisible();
    await dialog.getByRole('button', {name:'Save changes'}).click();
    await expect(dialog).toHaveCount(0, {timeout:70_000});
    const replaced = (await index()).papers.find(item => item.id === recorded.id)!;
    expect(replaced.title).toBe(label+' updated');
    expect(replaced.pdf.path).not.toBe(recorded.pdf.path);
    await expect(page.locator('.pdf-footer')).toContainText('3 pages');
    await inspector.getByRole('button', {name:'Delete paper', exact:true}).click();
    const confirmation = page.getByRole('alertdialog',{name:'Delete paper'});
    await confirmation.getByRole('button',{name:'Delete paper',exact:true}).click();
    await expect(confirmation).toHaveCount(0,{timeout:60_000});
    expect((await index()).papers.some(item => item.id === recorded.id)).toBe(false);
    const deleted = await fetch(`${root}/contents/${replaced.pdf.path}?ref=${encodeURIComponent(branch)}`, { headers });
    expect(deleted.status).toBe(404);
  } finally {
    await second.close();
  }
});

test('dispatches arXiv Actions from the browser and verifies the resulting index', async ({ page }) => {
  const source = process.env.ROBOPAPER_ARXIV_TEST_ID;
  test.skip(!source, 'Set an arXiv ID missing from the isolated branch, or a newer version.');
  await connect(page);
  await page.getByRole('link', {name:'Overview', exact:true}).click();
  await page.getByRole('button',{name:'Import arXiv',exact:true}).click();
  const dialog = page.getByRole('dialog',{name:'Add paper'});
  await dialog.getByLabel('arXiv URL or identifier').fill(source!);
  await captureDialog(page, 'add-paper-arxiv');
  await dialog.getByRole('button', {name:'Fetch metadata'}).click();
  await expect(dialog.getByLabel('Full title')).toBeVisible({timeout:120_000});
  const title = await dialog.getByLabel('Full title').inputValue();
  await dialog.getByLabel('Short title').fill('Browser import fixture');
  await dialog.getByRole('button', {name:'Confirm import'}).click();
  await expect(dialog).toHaveCount(0, {timeout:165_000});
  const imported = (await index()).papers.find(p => p.title === title && p.pdf.size_bytes > 0);
  expect(imported).toBeDefined();
  await expect(page).toHaveURL(new RegExp('#/reader/' + imported!.id + '$'), {timeout:30_000});
  await expect(rasters(page).first()).toBeVisible({timeout:90_000});
});

test('rejects an invalid GitHub credential without retaining it', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByLabel('Personal access token').fill('robopaper-invalid-test-credential');
  await page.getByRole('button', { name: 'Test connection', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('GitHub rejected the token', {timeout: 30_000});
  await expect(page.getByText('Disconnected', {exact:true})).toBeVisible();
  expect(await page.evaluate(() => Object.values(localStorage).some(value => value.includes('robopaper-invalid-test-credential')))).toBe(false);
});

test('rejects duplicate and oversized PDFs before attempting writes', async ({ page }) => {
  await connect(page);
  const paper = (await index()).papers.find(item => rtTitle.test(item.title))!;
  const response = await fetch(`${root}/contents/${paper.pdf.path}?ref=${encodeURIComponent(branch)}`, {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw+json' },
  });
  expect(response.status).toBe(200);
  const duplicate = Buffer.from(await response.arrayBuffer());
  let writes = 0;
  await page.route('https://api.github.com/**', route => {
    if (route.request().method() === 'GET' || route.request().method() === 'OPTIONS') return route.continue();
    writes++;
    return route.abort();
  });
  await page.getByRole('link', {name:'Overview',exact:true}).click();
  await page.getByRole('button', {name:'Add paper',exact:true}).last().click();
  const dialog = page.getByRole('dialog', {name:'Add paper'});
  const file = dialog.getByLabel('Choose PDF file');
  await file.setInputFiles({ name:'oversized.pdf', mimeType:'application/pdf', buffer:Buffer.alloc(MAX_PDF + 1) });
  await expect(dialog.getByRole('alert')).toHaveText('Choose a PDF up to 25 MiB.', {timeout:40_000});
  await file.setInputFiles({ name:'duplicate.pdf', mimeType:'application/pdf', buffer:duplicate });
  await expect(dialog.getByRole('alert')).toHaveText('This PDF already exists in the library.', {timeout:90_000});
  expect(writes).toBe(0);
});

test('keeps the last saved data when writes are denied and reconnects after a 401', async ({ page }) => {
  let consoleExposedCredential = false;
  page.on('console', message => { consoleExposedCredential ||= message.text().includes(token); });
  await connect(page);
  const paper = (await index()).papers.find(item => rtTitle.test(item.title))!;
  const cors = { 'access-control-allow-origin': '*' };
  const blocked = '**/git/blobs';
  await page.route(blocked, route => route.fulfill({ status:403, headers:cors }));
  await page.getByRole('link', {name:'Overview',exact:true}).click();
  const row = page.getByRole('row').filter({has:page.getByRole('button',{name:rtTitle})});
  const candidate = row.getByRole('button', {name:paper.importance === 4 ? '5 stars' : '4 stars',exact:true});
  await candidate.click();
  await expect(page.getByRole('alert').filter({hasText:'GitHub denied access'})).toBeVisible({timeout:40_000});
  await expect(candidate).toHaveAttribute('aria-pressed', 'false');
  expect((await index()).papers.find(item => item.id === paper.id)?.importance).toBe(paper.importance);

  await page.unroute(blocked);
  const ref = '**/git/ref/heads/**';
  await page.route(ref, route => route.fulfill({ status:401, headers:cors }));
  await page.getByRole('link', {name:'Settings',exact:true}).click();
  await page.getByRole('link',{name:'Library Management',exact:true}).click();
  await page.getByRole('button', {name:'Refresh library',exact:true}).click();
  await expect(page.getByRole('alert').filter({hasText:'invalid or expired'})).toBeVisible({timeout:40_000});
  await page.unroute(ref);
  await connect(page);
  await expect(page.getByLabel('Personal access token')).toHaveValue('');
  expect(consoleExposedCredential).toBe(false);
});
