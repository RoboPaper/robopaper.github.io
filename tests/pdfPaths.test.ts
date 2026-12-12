import { describe, expect, it } from 'vitest';
import { encodeGitHubPath, normalizePdfPaths } from '../src/services/github';
import type { Library, Paper } from '../src/services/model';
import {
  collectionChain, collectionFolder, pdfPathFor, resolvePdfStoragePath, uniquePdfPath,
} from '../src/services/pdfPaths';
import { fixtureLibrary } from './fixtures/library';

const categories = [
  { id: 'vla', name: 'VLA', parent_id: null, order: 0 },
  { id: 'memory', name: 'Memory VLA', parent_id: 'vla', order: 0 },
  { id: 'mimic', name: 'MimicGen', parent_id: 'memory', order: 0 },
  { id: 'world', name: 'World Model', parent_id: null, order: 1 },
  { id: 'video', name: 'Video Prediction', parent_id: 'world', order: 0 },
  { id: 'chinese', name: '视觉 记忆', parent_id: null, order: 2 },
  { id: 'special', name: 'A/B: "Touch"', parent_id: null, order: 3 },
];

const paper = (id: string, title: string, categoryIds: string[], path = 'pdfs/legacy.pdf'): Paper => ({
  ...fixtureLibrary.papers[0],
  id,
  title,
  category_ids: categoryIds,
  pdf: { ...fixtureLibrary.papers[0].pdf, path },
});

const library = (papers: Paper[], cats = categories): Library => ({
  papers,
  categories: cats,
  tags: [],
});

describe('collection-aware PDF paths', () => {
  it('resolves one, two and deeper collection levels with stable IDs', () => {
    expect(resolvePdfStoragePath(paper('p1', 'Paper A', ['vla']), categories)).toBe('pdfs/VLA/Paper-A.pdf');
    expect(resolvePdfStoragePath(paper('p2', 'Paper A', ['memory']), categories)).toBe('pdfs/VLA/Memory-VLA/Paper-A.pdf');
    expect(resolvePdfStoragePath(paper('p3', 'Paper A', ['mimic']), categories)).toBe('pdfs/VLA/Memory-VLA/MimicGen/Paper-A.pdf');
    expect(collectionChain('mimic', categories).map(category => category.id)).toEqual(['vla', 'memory', 'mimic']);
  });

  it('preserves Unicode and sanitizes spaces and unsafe filename characters', () => {
    expect(resolvePdfStoragePath(paper('p1', 'A/B: "Touch" 论文', ['chinese']), categories))
      .toBe('pdfs/视觉-记忆/A-B-Touch-论文.pdf');
    expect(resolvePdfStoragePath(paper('p2', '$π_{0.5}$: A Model', ['special']), categories))
      .toBe('pdfs/A-B-Touch/$π_{0.5}$-A-Model.pdf');
    expect(resolvePdfStoragePath(paper('p3', '..', []), categories)).toBe('pdfs/Uncategorized/paper.pdf');
  });

  it('uses the first collection as the documented primary collection', () => {
    expect(resolvePdfStoragePath(paper('p1', 'Paper', ['world', 'vla']), categories)).toBe('pdfs/World-Model/Paper.pdf');
  });

  it('updates the path on collection rename and parent moves without changing IDs', () => {
    const renamed = categories.map(category => category.id === 'memory' ? { ...category, name: 'Episodic Memory' } : category);
    expect(resolvePdfStoragePath(paper('p1', 'Paper', ['memory']), renamed)).toBe('pdfs/VLA/Episodic-Memory/Paper.pdf');
    expect(collectionChain('memory', renamed).map(category => category.id)).toEqual(['vla', 'memory']);

    const moved = categories.map(category => category.id === 'memory' ? { ...category, parent_id: 'world' } : category);
    expect(resolvePdfStoragePath(paper('p1', 'Paper', ['mimic']), moved)).toBe('pdfs/World-Model/Memory-VLA/MimicGen/Paper.pdf');
  });

  it('keeps sanitized sibling collisions distinct with stable ID suffixes', () => {
    const colliding = [
      { id: 'space', name: 'A B', parent_id: null, order: 0 },
      { id: 'hyphen', name: 'A-B', parent_id: null, order: 1 },
    ];
    const first = resolvePdfStoragePath(paper('p1', 'One', ['space']), colliding);
    const second = resolvePdfStoragePath(paper('p2', 'Two', ['hyphen']), colliding);
    expect(first).toBe('pdfs/A-B--space/One.pdf');
    expect(second).toBe('pdfs/A-B--hyphen/Two.pdf');
    expect(first).not.toBe(second);
    expect(collectionFolder(colliding[0], colliding)).toBe('A-B--space');
  });

  it('reserves the unassigned folder name and rejects broken hierarchies', () => {
    const reserved = [{ id: 'category', name: 'Uncategorized', parent_id: null, order: 0 }];
    expect(resolvePdfStoragePath(paper('p1', 'Paper', ['category']), reserved))
      .toBe('pdfs/Uncategorized--category/Paper.pdf');
    const cycle = [
      { id: 'a', name: 'A', parent_id: 'b', order: 0 },
      { id: 'b', name: 'B', parent_id: 'a', order: 0 },
    ];
    expect(() => resolvePdfStoragePath(paper('p1', 'Paper', ['a']), cycle)).toThrow(/cycle/i);
    expect(() => resolvePdfStoragePath(paper('p1', 'Paper', ['missing']), categories)).toThrow(/no longer exists/i);
  });

  it('encodes every GitHub path segment without changing POSIX separators', () => {
    expect(encodeGitHubPath('pdfs/视觉 记忆/Paper #1.pdf')).toBe('pdfs/%E8%A7%86%E8%A7%89%20%E8%AE%B0%E5%BF%86/Paper%20%231.pdf');
  });

  it('avoids case-insensitive filename collisions deterministically', () => {
    const used = new Set(['pdfs/vla/paper.pdf']);
    expect(uniquePdfPath('pdfs/VLA/Paper.pdf', used)).toBe('pdfs/VLA/Paper-2.pdf');
    expect(uniquePdfPath('pdfs/VLA/Other.pdf', used)).toBe('pdfs/VLA/Other.pdf');
  });

  it('keeps the public pdfPathFor name compatible with the resolver', () => {
    expect(pdfPathFor(paper('p1', 'Paper', ['memory']), categories)).toBe('pdfs/VLA/Memory-VLA/Paper.pdf');
  });
});

