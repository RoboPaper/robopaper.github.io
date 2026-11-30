import { describe, expect, it } from 'vitest';
import { base64, digest } from '../src/services/github';
import { demoLibrary, makePdf } from '../src/services/demo';
import { bibtex, parseArxiv, validateLibrary } from '../src/services/model';
import { paperPatch } from '../src/app/workspace';

describe('Versioned library data', () => {
  it('parses modern and legacy arXiv identifiers and restricts external hosts', () => {
    expect(parseArxiv('https://arxiv.org/pdf/2307.15818v2.pdf?source=test')).toEqual({ id: '2307.15818', version: 2 });
    expect(parseArxiv('arXiv: hep-th/9901001')).toEqual({ id: 'hep-th/9901001', version: null });
    expect(() => parseArxiv('https://arxiv.org.invalid/abs/2307.15818')).toThrow();
    expect(() => parseArxiv('2307.15818v0')).toThrow();
  });
  it('validates references and enforces a forest of categories', () => {
    const fresh = structuredClone(demoLibrary);
    expect(validateLibrary(fresh)).toBe(fresh);
    fresh.categories[0].parent_id = fresh.categories[1].id;
    fresh.categories[1].parent_id = fresh.categories[0].id;
    expect(() => validateLibrary(fresh)).toThrow(/circular/);
    fresh.categories.forEach(c => { c.parent_id = null; });
    fresh.papers[0].tag_ids.push('missing');
    expect(() => validateLibrary(fresh)).toThrow(/reference/);
  });
  it('rejects a second record for the same attachment', () => {
    const fresh = structuredClone(demoLibrary);
    fresh.papers[1].pdf.sha256 = fresh.papers[0].pdf.sha256;
    expect(() => validateLibrary(fresh)).toThrow(/already exists/);
  });
  it('applies narrow changes to current data and rejects stale field edits', () => {
    const fresh = structuredClone(demoLibrary);
    const initial = structuredClone(fresh.papers[0]);
    fresh.papers[0].title = 'Remote title';
    paperPatch(fresh, initial.id, { importance: 2 }, initial);
    expect(fresh.papers[0].title).toBe('Remote title');
    expect(fresh.papers[0].importance).toBe(2);
    expect(() => paperPatch(fresh, initial.id, { title: 'Local title' }, initial)).toThrow(/another device/);
  });
  it('preserves Unicode citations and escapes BibTeX punctuation', () => {
    expect(bibtex({ ...demoLibrary.papers[0], title: '触觉 & {机器人}' })).toContain('触觉 \\& \\{机器人\\}');
  });
  it('hashes and base64-encodes a multi-megabyte PDF byte-for-byte', async () => {
    const bytes = makePdf('Test', 1, 2 * 1024 * 1024);
    expect(Buffer.from(base64(bytes), 'base64')).toEqual(Buffer.from(bytes));
    expect(await digest(bytes)).toMatch(/^[a-f0-9]{64}$/);
    expect(await digest(bytes)).toBe(await digest(bytes.slice()));
  });
});

it('ranks titles and resolves versioned arXiv and DOI queries exactly', async () => {
  const { paperSearch } = await import('../src/services/search');
  const library = structuredClone(demoLibrary);
  const primary = library.papers[0];
  primary.short_title = 'Precision Policy';
  primary.arxiv_id = '2307.15818';
  primary.arxiv_version = 2;
  primary.doi = '10.1234/Precision';
  library.papers[1].authors.push('Precision Policy');
  const search = paperSearch(library);
  expect(search('precision policy')[0].id).toBe(primary.id);
  expect(search('https://arxiv.org/pdf/2307.15818v2.pdf').map(p => p.id)).toEqual([primary.id]);
  expect(search('arXiv:2307.15818v1')).toEqual([]);
  expect(search('https://doi.org/10.1234/PRECISION').map(p => p.id)).toEqual([primary.id]);
  expect(search('10.1234/precisio')).toEqual([]);
});
