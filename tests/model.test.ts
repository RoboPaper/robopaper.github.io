import { describe, expect, it } from 'vitest';
import { base64 } from '../src/services/github';
import { pdfIdentity, pdfStorageIds } from '../src/services/pdfIdentity';
import { fixtureLibrary, makePdf } from './fixtures/library';
import { bibtex, parseArxiv, validateLibrary } from '../src/services/model';
import { pdfPathFor, uniquePdfPath } from '../src/services/pdfPaths';
import { paperPatch } from '../src/app/workspace';

describe('Library data', () => {
  it('parses modern and legacy arXiv identifiers and restricts external hosts', () => {
    expect(parseArxiv('https://arxiv.org/pdf/2307.15818v2.pdf?source=test')).toEqual({ id: '2307.15818', version: 2 });
    expect(parseArxiv('https://arxiv.org/abs/2307.15818v2/')).toEqual({ id: '2307.15818', version: 2 });
    expect(parseArxiv('arxiv.org/abs/2307.15818')).toEqual({ id: '2307.15818', version: null });
    expect(parseArxiv('arXiv: hep-th/9901001')).toEqual({ id: 'hep-th/9901001', version: null });
    expect(() => parseArxiv('https://arxiv.org.invalid/abs/2307.15818')).toThrow();
    expect(() => parseArxiv('2307.15818v0')).toThrow();
  });
  it('builds readable category/title PDF paths and avoids collisions', () => {
    const category = fixtureLibrary.categories[0];
    const path = pdfPathFor({ title: 'A/B: "Touch" 论文', category_ids: [category.id] }, fixtureLibrary.categories);
    expect(path).toBe(`pdfs/${category.name}/A-B-Touch-论文.pdf`);
    expect(uniquePdfPath(path, new Set([path.toLowerCase()]))).toBe(path.replace(/\.pdf$/, '-2.pdf'));
    expect(pdfPathFor({ title: '..', category_ids: [] }, [])).toBe('pdfs/Uncategorized/paper.pdf');
    const unicode = structuredClone(fixtureLibrary);
    unicode.papers[0].pdf.path = 'pdfs/视觉/论文.pdf';
    expect(validateLibrary(unicode)).toBe(unicode);
  });
  it('validates references and enforces a forest of categories', () => {
    const fresh = structuredClone(fixtureLibrary);
    expect(validateLibrary(fresh)).toBe(fresh);
    fresh.categories[0].parent_id = fresh.categories[1].id;
    fresh.categories[1].parent_id = fresh.categories[0].id;
    expect(() => validateLibrary(fresh)).toThrow(/circular/);
    fresh.categories.forEach(c => { c.parent_id = null; });
    fresh.papers[0].tag_ids.push('missing');
    expect(() => validateLibrary(fresh)).toThrow(/reference/);
  });
  it('rejects a second record for the same PDF path', () => {
    const fresh = structuredClone(fixtureLibrary);
    fresh.papers[1].pdf.path = fresh.papers[0].pdf.path;
    expect(() => validateLibrary(fresh)).toThrow(/path is referenced/);
  });
  it('reads legacy checksums, opaque revisions and records with neither field', () => {
    const legacy = structuredClone(fixtureLibrary);
    expect(validateLibrary(legacy)).toBe(legacy);

    const revisioned = structuredClone(fixtureLibrary);
    delete revisioned.papers[0].pdf.sha256;
    revisioned.papers[0].pdf.revision = 'revision-2026-12-13';
    expect(validateLibrary(revisioned)).toBe(revisioned);

    const plain = structuredClone(fixtureLibrary);
    delete plain.papers[0].pdf.sha256;
    expect(validateLibrary(plain)).toBe(plain);
  });
  it('prefers a revision, preserves legacy keys and has a stable no-checksum fallback', () => {
    const pdf = fixtureLibrary.papers[0].pdf;
    expect(pdfIdentity({ ...pdf, revision: 'opaque-1' })).toBe('revision:opaque-1');
    expect(pdfIdentity({ ...pdf, sha256: 'a'.repeat(64) })).toBe('a'.repeat(64));
    const plain = { ...pdf };
    delete plain.sha256;
    const identity = pdfIdentity(plain);
    expect(identity).toBe(`file:${plain.repository.toLowerCase()}/${plain.path}/${plain.size_bytes}`);
    expect(pdfIdentity({ ...plain })).toBe(identity);
    expect(pdfStorageIds({ ...pdf, revision: 'opaque-1' })).toContain(pdf.sha256);
  });
  it('applies narrow changes to current data and rejects stale field edits', () => {
    const fresh = structuredClone(fixtureLibrary);
    const initial = structuredClone(fresh.papers[0]);
    fresh.papers[0].title = 'Remote title';
    paperPatch(fresh, initial.id, { importance: 2 }, initial);
    expect(fresh.papers[0].title).toBe('Remote title');
    expect(fresh.papers[0].importance).toBe(2);
    expect(() => paperPatch(fresh, initial.id, { title: 'Local title' }, initial)).toThrow(/another device/);
  });
  it('preserves Unicode citations and escapes BibTeX punctuation', () => {
    expect(bibtex({ ...fixtureLibrary.papers[0], title: '触觉 & {机器人}' })).toContain('触觉 \\& \\{机器人\\}');
  });
  it('base64-encodes a multi-megabyte PDF byte-for-byte', () => {
    const bytes = makePdf('Test', 1, 2 * 1024 * 1024);
    expect(Buffer.from(base64(bytes), 'base64')).toEqual(Buffer.from(bytes));
  });
});

it('ranks titles and resolves versioned arXiv and DOI queries exactly', async () => {
  const { paperSearch } = await import('../src/services/search');
  const library = structuredClone(fixtureLibrary);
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