describe('PDF path normalization on commit', () => {
  it('moves a legacy flat PDF into the full collection hierarchy', () => {
    const p = paper('p1', 'Paper', ['mimic'], 'pdfs/Paper.pdf');
    const data = library([p]);
    const writes: Parameters<typeof normalizePdfPaths>[1] = [];
    normalizePdfPaths(data, writes, 'RoboPaper/paper-library');
    expect(p.pdf.path).toBe('pdfs/VLA/Memory-VLA/MimicGen/Paper.pdf');
    expect(writes).toContainEqual({ path: 'pdfs/VLA/Memory-VLA/MimicGen/Paper.pdf', data: null, from: 'pdfs/Paper.pdf' });
    expect(writes).toContainEqual({ path: 'pdfs/Paper.pdf', data: null });
  });

  it('moves PDFs when a collection is renamed or its parent changes', () => {
    const data = library([paper('p1', 'Paper', ['memory'], 'pdfs/VLA/Memory-VLA/Paper.pdf')]);
    data.categories = data.categories.map(category => category.id === 'memory' ? { ...category, name: 'Episodic Memory' } : category);
    const writes: Parameters<typeof normalizePdfPaths>[1] = [];
    normalizePdfPaths(data, writes, 'RoboPaper/paper-library');
    expect(data.papers[0].pdf.path).toBe('pdfs/VLA/Episodic-Memory/Paper.pdf');
    expect(writes.some(write => write.from === 'pdfs/VLA/Memory-VLA/Paper.pdf')).toBe(true);

    data.categories = data.categories.map(category => category.id === 'memory' ? { ...category, parent_id: 'world' } : category);
    const second: Parameters<typeof normalizePdfPaths>[1] = [];
    normalizePdfPaths(data, second, 'RoboPaper/paper-library');
    expect(data.papers[0].pdf.path).toBe('pdfs/World-Model/Episodic-Memory/Paper.pdf');
  });

  it('moves a paper when its primary collection changes and leaves other repositories alone', () => {
    const other = paper('p2', 'Other', ['vla'], 'pdfs/VLA/Other.pdf');
    other.pdf.repository = 'Other/library';
    const data = library([paper('p1', 'Paper', ['vla'], 'pdfs/VLA/Paper.pdf'), other]);
    data.papers[0].category_ids = ['world'];
    const writes: Parameters<typeof normalizePdfPaths>[1] = [];
    normalizePdfPaths(data, writes, 'RoboPaper/paper-library');
    expect(data.papers[0].pdf.path).toBe('pdfs/World-Model/Paper.pdf');
    expect(data.papers[1].pdf.path).toBe('pdfs/VLA/Other.pdf');
    expect(writes.filter(write => write.path === 'pdfs/VLA/Other.pdf')).toHaveLength(0);
  });

  it('moves retained PDFs to Uncategorized when a collection is deleted', () => {
    const p = paper('p1', 'Paper', ['vla'], 'pdfs/VLA/Paper.pdf');
    const data = library([p]);
    data.categories = [];
    data.papers[0].category_ids = [];
    const writes: Parameters<typeof normalizePdfPaths>[1] = [];
    normalizePdfPaths(data, writes, 'RoboPaper/paper-library');
    expect(data.papers[0].pdf.path).toBe('pdfs/Uncategorized/Paper.pdf');
    expect(writes).toContainEqual({ path: 'pdfs/Uncategorized/Paper.pdf', data: null, from: 'pdfs/VLA/Paper.pdf' });
    expect(writes).toContainEqual({ path: 'pdfs/VLA/Paper.pdf', data: null });
  });

  it('does not overwrite a pending upload or another paper with the same title', () => {
    const first = paper('p1', 'Same title', ['vla'], 'pdfs/old/one.pdf');
    const second = paper('p2', 'Same title', ['vla'], 'pdfs/old/two.pdf');
    const data = library([first, second]);
    const writes = [{ path: 'pdfs/VLA/Same-title.pdf', data: new Uint8Array([1]) }];
    normalizePdfPaths(data, writes, 'RoboPaper/paper-library');
    expect(new Set(data.papers.map(item => item.pdf.path)).size).toBe(2);
    expect(data.papers.filter(item => item.pdf.path === 'pdfs/VLA/Same-title.pdf')).toHaveLength(1);
    expect(data.papers.filter(item => item.pdf.path.startsWith('pdfs/VLA/Same-title-')).length).toBe(1);
  });
});
