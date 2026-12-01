/** The reader keeps at most four initialized PDFium documents. */
export const MAX_OPEN_DOCUMENTS = 4;

/** Stable, filesystem-safe EmbedPDF document id derived from the view key. */
export function documentIdFor(key: string) {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index++) hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
  return `rp-${(hash >>> 0).toString(36)}-${key.length}`;
}

/**
 * `keys` is least-recently-used first. Never evict the active document; if it
 * is the only document left, there is nothing safe to evict.
 */
export function evictionVictim(keys: readonly string[], activeKey: string) {
  return keys.find(key => key !== activeKey);
}

/** Minimum shape needed before handing a persisted view back to PDFium. */
export function isRestorableView(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const view = value as { pageIndex?: unknown; anchor?: { fractionX?: unknown; fractionY?: unknown }; zoom?: unknown };
  return Number.isInteger(view.pageIndex) && (view.pageIndex as number) >= 0
    && Boolean(view.anchor) && Number.isFinite(view.anchor!.fractionX) && Number.isFinite(view.anchor!.fractionY)
    && Boolean(view.zoom) && typeof view.zoom === 'object';
}
