import Fuse from 'fuse.js';
import { parseArxiv } from './model';
import type { Library } from './model';

function identifier(value: string) {
  const doi = value.trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, '');
  if (/^10\.\d{4,}\/\S+$/i.test(doi)) {
    try { return { key: 'doi' as const, value: decodeURIComponent(doi).toLowerCase() }; }
    catch { return undefined; }
  }
  try {
    const parsed = parseArxiv(value);
    return { key: 'arxiv' as const, value: parsed.id.toLowerCase(), version: parsed.version };
  } catch { return undefined; }
}

export function paperSearch(library: Library) {
  const tags = new Map(library.tags.map(item => [item.id, item.name]));
  const cats = new Map(library.categories.map(item => [item.id, item.name]));
  const entries = library.papers.map(paper => ({
    paper, title: paper.title, short: paper.short_title, authors: paper.authors.join(' '),
    tags: paper.tag_ids.map(id => tags.get(id)).join(' '),
    categories: paper.category_ids.map(id => cats.get(id)).join(' '),
  }));
  const fuse = new Fuse(entries, {
    keys: [{ name: 'title', weight: 5 }, { name: 'short', weight: 4 }, 'authors', 'tags', 'categories'],
    threshold: .32, ignoreLocation: true, includeScore: true,
  });
  return (query: string) => {
    const value = query.trim().toLowerCase();
    if (!value) return library.papers;
    const exact = identifier(value);
    if (exact) {
      return library.papers.filter(paper => exact.key === 'doi'
        ? Boolean(paper.doi && identifier(paper.doi)?.value === exact.value)
        : paper.arxiv_id?.toLowerCase() === exact.value && (!exact.version || paper.arxiv_version === exact.version));
    }
    const matches = value.split(/\s+/).map(term => new Map(fuse.search(term).map(hit => [hit.item.paper.id, hit])));
    return [...matches[0].values()].filter(hit => matches.every(set => set.has(hit.item.paper.id)))
      .map(hit => ({ paper: hit.item.paper, score: matches.reduce((sum, set) => sum + (set.get(hit.item.paper.id)?.score ?? 1), 0) }))
      .sort((a, b) => a.score - b.score)
      .map(hit => hit.paper);
  };
}
