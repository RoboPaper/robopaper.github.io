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

function prepare(library: Library, pages = 5, attachmentSize = 0) {
  const papers = structuredClone(library.papers);
  const pdfs = new Map<string, Uint8Array>();
  for (const paper of papers) {
    const bytes = makePdf(paper.title, pages, attachmentSize);
    paper.pdf = { ...paper.pdf, size_bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
    pdfs.set(paper.pdf.path, bytes);
  }
  return { library: { ...structuredClone(library), papers }, pdfs };
}

/** Serve a private-library fixture through the same API shape as GitHub. */
export async function mockGitHub(page: Page, source: Library = fixtureLibrary, options: { writable?: boolean; pages?: number; attachmentSize?: number; sha256?: boolean } = {}) {
  const { library, pdfs } = prepare(source, options.pages, options.attachmentSize);
  if (options.sha256 === false) for (const paper of library.papers) delete paper.pdf.sha256;
  const blobs = new Map<string, Buffer>();
  const files = new Map<string, string>();
  for (const [path, bytes] of pdfs) {
    const sha = createHash('sha1').update(bytes).digest('hex');
    blobs.set(sha, Buffer.from(bytes)); files.set(path, sha);
  }
  let head = 'a'.repeat(40);
  let staged: { path:string; sha:string | null }[] = [];
  const commit = 'c'.repeat(40);
  await page.route('https://api.github.com/**', async route => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers: cors});
    const path = new URL(request.url()).pathname;
    const json = (value: unknown) => route.fulfill({
      status: 200,
      headers: {...cors, 'content-type': 'application/json'},
      body: JSON.stringify(value),
    });
    if (!options.writable && request.method() === 'POST' && path === `${repository}/git/blobs`) {
      const payload = request.postDataJSON();
      const bytes = Buffer.from(payload.content, 'base64');
      return json({sha: createHash('sha1').update(bytes).digest('hex')});
    }
    if (!options.writable && request.method() === 'POST' && path === `${repository}/git/trees`) return json({sha:'d'.repeat(40)});
    if (!options.writable && request.method() === 'POST' && path === `${repository}/git/commits`) return json({sha: 'c'.repeat(40)});
    if (!options.writable && request.method() === 'PATCH' && path === `${repository}/git/refs/heads/main`) return json({object:{sha:'c'.repeat(40)}});
    if (request.method() === 'GET' && path === `${repository}/git/commits/${head}`) return json({tree:{sha:'b'.repeat(40)}});
    if (request.method() === 'GET' && path === `${repository}/git/trees/${'b'.repeat(40)}`) return json({tree:[...files].map(([path,sha]) => ({path,sha,type:'blob'}))});
    if (options.writable) {
      const payload = request.method() === 'GET' ? null : request.postDataJSON();
      if (path === `${repository}/git/commits/${head}`) return json({tree:{sha:'b'.repeat(40)}});
      if (path === `${repository}/git/trees/${'b'.repeat(40)}`) return json({tree:[...files].map(([path,sha]) => ({path,sha,type:'blob'}))});
      if (path === `${repository}/git/blobs`) {
        const bytes = Buffer.from(payload.content,'base64');
        const sha = createHash('sha1').update(bytes).digest('hex'); blobs.set(sha,bytes);
        return json({sha});
      }
      if (path === `${repository}/git/trees`) { staged = payload.tree; return json({sha:'d'.repeat(40)}); }
      if (path === `${repository}/git/commits`) return json({sha:commit});
      if (path === `${repository}/git/refs/heads/main`) {
        for (const item of staged) {
          if (!item.sha) { files.delete(item.path); pdfs.delete(item.path); continue; }
          files.set(item.path,item.sha);
          const bytes = blobs.get(item.sha)!;
          if (item.path.startsWith('data/')) Object.assign(library,JSON.parse(bytes.toString()));
          else pdfs.set(item.path,new Uint8Array(bytes));
        }
        head = commit; return json({object:{sha:head}});
      }
    }
    if (path === '/user') return json({login: 'tester'});
    if (path === repository) return json({private: true});
    if (path === `${repository}/git/ref/heads/main`) return json({object: {sha: head}});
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
  return {library};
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
