import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { connectedPage } from './mock-github';

const output = 'docs/qa/minimal';

test('keeps the minimal workspace fast, static and free of layout churn', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  const backgroundRequests: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => { if (request.url().includes('/backgrounds/')) backgroundRequests.push(request.url()); });
  await connectedPage(page);
  await page.addInitScript(() => {
    localStorage.setItem('rp:theme', JSON.stringify('light'));
    (window as unknown as { __layoutShifts: number[] }).__layoutShifts = [];
    try {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
          if (!shift.hadRecentInput) (window as unknown as { __layoutShifts: number[] }).__layoutShifts.push(shift.value);
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch { /* Engines without Layout Instability expose no entries. */ }
  });
  mkdirSync(output, { recursive: true });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await page.waitForTimeout(600);
  const overview = await page.evaluate(() => ({
    background: getComputedStyle(document.querySelector('.app-background')!).backgroundImage,
    blur: [...document.querySelectorAll<HTMLElement>('*')].map(el => getComputedStyle(el).backdropFilter).filter(value => value && value !== 'none'),
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(overview.background).toBe('none');
  expect(overview.blur).toEqual([]);
  expect(overview.scrollWidth).toBe(1440);

  await page.goto('/#/library');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(8);
  const durations: number[] = [];
  for (const value of ['robot', 'tactile', '']) {
    const start = performance.now();
    await page.getByRole('searchbox', { name: 'Search library' }).fill(value);
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    durations.push(performance.now() - start);
  }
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
  const cls = await page.evaluate(() => {
    const shifts = (window as unknown as { __layoutShifts?: number[] }).__layoutShifts ?? [];
    return shifts.reduce((sum, value) => sum + value, 0);
  });
  const metrics = {
    browser: page.context().browser()?.version(),
    theme: 'light',
    backgroundRequests,
    searchDurationsMs: durations,
    frameTiming,
    cumulativeLayoutShift: cls,
    errors,
  };
  writeFileSync(resolve(output, 'visual-metrics.json'), JSON.stringify(metrics, null, 2));
  expect(backgroundRequests).toEqual([]);
  expect(frameTiming.p95Ms).toBeLessThan(50);
  expect(cls).toBeLessThan(0.1);
  expect(errors).toEqual([]);
});

test('renders the full reader without glass or hidden overflow at large sizes', async ({ page }) => {
  test.setTimeout(120_000);
  await connectedPage(page);
  await page.addInitScript(() => localStorage.setItem('rp:theme', JSON.stringify('dark')));
  await page.setViewportSize({ width: 2560, height: 1440 });
  await page.goto('/#/reader/demo-1');
  await expect(page.locator('embedpdf-viewer img[src]').first()).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('.v1-page-field')).toContainText('/ 5', { timeout: 15_000 });
  const audit = await page.evaluate(() => ({
    blur: [...document.querySelectorAll<HTMLElement>('*')].map(el => getComputedStyle(el).backdropFilter).filter(value => value && value !== 'none'),
    scrollWidth: document.documentElement.scrollWidth,
    pdf: document.querySelector('.v1-pdf-panel')!.getBoundingClientRect().width,
    context: document.querySelector('.v1-context-panel')!.getBoundingClientRect().width,
    page: document.querySelector('.v1-page')!.getBoundingClientRect().width,
    stage: document.querySelector('.embedpdf-stage')!.getBoundingClientRect().height,
  }));
  expect(audit.blur).toEqual([]);
  expect(audit.scrollWidth).toBe(2560);
  expect(audit.page).toBeLessThanOrEqual(2200);
  expect(audit.pdf).toBeGreaterThan(audit.context * 4);
  expect(audit.stage).toBeGreaterThan(1000);
});
