import type { SavedView } from './pdfViewerConfig';
import { isRestorableView } from './pdfWorkspacePolicy';

const VIEW_STORAGE_KEY = 'rp:pdf-view-states';
const RESET_STORAGE_KEY = 'rp:pdf-view-resets';
const VIEW_STORAGE_VERSION = 1;
const MAX_SAVED_VIEWS = 64;
const MAX_RESET_VIEWS = 64;

const savedViews = loadSavedViews();
const resetViews = loadResetViews();
const forgotten = new Set<string>();
let persistTimer: ReturnType<typeof setTimeout> | undefined;

function loadSavedViews(): Map<string, SavedView> {
  if (typeof window === 'undefined') return new Map();
  try {
    const raw = sessionStorage.getItem(VIEW_STORAGE_KEY);
    if (!raw) return new Map();
    const parsed = JSON.parse(raw) as { version?: number; views?: Record<string, SavedView> };
    if (parsed.version !== VIEW_STORAGE_VERSION || !parsed.views || typeof parsed.views !== 'object') return new Map();
    return new Map(Object.entries(parsed.views).filter(([, view]) => isRestorableView(view)));
  } catch { return new Map(); }
}
function loadResetViews(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const parsed = JSON.parse(sessionStorage.getItem(RESET_STORAGE_KEY) ?? '[]') as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === 'string') : []);
  } catch { return new Set(); }
}
function persistResets() {
  if (typeof window === 'undefined') return;
  try { sessionStorage.setItem(RESET_STORAGE_KEY, JSON.stringify([...resetViews])); } catch { /* disposable */ }
}
export function flushSavedViews() {
  clearTimeout(persistTimer);
  persistTimer = undefined;
  if (typeof window === 'undefined') return;
  try {
    if (savedViews.size > MAX_SAVED_VIEWS) {
      for (const key of [...savedViews.keys()].slice(0, savedViews.size - MAX_SAVED_VIEWS)) savedViews.delete(key);
    }
    sessionStorage.setItem(VIEW_STORAGE_KEY, JSON.stringify({ version: VIEW_STORAGE_VERSION, views: Object.fromEntries(savedViews) }));
  } catch { /* View state is disposable; a full storage must not break reading. */ }
}
export function savedViewFor(key: string) {
  return savedViews.get(key);
}
export function rememberView(key: string, view: SavedView) {
  // A closing document can still emit a camera event after the user explicitly
  // closed its tab. Do not resurrect the state we just discarded.
  if (forgotten.has(key)) return;
  if (sameView(savedViews.get(key), view)) return;
  savedViews.set(key, view);
  clearTimeout(persistTimer);
  persistTimer = setTimeout(flushSavedViews, 180);
}
export function resumeView(key: string) {
  forgotten.delete(key);
}
/**
 * Explicit tab close: discard the remembered stage view and mark the next open
 * to start from a clean first page/default zoom. LRU eviction and leaving the
 * Reader deliberately do not call this, so those paths still restore exactly.
 */
export function forgetView(key: string) {
  forgotten.add(key);
  savedViews.delete(key);
  resetViews.add(key);
  if (resetViews.size > MAX_RESET_VIEWS) {
    for (const old of [...resetViews].slice(0, resetViews.size - MAX_RESET_VIEWS)) resetViews.delete(old);
  }
  persistResets();
  flushSavedViews();
}
export function consumeViewReset(key: string) {
  if (!resetViews.delete(key)) return false;
  persistResets();
  return true;
}
function sameView(a: SavedView | undefined, b: SavedView) {
  return Boolean(a)
    && a!.pageIndex === b.pageIndex
    && a!.anchor.pageIndex === b.anchor.pageIndex
    && Math.abs(a!.anchor.fractionX - b.anchor.fractionX) < 0.002
    && Math.abs(a!.anchor.fractionY - b.anchor.fractionY) < 0.002
    && JSON.stringify(a!.zoom) === JSON.stringify(b.zoom)
    && a!.viewRotation === b.viewRotation;
}
