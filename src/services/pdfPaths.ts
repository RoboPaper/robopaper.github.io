import type { Category, Editable } from './model';

/**
 * PDFs live below one repository root. Collection IDs define the hierarchy;
 * names are only used to produce readable folder segments.
 */
export const PDF_ROOT = 'pdfs';
export const UNASSIGNED_FOLDER = 'Uncategorized';
export const MAX_PDF_PATH = 500;

/** A readable, cross-platform filename segment while keeping Unicode titles. */
export function pdfSlug(value: string, limit = 120) {
  const cleaned = value.normalize('NFKC').trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.\-_\s]+|[.\-_\s]+$/g, '');
  return (Array.from(cleaned || 'paper').slice(0, limit).join('').replace(/[.\-_\s]+$/g, '')) || 'paper';
}

/** The paper's first collection is the primary (storage) collection. */
export function primaryCategoryId(paper: Pick<Editable, 'category_ids'>) {
  return paper.category_ids[0];
}

function categoryMap(categories: Category[]) {
  return new Map(categories.map(category => [category.id, category]));
}

/** Resolve a stable collection ID to its root-to-leaf ancestor chain. */
export function collectionChain(categoryId: string, categories: Category[]) {
  const byId = categoryMap(categories);
  const chain: Category[] = [];
  const seen = new Set<string>();
  let current: Category | undefined = byId.get(categoryId);
  if (!current) throw new Error(`The collection ${categoryId} no longer exists.`);
  while (current) {
    if (seen.has(current.id)) throw new Error('The collection hierarchy contains a cycle.');
    seen.add(current.id);
    chain.unshift(current);
    if (current.parent_id === null) break;
    const parent = byId.get(current.parent_id);
    if (!parent) throw new Error(`The collection ${current.id} has a missing parent.`);
    current = parent;
  }
  return chain;
}

/**
 * A collection folder is derived from its name. Sibling names are required to
 * be unique, but sanitizing can still make two names equal ("A B" and "A-B").
 * Colliding folders (and a root folder that would shadow the unassigned
 * folder) receive a stable suffix from their collection ID. The collision
 * resolution is iterative so a user-created name cannot imitate a generated
 * suffix and collide with it.
 */
function folderBase(category: Category) {
  return pdfSlug(category.name, 80);
}

function folderSuffix(category: Category) {
  return `--${category.id.replace(/[^A-Za-z0-9_-]/g, '') || pdfSlug(category.id, 24)}`;
}

function suffixedFolder(category: Category) {
  const suffix = folderSuffix(category);
  const stem = Array.from(folderBase(category)).slice(0, Math.max(1, 80 - suffix.length)).join('')
    .replace(/[.\-_\s]+$/g, '') || 'collection';
  return stem + suffix;
}

function siblingFolders(categories: Category[]) {
  const need = new Set<string>();
  for (let pass = 0; pass <= categories.length + 1; pass++) {
    const values = new Map(categories.map(category => [
      category.id,
      need.has(category.id) ? suffixedFolder(category) : folderBase(category),
    ]));
    const buckets = new Map<string, string[]>();
    for (const category of categories) {
      const key = values.get(category.id)!.toLowerCase();
      buckets.set(key, [...(buckets.get(key) ?? []), category.id]);
    }
    const next = new Set(need);
    for (const ids of buckets.values()) if (ids.length > 1) ids.forEach(id => next.add(id));
    for (const category of categories) {
      if (category.parent_id === null && values.get(category.id)!.toLowerCase() === UNASSIGNED_FOLDER.toLowerCase()) {
        next.add(category.id);
      }
    }
    if (next.size === need.size) return values;
    need.clear();
    next.forEach(id => need.add(id));
  }
  throw new Error('The collection folder names cannot be made unique.');
}

export function collectionFolder(category: Category, categories: Category[]) {
  const siblings = categories.filter(candidate => candidate.parent_id === category.parent_id);
  const values = siblingFolders(siblings);
  return values.get(category.id) ?? folderBase(category);
}

/** Convert a collection ID to the complete folder chain below pdfs/. */
export function collectionFolders(categoryId: string | undefined, categories: Category[]) {
  if (!categoryId) return [UNASSIGNED_FOLDER];
  return collectionChain(categoryId, categories).map(category => collectionFolder(category, categories));
}

function assertPdfPath(path: string) {
  const parts = path.split('/');
  if (!path.startsWith(`${PDF_ROOT}/`) || !path.endsWith('.pdf') || path.length > MAX_PDF_PATH ||
      parts.length < 2 || parts.some(part => !part || part === '.' || part === '..' || part.includes('\\') || /[\u0000-\u001f]/.test(part))) {
    throw new Error('The generated PDF path is invalid.');
  }
  return path;
}

/**
 * Resolve the only physical storage path for a paper:
 * pdfs/<root collection>/<child collection>/…/<paper title>.pdf
 */
export function resolvePdfStoragePath(paper: Pick<Editable, 'title' | 'category_ids'>, categories: Category[]) {
  const folders = collectionFolders(primaryCategoryId(paper), categories);
  const stem = pdfSlug(paper.title.replace(/\.pdf$/i, ''), 120);
  return assertPdfPath([PDF_ROOT, ...folders, `${stem}.pdf`].join('/'));
}

/** @deprecated Use resolvePdfStoragePath; retained as the public path API name. */
export function pdfPathFor(paper: Pick<Editable, 'title' | 'category_ids'>, categories: Category[]) {
  return resolvePdfStoragePath(paper, categories);
}

/** Add a deterministic numeric suffix when two papers resolve to one path. */
export function uniquePdfPath(desired: string, used: Set<string>) {
  const path = assertPdfPath(desired);
  if (!used.has(path.toLowerCase())) return path;
  const stem = path.slice(0, -4);
  for (let index = 2; ; index++) {
    const suffix = `-${index}`;
    const candidate = `${Array.from(stem).slice(0, MAX_PDF_PATH - 4 - suffix.length).join('')}${suffix}.pdf`;
    if (!used.has(candidate.toLowerCase())) return assertPdfPath(candidate);
  }
}
