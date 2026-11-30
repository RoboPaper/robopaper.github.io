import { createHash } from 'node:crypto';
import type { Page } from '@playwright/test';
import type { Library } from '../src/services/model';
import { fixtureLibrary, makePdf } from './fixtures/library';

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PATCH, PUT, OPTIONS',
  'access-control-allow-headers': 'Authorization, Accept, Content-Type',
  'access-control-max-age': '600',
};
const repository = '/repos/RoboPaper/paper-library';

function prepare(library: Library) {
  const papers = structuredClone(library.papers);
  const pdfs = new Map<string, Uint8Array>();
  for (const paper of papers) {
    const bytes = makePdf(paper.title);
    paper.pdf = { ...paper.pdf, size_bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
    pdfs.set(paper.pdf.path, bytes);
  }
  return { library: { ...structuredClone(library), papers }, pdfs };
}

/** Serve a private-library fixture through the same API shape as GitHub. */
export async function mockGitHub(page: Page, source: Library = fixtureLibrary) {
  const { library, pdfs } = prepare(source);
  await page.route('https://api.github.com/**', async route => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers: cors});
    const path = new URL(request.url()).pathname;
    const json = (value: unknown) => route.fulfill({
      status: 200,
      headers: {...cors, 'content-type': 'application/json'},
      body: JSON.stringify(value),
    });
    if (path === '/user') return json({login: 'tester'});
    if (path === repository) return json({private: true});
    if (path === `${repository}/git/ref/heads/main`) return json({object: {sha: 'a'.repeat(40)}});
    if (path === `${repository}/contents/data/papers.json`) return json({schema_version: 1, papers: library.papers});
    if (path === `${repository}/contents/data/categories.json`) return json({schema_version: 1, categories: library.categories});
    if (path === `${repository}/contents/data/tags.json`) return json({schema_version: 1, tags: library.tags});
    const prefix = `${repository}/contents/`;
    if (path.startsWith(prefix)) {
      const file = decodeURIComponent(path.slice(prefix.length));
      const bytes = pdfs.get(file);
      if (bytes) return route.fulfill({status: 200, headers: {...cors, 'content-type': 'application/pdf'}, body: Buffer.from(bytes)});
    }
    return route.fulfill({status: 404, headers: {...cors, 'content-type': 'application/json'}, body: JSON.stringify({message: 'not mocked'})});
  });
}

/** Seed the tab-scoped connection so the workspace boots as connected. */
export async function seedConnection(page: Page) {
  await page.addInitScript(() => {
    sessionStorage.setItem('rp:github-connection', JSON.stringify({
      version: 1,
      target: { owner: 'RoboPaper', repo: 'paper-library', branch: 'main' },
      token: 'test-token',
    }));
  });
}

export async function connectedPage(page: Page, library: Library = fixtureLibrary) {
  await mockGitHub(page, library);
  await seedConnection(page);
}
