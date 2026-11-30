import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { makePdf } from '../src/services/demo';

const repository = 'RoboPaper/paper-library';
const branch = process.env.ROBOPAPER_TEST_BRANCH ?? '';
const enabled = Boolean(process.env.ROBOPAPER_LIVE && branch.startsWith('integration/'));
test.skip(!enabled, 'Set ROBOPAPER_LIVE and an isolated integration branch.');
const token = enabled ? getToken() : '';
const rtTitle = /RT-2: Vision-Language-Action Models/;
const root = 'https://api.github.com/repos/' + repository;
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
  page.on('request', req => { if (/pdf\.worker|\/contents\/pdfs\//.test(req.url())) network.push(req.url()); });
  await page.getByRole('link', {name:'Overview', exact:true}).click();
  const started = Date.now();
  await page.getByRole('button', {name:rtTitle}).first().click();
  await expect(page.locator('.canvasWrapper canvas').first()).toBeVisible({timeout:90_000});
  const firstRender = Date.now() - started;
  await expect(page.locator('.textLayer span').filter({hasText:/RT-2/}).first()).toBeVisible();
  await page.getByLabel('PDF page colors').selectOption('night');
  await expect(page.locator('.canvasWrapper canvas').first()).toHaveCSS('filter', /invert/);
  const canvas = page.locator('.canvasWrapper canvas').first();
  const previousWidth = (await canvas.boundingBox())!.width;
  const zoomStart = Date.now();
  await page.getByRole('button', {name:'Zoom in'}).click();
  await expect(page.locator('.canvasWrapper canvas').first()).toBeVisible();
  await expect(page.locator('.pdfViewer .page').first()).toHaveAttribute('data-loaded','true');
  await expect.poll(async () => (await canvas.boundingBox())?.width ?? 0).toBeGreaterThan(previousWidth);
  const zoomMs = Date.now() - zoomStart;
  expect(network.filter(url => url.includes('/contents/pdfs/'))).toHaveLength(1);
  expect(network.some(url => url.includes('pdf.worker'))).toBe(true);
  const data = await index();
  const paper = data.papers.find(p => rtTitle.test(p.title))!;
  expect(paper.pdf.size_bytes).toBeGreaterThan(5 * 1024 * 1024);
  const canvasCount = await page.locator('.canvasWrapper canvas').count();
  const heapWithPDF = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  await expect.poll(() => page.workers().length).toBeGreaterThan(0);
  await page.getByRole('link', {name:'Settings',exact:true}).click();
  await expect.poll(() => page.workers().length).toBe(0);
  console.log(JSON.stringify({ check:'private-pdf', pdfBytes:paper.pdf.size_bytes, firstCanvasMs:firstRender, zoomInteractionMs:zoomMs, canvasCount, heapBefore, heapWithPDF, workersAfterLeaving:page.workers().length }));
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
  await dialog.getByLabel('Choose PDF file').setInputFiles({ name:'bad.pdf', mimeType:'application/pdf', buffer:Buffer.from('wrong type') });
  await expect(dialog.getByRole('alert')).toContainText(/valid PDF/);
  await dialog.getByLabel('Choose PDF file').setInputFiles({ name:'long.pdf', mimeType:'application/pdf', buffer:Buffer.from(makePdf(label, 150, 6 * 1024 * 1024)) });
  await expect(dialog.getByText('long.pdf')).toBeVisible({timeout:40_000});
  await dialog.getByLabel('Full title').fill(label);
  await dialog.getByRole('listbox', {name:'Categories',exact:true}).selectOption({label});
  await dialog.getByLabel(/New tags/).fill(label);
  await dialog.getByLabel('New root category').fill(label + ' root');
  await dialog.getByRole('button', {name:'Save paper'}).click();
  await Promise.race([
    expect(dialog).toHaveCount(0, {timeout:100_000}),
    dialog.getByRole('alert').waitFor({timeout:105_000}).then(async () => { throw new Error((await dialog.getByRole('alert').textContent()) ?? 'Upload failed'); }),
  ]);
  const pdfReady = Date.now();
  await expect(page.locator('.canvasWrapper canvas').first()).toBeVisible({timeout:75_000});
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
  const before = await page.locator('.canvasWrapper canvas').count();
  expect(before).toBeLessThan(20);
  await page.getByLabel('PDF page number').fill('145');
  await page.getByLabel('PDF page number').press('Enter');
  await expect(page.locator('.pdfViewer [data-page-number="145"] canvas')).toBeVisible();
  const later = await page.locator('.canvasWrapper canvas').count();
  expect(later).toBeLessThan(25);
  console.log(JSON.stringify({check:'long-pdf',pages:150,pdfBytes:recorded.pdf.size_bytes,postCommitToFirstCanvasMs:openMs,visibleCanvasCount:before,jumpCanvasCount:later}));

  const second = await browser.newContext();
  try {
    const other = await second.newPage();
    await connect(other);
    await other.getByRole('link', {name:'Overview', exact:true}).click();
    await other.locator('.paper-title').filter({hasText:label}).click();
    await expect(other.getByRole('heading', {name:label})).toBeVisible();
    await Promise.all([
      page.getByRole('complementary', {name:'Paper inspector'}).getByRole('button', {name:'4 stars', exact:true}).click(),
      other.getByLabel('Change reading status').selectOption('reading'),
    ]);
    await expect.poll(async () => {
      const p = (await index()).papers.find(item => item.id === recorded.id);
      return [p?.importance,p?.status];
    }, {timeout:60_000,intervals:[2000,3000]}).toEqual([4,'reading']);

    await page.getByText('Notes', {exact:true}).click();
    await page.getByRole('textbox', {name:'Markdown source'}).fill('# 已验证');
    await page.getByRole('button', {name:'Save notes'}).click();
    await expect(page.getByRole('status').filter({hasText:'Saved notes'})).toBeVisible({timeout:40_000});
    expect((await index()).papers.find(item => item.id === recorded.id)?.notes).toBe('# 已验证');

    const inspector = page.getByRole('complementary', {name:'Paper inspector'});
    await inspector.getByRole('button', {name:'Move paper',exact:true}).click();
    await inspector.getByRole('listbox', {name:'Categories',exact:true}).selectOption({label: label + ' root'});
    await inspector.getByRole('button', {name:'Save categories',exact:true}).click();
    await expect(page.getByRole('status').filter({hasText:'Moved paper'})).toBeVisible({timeout:40_000});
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
    await dialog.getByRole('button', {name:'Delete paper', exact:true}).click();
    await expect(dialog).toHaveCount(0, {timeout:60_000});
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
  await page.getByRole('button', {name:'Add paper', exact:true}).last().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', {name:'Import arXiv'}).click();
  await dialog.getByLabel('arXiv URL or identifier').fill(source!);
  await dialog.getByRole('button', {name:'Fetch metadata'}).click();
  await expect(dialog.getByLabel('Full title')).toBeVisible({timeout:120_000});
  const title = await dialog.getByLabel('Full title').inputValue();
  await dialog.getByLabel('Short title').fill('Browser import fixture');
  await dialog.getByRole('button', {name:'Confirm import'}).click();
  await expect(dialog).toHaveCount(0, {timeout:165_000});
  await expect(page.getByRole('heading', {name:'Browser import fixture'})).toBeVisible();
  expect((await index()).papers.some(p => p.title === title && p.pdf.size_bytes > 0)).toBe(true);
});

test('rejects an invalid GitHub credential without retaining it', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByLabel('Personal access token').fill('robopaper-invalid-test-credential');
  await page.getByRole('button', { name: 'Test connection', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('GitHub rejected the token', {timeout: 30_000});
  await expect(page.getByText('Disconnected', {exact:true})).toBeVisible();
  expect(await page.evaluate(() => Object.values(localStorage).some(value => value.includes('robopaper-invalid-test-credential')))).toBe(false);
});
