import type { Paper } from './model';

/**
 * Stable attachment identity used by reader caches and reading preferences.
 * `revision` is an opaque value written when a backend can persist it. Legacy
 * records fall back to their SHA-256 value, and records with neither field get
 * a deterministic path/size identity so they remain readable. Without a
 * revision or legacy checksum, a same-path/same-size replacement cannot be
 * distinguished from the original attachment.
 */
export function pdfIdentity(pdf: Paper['pdf']): string {
  if (pdf.revision) return `revision:${pdf.revision}`;
  if (pdf.sha256) return pdf.sha256;
  return `file:${pdf.repository.toLowerCase()}/${pdf.path}/${pdf.size_bytes}`;
}

/** Keys that may contain state written before a revision was introduced. */
export function pdfStorageIds(pdf: Paper['pdf']): string[] {
  return [...new Set([
    pdfIdentity(pdf),
    ...(pdf.sha256 ? [pdf.sha256] : []),
    `file:${pdf.repository.toLowerCase()}/${pdf.path}/${pdf.size_bytes}`,
  ])];
}

export function pdfReaderKey(scope: string, id: string, pdf: Paper['pdf']): string {
  return `${scope}/${id}/${pdfIdentity(pdf)}`;
}

export function pdfProgressKey(scope: string, id: string, pdf: Paper['pdf']): string {
  return `${scope}/${pdfIdentity(pdf)}/${id}`;
}
