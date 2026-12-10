import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mockGitHub, seedConnection } from './mock-github';
import { fixtureLibrary } from './fixtures/library';

test('measures spatial scrolling and glass optics with synthetic documents', async ({browser, browserName},testInfo) => {
  test.setTimeout(120_000);
  const output = resolve(process.env.ROBOPAPER_SCREENSHOTS ?? '/tmp/robopaper-spatial-bench');
  mkdirSync(output,{recursive:true});
  const context = await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference'});
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem('rp:theme',JSON.stringify('dark')));
  const errors:string[] = []; page.on('pageerror',e => errors.push(e.message));
  const library = structuredClone(fixtureLibrary); library.papers = library.papers.slice(0,2);
  await mockGitHub(page,library,{pages:120,attachmentSize:8*1024*1024}); await seedConnection(page);
  const start = performance.now();
  await page.goto((process.env.ROBOPAPER_BASE_URL ?? 'http://127.0.0.1:4198')+'/#/reader/demo-1');
  const pdf = page.locator('embedpdf-viewer');
  await expect(pdf.locator('img[src]').first()).toBeVisible({timeout:45000});
  const firstRasterMs = performance.now()-start;
  const toggle = page.getByRole('button',{name:'Toggle paper inspector'});
  if (await toggle.getAttribute('aria-pressed') === 'true') await toggle.click();
  await page.getByRole('switch',{name:'Split view'}).click();
  await page.getByRole('region',{name:'Reading pane 2'}).getByText('Click this pane, then open a paper from the library').click();
  await page.getByRole('complementary',{name:'Library explorer'}).getByRole('button',{name:/^Touch before Motion/}).click();
  await expect(pdf.nth(1).locator('img[src]').first()).toBeVisible({timeout:45000});
  // A raster can exist under the loading overlay while the stage is still
  // reasserting a saved camera. Measure reading after both restores settle.
  await expect(page.locator('.pdf-loading')).toHaveCount(0,{timeout:15000});
  const session = browserName === 'chromium' ? await context.newCDPSession(page) : null;
  await session?.send('Performance.enable');
  const metrics = async () => (await session?.send('Performance.getMetrics'))?.metrics.filter(m => ['JSHeapUsedSize','JSHeapTotalSize','Nodes','Documents'].includes(m.name));
  if (process.env.ROBOPAPER_DISABLE_REFRACTION) await page.addStyleTag({content:'.reader-global-tools .glass-optics {backdrop-filter:blur(8px) saturate(120%) !important;}'});
  if (process.env.ROBOPAPER_GECKO_LOW_COST) await page.addStyleTag({content:'.reader-tabs-row > .glass-optics, .reader-global-tools > .glass-optics, embedpdf-viewer::part(toolbar) {backdrop-filter:none !important;background:var(--glass-solid) !important;}'});
  if (process.env.ROBOPAPER_DISABLE_ALL_BLUR) await page.addStyleTag({content:'.research-shell [data-slot="sidebar-inner"], .glass-optics, embedpdf-viewer::part(toolbar) {backdrop-filter:none !important;background:var(--glass-solid) !important;}'});
  if (process.env.ROBOPAPER_GECKO_PAPER_BUDGET) await page.addStyleTag({content:'html{--pdf-page-shadow:0 1px 3px rgb(15 23 42 / .12),0 6px 16px rgb(15 23 42 / .12);}'});
  if (process.env.ROBOPAPER_GECKO_STAGE_CACHE) await page.addStyleTag({content:'.embedpdf-stage{background-image:var(--background-image);background-size:cover;background-position:center;background-attachment:fixed;}'});
  const before = await metrics();
  const frames = page.evaluate(async () => {
    const gaps:number[]=[]; let previous=performance.now();
    await new Promise<void>(resolve => {
      const sample=(time:number) => {gaps.push(time-previous);previous=time;if(gaps.length<150)requestAnimationFrame(sample);else resolve();};
      requestAnimationFrame(sample);
    });
    gaps.shift(); gaps.sort((a,b)=>a-b);
    return {medianMs:gaps[Math.floor(gaps.length*.5)],p95Ms:gaps[Math.floor(gaps.length*.95)],over32ms:gaps.filter(x=>x>32).length,samples:gaps.length};
  });
  const right = page.getByRole('region',{name:'Reading pane 2'});
  const box = (await right.boundingBox())!;
  await page.mouse.move(box.x+box.width*.6,box.y+box.height*.5);
  for(let i=0;i<35;i++){await page.mouse.wheel(0,250);await page.waitForTimeout(40);}
  const frameTiming = await frames;
  const after = await metrics();
  const rasterCounts = await pdf.evaluateAll(els => els.map(el=>el.shadowRoot!.querySelectorAll('img[draggable="false"][alt=""][src]').length));
  expect(rasterCounts.every(n=>n<24)).toBe(true);
  const styles = await page.evaluate(() => {
    const surface = document.querySelector('.reader-global-tools .glass-optics');
    const host = document.querySelector('embedpdf-viewer')!;
    const bar=host.shadowRoot!.querySelector('[part~="toolbar-pager"], [part~="toolbar-main"]')!;
    const paper=host.shadowRoot!.querySelector<HTMLElement>('div[style*="--epdf-page-background"]')!;
    return {enhancement:document.querySelector('.reader-global-tools')?.getAttribute('data-refraction'),optics:surface?getComputedStyle(surface).backdropFilter:null,toolbar:{background:getComputedStyle(bar).backgroundColor,blur:getComputedStyle(bar).backdropFilter},paper:{shadow:[paper,paper.parentElement,paper.parentElement?.parentElement].filter(Boolean).map(el=>getComputedStyle(el!).boxShadow).find(value=>value!=='none'),filter:getComputedStyle(paper).filter,opacity:getComputedStyle(paper).opacity},paperShadows:[...host.shadowRoot!.querySelectorAll('*')].map(el=>getComputedStyle(el).boxShadow).filter(value=>value.includes('48px') || value.includes('6px 16px')),shell:getComputedStyle(document.querySelector('.pdf-shell')!).backgroundColor};
  });
  if (styles.enhancement) {
    expect(styles.paper.filter).toBe('none');
    expect(styles.paper.opacity).toBe('1');
    expect(styles.shell).toBe('rgba(0, 0, 0, 0)');
  }
  if (browserName === 'firefox' && process.env.ROBOPAPER_BENCH_LABEL === 'after') {
    expect(styles.toolbar.blur).toBe('none');
    expect(styles.optics).toBe('none');
  }
  if (styles.enhancement && browserName === 'chromium') {
    expect(styles.enhancement).toBe('edge');
    await page.addStyleTag({content:'.app-background {background-image: repeating-linear-gradient(90deg,#e6eef8 0px,#e6eef8 38px,#243c61 38px,#243c61 44px) !important;} .reader-tabs-row > .glass-optics {background:transparent;backdrop-filter:none !important;}'});
    const row=page.locator('.reader-global-tools');
    await row.screenshot({path:resolve(output,`optical-${testInfo.project.name}-enhanced.png`),animations:'disabled'});
    const baseline=await page.locator('.reader-global-tools .glass-optics').evaluate(el => {const value=(el as HTMLElement).style.backdropFilter;(el as HTMLElement).style.backdropFilter='blur(8px) saturate(120%)';return value;});
    await row.screenshot({path:resolve(output,`optical-${testInfo.project.name}-css.png`),animations:'disabled'});
    await page.locator('.reader-global-tools .glass-optics').evaluate((el,value)=>{(el as HTMLElement).style.backdropFilter=value;},baseline);
  }
  expect(errors).toEqual([]);
  const report={comparisonLabel:process.env.ROBOPAPER_BENCH_LABEL ?? 'after',workers:testInfo.config.workers,scenario:{documents:2,pagesPerDocument:120,attachmentBytesPerDocument:8*1024*1024},browser:browser.version(),firstRasterMs,frameTiming,before,after,rasterCounts,styles,errors};
  writeFileSync(resolve(output,`metrics-${process.env.ROBOPAPER_BENCH_LABEL ?? 'after'}-${testInfo.project.name}${testInfo.repeatEachIndex ? `-${testInfo.repeatEachIndex}` : ''}.json`),JSON.stringify(report,null,2));
  await context.close();
});
