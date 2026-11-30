import { spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const builds = [process.env.ROBOPAPER_BASE_URL ?? 'http://127.0.0.1:4280', process.env.ROBOPAPER_PERF_COMPARE_URL]
  .filter(Boolean).map(value => new URL(value));
for (const build of builds) {
  const loopback = ['127.0.0.1', 'localhost'].includes(build.hostname) && ['http:', 'https:'].includes(build.protocol);
  if (build.origin !== 'https://robopaper.github.io' && !loopback) throw new Error('Use RoboPaper Pages or a loopback test build.');
}
const branch = process.env.ROBOPAPER_TEST_BRANCH ?? '';
if (!branch.startsWith('integration/')) throw new Error('Set ROBOPAPER_TEST_BRANCH to an isolated integration branch.');
const runs = Number(process.env.ROBOPAPER_PERF_RUNS ?? '3');
if (!Number.isSafeInteger(runs) || runs < 1) throw new Error('ROBOPAPER_PERF_RUNS must be a positive integer.');

const token = process.env.ROBOPAPER_TEST_TOKEN ?? spawnSync('git', ['credential', 'fill'], {
  encoding: 'utf8', input: 'protocol=https\nhost=github.com\n\n', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
}).stdout?.split('\n').find(line => line.startsWith('password='))?.slice(9);
if (!token) throw new Error('No authorized GitHub test credential is available.');

const raster = 'div[style*="--epdf-page-background"] img[draggable="false"][alt=""][src]';
const title = /RT-2: Vision-Language-Action Models/;

function installProbe() {
  const probe = { marks: {}, armed: false, blockedWrites: 0 };
  window.readerProbe = probe;
  const stamp = () => performance.timeOrigin + performance.now();
  const mark = name => { probe.marks[name] ??= stamp(); };

  document.addEventListener('click', () => {
    if (probe.armed) { mark('click'); probe.armed = false; }
  }, { capture: true });

  const fetch = window.fetch.bind(window);
  window.fetch = (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    const method = options?.method ?? (input instanceof Request ? input.method : 'GET');
    if (url.hostname === 'api.github.com' && !['GET', 'HEAD'].includes(method.toUpperCase())) {
      probe.blockedWrites++;
      return Promise.reject(new Error('The performance probe allows read-only GitHub requests.'));
    }
    if (url.hostname === 'api.github.com' && url.pathname.includes('/contents/pdfs/') && probe.marks.click) {
      mark('pdfRequest');
      return fetch(input, options).then(response => { mark('pdfHeaders'); return response; });
    }
    return fetch(input, options);
  };

  const body = Object.getOwnPropertyDescriptor(Response.prototype, 'body');
  Object.defineProperty(Response.prototype, 'body', {
    ...body,
    get() {
      const stream = body.get.call(this);
      if (!stream || !this.url.startsWith('https://api.github.com/') || !new URL(this.url).pathname.includes('/contents/pdfs/')) return stream;
      const getReader = stream.getReader.bind(stream);
      stream.getReader = (...args) => {
        const reader = getReader(...args);
        const read = reader.read.bind(reader);
        reader.read = (...args) => read(...args).then(chunk => { if (chunk.done) mark('pdfBodyConsumed'); return chunk; });
        return reader;
      };
      return stream;
    },
  });

  const digest = crypto.subtle.digest.bind(crypto.subtle);
  crypto.subtle.digest = (algorithm, data) => {
    if (data.byteLength < 10_000_000 || !probe.marks.click) return digest(algorithm, data);
    mark('hashStart');
    return digest(algorithm, data).then(result => { mark('hashEnd'); return result; });
  };

  window.Worker = new Proxy(window.Worker, {
    construct(target, args) {
      const worker = Reflect.construct(target, args);
      if (String(args[0]).includes('embedpdf-worker')) {
        mark('workerCreated');
        worker.addEventListener('message', event => {
          // The engine emits ready after WebAssembly and its runtime initialize.
          if (event.data?.kind === 'ready') mark('engineReady');
        });
      }
      return worker;
    },
  });
}

function download(request) {
  const url = new URL(request.url());
  const kind = url.hostname === 'api.github.com' && url.pathname.includes('/contents/pdfs/') ? 'pdf'
    : url.pathname.endsWith('.wasm') ? 'wasm'
      : /embedpdf-worker[^/]*\.js$/.test(url.pathname) ? 'workerScript' : null;
  return kind ? { kind, ...request.timing() } : null;
}

function duration(from, to) {
  return Number.isFinite(from) && Number.isFinite(to) ? Math.round((to - from) * 10) / 10 : null;
}

async function openAndMeasure(page, networks) {
  await page.getByRole('link', { name: 'Overview', exact: true }).first().click();
  const paper = page.getByRole('table').getByRole('button', { name: title })
    .or(page.getByRole('table').getByRole('link', { name: title })).first();
  await paper.waitFor({ timeout: 30_000 });
  networks.length = 0;
  await page.evaluate(() => { window.readerProbe.marks = {}; window.readerProbe.armed = true; });
  await paper.click();
  const handle = await page.waitForFunction(selector => {
    const root = document.querySelector('embedpdf-viewer')?.shadowRoot;
    const image = [...(root?.querySelectorAll(selector) ?? [])].find(node => node.naturalWidth > 0 && node.getBoundingClientRect().width > 0);
    if (image) return performance.timeOrigin + performance.now();
    return false;
  }, raster, { timeout: 90_000, polling: 'raf' });
  const firstRaster = await handle.jsonValue();
  const { marks, blockedWrites } = await page.evaluate(() => window.readerProbe);
  const wasm = networks.find(entry => entry.kind === 'wasm');
  const worker = networks.find(entry => entry.kind === 'workerScript');
  const wasmEnd = wasm ? wasm.startTime + wasm.responseEnd : null;
  return {
    firstRasterMs: duration(marks.click, firstRaster),
    clickToGithubPdfRequestMs: duration(marks.click, marks.pdfRequest),
    githubPdfMs: duration(marks.pdfRequest, marks.pdfBodyConsumed),
    githubPdfResponseToBodyMs: duration(marks.pdfHeaders, marks.pdfBodyConsumed),
    githubPdfTtfbMs: duration(marks.pdfRequest, marks.pdfHeaders),
    pdfResponseToHashMs: duration(marks.pdfBodyConsumed, marks.hashStart),
    sha256Ms: duration(marks.hashStart, marks.hashEnd),
    verifiedPdfToWorkerMs: duration(marks.hashEnd, marks.workerCreated),
    workerScriptMs: duration(0, worker?.responseEnd),
    workerStartToReadyMs: duration(marks.workerCreated, marks.engineReady),
    wasmMs: duration(0, wasm?.responseEnd),
    wasmEndToEngineReadyMs: duration(wasmEnd, marks.engineReady),
    engineReadyToFirstRasterMs: duration(marks.engineReady, firstRaster),
    pdfRequests: networks.filter(entry => entry.kind === 'pdf').length,
    workerRequests: networks.filter(entry => entry.kind === 'workerScript').length,
    wasmRequests: networks.filter(entry => entry.kind === 'wasm').length,
    blockedWrites,
  };
}

const browser = await chromium.launch({ channel: 'chrome' });
console.log(JSON.stringify({ origins: builds.map(build => build.origin), chrome: browser.version(), viewport: [1440, 900], runs }));

async function measure(build, iteration) {
  const context = await browser.newContext({ baseURL: build.href, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light' });
  try {
    await context.addInitScript(installProbe);
    const page = await context.newPage();
    const networks = [];
    page.on('requestfinished', request => { const entry = download(request); if (entry) networks.push(entry); });
    await page.goto('/#/settings');
    if (new URL(page.url()).origin !== build.origin) throw new Error('RoboPaper redirected to an unexpected origin.');
    await page.getByLabel('Branch', { exact: true }).fill(branch);
    await page.getByLabel('Personal access token').fill(token);
    await page.getByRole('button', { name: 'Connect', exact: true }).click();
    await page.getByText(/^Connected as @/).waitFor({ timeout: 30_000 });
    const cold = await openAndMeasure(page, networks);
    const hot = await openAndMeasure(page, networks);
    await page.getByRole('link', { name: 'Overview', exact: true }).first().click();
    await page.waitForFunction(() => !document.querySelector('embedpdf-viewer'));
    const end = Date.now() + 5000;
    while (page.workers().length && Date.now() < end) await delay(50);
    const workersAfterLeaving = page.workers().length;
    console.log(JSON.stringify({ origin: build.origin, iteration, cold, hot, workersAfterLeaving }));
  } finally { await context.close(); }
}

try {
  for (let iteration = 1; iteration <= runs; iteration++) {
    const order = iteration % 2 ? builds : builds.toReversed();
    for (const build of order) await measure(build, iteration);
  }
} catch (error) {
  console.error(String(error).replaceAll(token, '[credential]'));
  process.exitCode = 1;
} finally { await browser.close(); }
