import type { Paper } from '@/services/model';
import { pdfIdentity, pdfStorageIds } from '@/services/pdfIdentity';

const PAGE_KEY = 'rp:pdf-pages:';

export function savedPageCount(paper: Paper | undefined): number {
  if (!paper) return 0;
  for (const id of pdfStorageIds(paper.pdf)) {
    try {
      const value = JSON.parse(localStorage.getItem(PAGE_KEY + id) ?? 'null');
      if (Number.isInteger(value) && value > 0) return value;
    } catch { /* Try the next compatible key. */ }
  }
  return 0;
}

export function rememberPageCount(paper: Paper, pages: number) {
  if (!Number.isInteger(pages) || pages < 1) return;
  try { localStorage.setItem(PAGE_KEY + pdfIdentity(paper.pdf), JSON.stringify(pages)); } catch { /* Optional preference. */ }
}

export function readingProgress(page: number, pages: number) {
  if (!pages) return 0;
  return Math.max(0, Math.min(100, Math.round((page / pages) * 100)));
}
