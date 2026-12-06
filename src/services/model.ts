import { z } from 'zod';

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const title = z.string().trim().min(1).max(1000);
const line = z.string().max(1000);
const iso = z.iso.datetime({ offset: true });
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const fullRepo = z.string().regex(/^[\w.-]+\/[\w.-]+$/);
const filePath = z.string().min(1).max(500).regex(/^pdfs\/(?:[^/\\]+\/)*[^/\\]+\.pdf$/)
  .refine(value => value.split('/').every(segment => segment && segment !== '.' && segment !== '..' && !/[\u0000-\u001f]/.test(segment)), 'Invalid PDF path');
const link = z.union([z.literal(''), z.url({ protocol: /^https?$/ })]);
export const arxivBase = '(?:\\d{4}\\.\\d{4,5}|[a-z][a-z0-9.-]*\\/\\d{7})';
export const MAX_PDF = 25 * 1024 * 1024;
export const statuses = ['unread', 'reading', 'completed'] as const;
export const linksSchema = z.object({ paper: link, arxiv: link, project: link, code: link, doi: link });
export const editableSchema = z.object({
  title, short_title: line, authors: z.array(z.string().max(300)).max(200),
  year: z.number().int().min(1000).max(9999).nullable(), venue: line,
  abstract: z.string().max(30000), arxiv_id: z.string().regex(new RegExp(`^${arxivBase}$`, 'i')).nullable(),
  arxiv_version: z.number().int().min(1).nullable(), doi: z.string().max(400).nullable(),
  category_ids: z.array(id), tag_ids: z.array(id), importance: z.number().int().min(0).max(5),
  status: z.enum(statuses), links: linksSchema,
});
export const paperSchema = editableSchema.extend({
  id, pdf: z.object({ repository: fullRepo, path: filePath, sha256: hash, size_bytes: z.number().int().min(1).max(100 * 1024 * 1024) }),
  reading_progress: z.object({ page: z.number().int().min(1), zoom: z.union([z.number().min(.1).max(10), z.enum(['page-width', 'page-fit'])]), rotation: z.number().int().multipleOf(90).min(0).max(270).optional() }),
  created_at: iso, updated_at: iso, last_read_at: iso.nullable(), notes: z.string().max(100000).optional(),
});
export const categorySchema = z.object({ id, name: z.string().trim().min(1).max(120), parent_id: id.nullable(), order: z.number().int().min(0) });
export const tagSchema = z.object({ id, name: z.string().trim().min(1).max(80), color: z.string().regex(/^#[0-9a-f]{6}$/i) });
export const indexes = {
  papers: z.object({ schema_version: z.literal(1), papers: z.array(paperSchema) }),
  categories: z.object({ schema_version: z.literal(1), categories: z.array(categorySchema) }),
  tags: z.object({ schema_version: z.literal(1), tags: z.array(tagSchema) }),
};
export type Paper = z.infer<typeof paperSchema>;
export type Editable = z.infer<typeof editableSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Tag = z.infer<typeof tagSchema>;
export type Status = Paper['status'];
export type Library = { papers: Paper[]; categories: Category[]; tags: Tag[] };
export const emptyLibrary: Library = { papers: [], categories: [], tags: [] };

/** A readable, cross-platform filename segment while keeping Unicode titles. */
export function pdfSlug(value: string, limit = 120) {
  const cleaned = value.normalize('NFKC').trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.\-_\s]+|[.\-_\s]+$/g, '');
  return (Array.from(cleaned || 'paper').slice(0, limit).join('').replace(/[.\-_\s]+$/g, '')) || 'paper';
}

/** Use the first category as the folder and the paper title as the filename. */
export function pdfPathFor(paper: Pick<Editable, 'title' | 'category_ids'>, categories: Category[]) {
  const category = categories.find(item => item.id === paper.category_ids[0]);
  const stem = paper.title.replace(/\.pdf$/i, '');
  return `pdfs/${pdfSlug(category?.name ?? 'Uncategorized', 80)}/${pdfSlug(stem, 120)}.pdf`;
}

export function uniquePdfPath(desired: string, used: Set<string>) {
  if (!used.has(desired.toLowerCase())) return desired;
  const stem = desired.slice(0, -4);
  for (let index = 2; ; index++) {
    const candidate = `${stem}-${index}.pdf`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

export function parseArxiv(value: string) {
  let raw = value.trim().replace(/^arxiv:\s*/i, '');
  if (/^(?:www\.|export\.)?arxiv\.org\//i.test(raw)) raw = 'https://' + raw;
  if (/^https?:/i.test(raw)) {
    const url = new URL(raw);
    if (!['arxiv.org', 'www.arxiv.org', 'export.arxiv.org'].includes(url.hostname) || !/^\/(abs|pdf)\//.test(url.pathname)) {
      throw new Error('Enter an arXiv abstract URL, PDF URL or identifier.');
    }
    raw = url.pathname.replace(/^\/(abs|pdf)\//, '');
  }
  const match = raw.replace(/\/+$/, '').replace(/\.pdf$/i, '').match(new RegExp(`^(${arxivBase})(?:v([1-9]\\d{0,5}))?$`, 'i'));
  if (!match) throw new Error('Enter a valid arXiv identifier.');
  return { id: match[1], version: match[2] ? Number(match[2]) : null };
}

export function validateLibrary(library: Library) {
  for (const key of ['papers', 'categories', 'tags'] as const) {
    indexes[key].parse({ schema_version: 1, [key]: library[key] });
    if (new Set(library[key].map(item => item.id)).size !== library[key].length) throw new Error(`Duplicate IDs in ${key}.`);
  }
  const cats = new Map(library.categories.map(item => [item.id, item]));
  const tags = new Set(library.tags.map(item => item.id));
  const unique = (values: (string | null)[]) => new Set(values.filter(Boolean)).size === values.filter(Boolean).length;
  if (!unique(library.tags.map(tag => tag.name.toLowerCase().trim()))) throw new Error('Tag names must be unique.');
  if (!unique(library.categories.map(cat => JSON.stringify([cat.parent_id, cat.name.toLowerCase().trim()])))) throw new Error('Sibling collection names must be unique.');
  for (const cat of library.categories) {
    const visited = new Set([cat.id]);
    let parent = cat.parent_id;
    while (parent) {
      if (visited.has(parent) || !cats.has(parent)) throw new Error('Invalid collection parent or circular collection hierarchy.');
      visited.add(parent);
      parent = cats.get(parent)!.parent_id;
    }
  }
  for (const p of library.papers) {
    if (p.category_ids.some(key => !cats.has(key)) || p.tag_ids.some(key => !tags.has(key)) ||
      !unique(p.category_ids) || !unique(p.tag_ids)) throw new Error(`Invalid collection or tag reference on “${p.title}”.`);
  }
  if (!unique(library.papers.map(p => p.arxiv_id?.toLowerCase() ?? null))) throw new Error('An arXiv record already exists.');
  if (!unique(library.papers.map(p => p.pdf.sha256))) throw new Error('This PDF already exists in the library.');
  if (!unique(library.papers.map(p => `${p.pdf.repository.toLowerCase()}/${p.pdf.path}`))) throw new Error('A PDF path is referenced more than once.');
  return library;
}

export const blankEditable: Editable = {
  title: '', short_title: '', authors: [], year: null, venue: '', abstract: '', arxiv_id: null, arxiv_version: null,
  doi: null, category_ids: [], tag_ids: [], importance: 0, status: 'unread',
  links: { paper: '', arxiv: '', project: '', code: '', doi: '' },
};
export const now = () => new Date().toISOString();
export function bibtex(p: Paper) {
  const escape = (s: string) => s.replace(/[\\{}%&#_$^~]/g, value => ({
    '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '^': '\\textasciicircum{}', '~': '\\textasciitilde{}',
  })[value] ?? `\\${value}`).replace(/\s+/g, ' ').trim();
  const fields = { title: p.title, author: p.authors.join(' and '), year: p.year?.toString(), journal: p.venue,
    doi: p.doi, eprint: p.arxiv_id, archivePrefix: p.arxiv_id ? 'arXiv' : '', url: p.links.paper || p.links.arxiv };
  return `@${p.venue ? 'article' : 'misc'}{rp_${p.id},\n${Object.entries(fields).filter(([,v])=>v).map(([k,v])=>`  ${k} = {${escape(v!)}}`).join(',\n')}\n}`;
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = Object.assign(document.createElement('a'), { href: url, download: name });
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
