import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mockGitHub, seedConnection } from './mock-github';
import { fixtureLibrary } from './fixtures/library';

test('measures reader rendering without decorative materials', async ({ browser, browserName }, testInfo) => {
  test.setTimeout(120_000);
  const output = resolve(process.env.ROBOPAPER_SCREENSHOTS ?? '/tmp/robopaper-reader-bench');
  mkdirSync(output, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem('rp:theme', JSON.stringify('dark')));
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const library = structuredClone(fixtureLibrary);
  library.papers = library.papers.slice(0, 2);
  await mockGitHub(page, library, { pages: 60, attachmentSize: 4 * 1024 * 1024 });
  await seedConnection(page);

  const start = performance.now();
  await page.goto((process.env.ROBOPAPER_BASE_URL ?? 'http://127.0.0.1:4173') + '/#/reader/demo-1');
  const pdf = page.locator('embedpdf-viewer');
  await expect(pdf.locator('img[src]').first()).toBeVisible({ timeout: 60_000 });
  const firstRasterMs = performance.now() - start;

  const frameTiming = await page.evaluate(async () => {
    const frames: number[] = [];
    let previous = performance.now();
    await new Promise<void>(done => {
      const frame = (time: number) => {
        frames.push(time - previous);
        previous = time;
        if (frames.length < 120) requestAnimationFrame(frame); else done();
      };
      requestAnimationFrame(frame);
    });
    frames.shift();
    frames.sort((a, b) => a - b);
    return {
      medianMs: frames[Math.floor(frames.length * 0.5)],
      p95Ms: frames[Math.floor(frames.length * 0.95)],
      over32ms: frames.filter(value => value > 32).length,
    };
  });

  const materials = await page.evaluate(() => ({
    blur: [...document.querySelectorAll<HTMLElement>('*')].map(el => getComputedStyle(el).backdropFilter).filter(value => value && value !== 'none'),
    backgroundImage: getComputedStyle(document.querySelector('.app-background')!).backgroundImage,
    stageHeight: document.querySelector('.embedpdf-stage')!.getBoundingClientRect().height,
  }));
  expect(materials.blur).toEqual([]);
  expect(materials.backgroundImage).toBe('none');
  expect(materials.stageHeight).toBeGreaterThan(600);
  expect(errors).toEqual([]);

  const report = {
    comparisonLabel: process.env.ROBOPAPER_BENCH_LABEL ?? 'after',
    browser: browser.version(),
    browserName,
    scenario: { documents: 2, pagesPerDocument: 60, attachmentBytesPerDocument: 4 * 1024 * 1024 },
    firstRasterMs,
    frameTiming,
    materials,
    errors,
  };
  writeFileSync(resolve(output, `reader-metrics-${report.comparisonLabel}-${testInfo.project.name}.json`), JSON.stringify(report, null, 2));
  await context.close();
});
