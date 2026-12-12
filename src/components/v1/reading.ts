import type { Paper } from '@/services/model';

const PAGE_KEY = 'rp:pdf-pages:';

export function savedPageCount(paper: Paper | undefined): number {
  if (!paper) return 0;
  try {
    const value = JSON.parse(localStorage.getItem(PAGE_KEY + paper.pdf.sha256) ?? 'null');
    return Number.isInteger(value) && value > 0 ? value : 0;
  } catch { return 0; }
}

export function rememberPageCount(paper: Paper, pages: number) {
  if (!Number.isInteger(pages) || pages < 1) return;
  try { localStorage.setItem(PAGE_KEY + paper.pdf.sha256, JSON.stringify(pages)); } catch { /* Optional preference. */ }
}

export function readingProgress(page: number, pages: number) {
  if (!pages) return 0;
  return Math.max(0, Math.min(100, Math.round((page / pages) * 100)));
}
