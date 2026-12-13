import { PDFViewer } from '@embedpdf/viewer-react';
import type { EmbedPdfViewerElement, Viewer } from '@embedpdf/viewer-react';
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Download, Loader2, Maximize, Minus, MoveHorizontal, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { usePref } from '../app/preferences';
import { useTheme } from '../context/theme-provider';
import { download } from '../services/model';
import type { Paper } from '../services/model';
import { ErrorText } from './Controls';
import { baseProgress, engine, pageRasters, sameView, pdfFeatures, readerLayout, readerPlugins, pdfTokens, validRotation, viewerStyle } from './pdfViewerConfig';
import type { Progress, Stage } from './pdfViewerConfig';
import { Button } from './ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from './ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { documentIdFor, evictionVictim, MAX_OPEN_DOCUMENTS } from './pdfWorkspacePolicy';
import { pdfIdentity, pdfStorageIds } from '../services/pdfIdentity';
import { consumeViewReset, flushSavedViews, rememberView, resumeView, savedViewFor } from './pdfViewState';
const BOOKMARK_KEY = 'rp:pdf-bookmark:';
function readBookmark(paper: Paper): number | null {
  for (const id of pdfStorageIds(paper.pdf)) {
    try {
      const value = JSON.parse(localStorage.getItem(BOOKMARK_KEY + id) ?? 'null');
      if (Number.isInteger(value) && value > 0) return value;
    } catch { /* Try the next compatible key. */ }
  }
  return null;
}
function storeBookmark(paper: Paper, page: number | null) {
  try {
    const ids = pdfStorageIds(paper.pdf);
    if (page) localStorage.setItem(BOOKMARK_KEY + pdfIdentity(paper.pdf), JSON.stringify(page));
    for (const id of ids) {
      if (page && id === pdfIdentity(paper.pdf)) continue;
      localStorage.removeItem(BOOKMARK_KEY + id);
    }
  } catch { /* Optional preference. */ }
}
function zoomStateOf(stage: Stage) {
  const mode = stage.getZoomMode();
  return mode === 'fit-width' ? 'page-width' : mode === 'fit-page' ? 'page-fit' : mode;
}
function progressOf(stage: Stage): Progress {
  const mode = stage.getZoomMode();
  return {
    page: stage.getCurrentPageIndex() + 1,
    zoom: mode === 'fit-width' ? 'page-width' : mode === 'fit-page' ? 'page-fit' : stage.getZoomLevel(),
    rotation: stage.getViewRotation(),
  };
}
function nextFrame() {
  return new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
}

type OpenDoc = {
  key: string;
  id: string;
  paper: Paper;
  bytes: Uint8Array;
  stage?: Stage;
  detach?: () => void;
  needsRestore: boolean;
  resetView: boolean;
  closed: boolean;
};
export type OutlineEntry = { key: number; title: string; depth: number; page?: number; activate: () => void };

function PdfToolButton({ label, active, className, children, ...props }: ComponentProps<'button'> & { label: string; active?: boolean }) {
  return <Tooltip>
    <TooltipTrigger asChild>
      <button type="button" className={className ?? 'app-tool-button'} aria-label={label} data-active={active ? 'true' : undefined} {...props}>{children}</button>
    </TooltipTrigger>
    <TooltipContent>{label}</TooltipContent>
  </Tooltip>;
}

type Props = {
  papers: Paper[];
  active: Paper;
  toolbar?: ReactNode;
  toolbarLabel?: string;
  onFullscreen: () => void;
  onView?: (paper: Paper, page: number, pages: number) => void;
  onOutline?: (paperId: string, entries: OutlineEntry[]) => void;
  keyFor: (paper: Paper) => string;
  initialFor: (paper: Paper) => Progress;
  load: (paper: Paper, signal: AbortSignal, progress: (bytes: number) => void) => Promise<Uint8Array>;
  onProgress: (paper: Paper, value: Progress) => void;
};

export default function PdfWorkspace({ papers, active, toolbar, toolbarLabel = 'PDF controls', onFullscreen, onView, onOutline, keyFor, initialFor, load, onProgress }: Props) {
  const session = useRef(`viewer-${Math.random().toString(36).slice(2)}`);
  const element = useRef<EmbedPdfViewerElement>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const docs = useRef(new Map<string, OpenDoc>());
  const openInstance = useRef(0);
  const pending = useRef(new Map<string, AbortController>());
  const activeKey = keyFor(active);
  const previousActiveKey = useRef(activeKey);
  const activeKeyRef = useRef(activeKey);
  const mounted = useRef(true);
  const callbacks = useRef({ keyFor, initialFor, load, onProgress });
  callbacks.current = { keyFor, initialFor, load, onProgress };
  const viewCallback = useRef(onView); viewCallback.current = onView;
  const outlineCallback = useRef(onOutline); outlineCallback.current = onOutline;
  activeKeyRef.current = activeKey;

  const { resolvedTheme } = useTheme();
  const [bodyTheme, setBodyTheme] = usePref<'original' | 'night' | 'sepia' | 'auto'>('pdf-theme', 'original');
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [loading, setLoading] = useState('Loading PDF…');
  const [error, setError] = useState('');
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [pageField, setPageField] = useState('1');
  const pageInput = useRef<HTMLInputElement>(null);
  const [zoom, setZoom] = useState(1);
  const [zoomMode, setZoomMode] = useState('page-width');
  const [bookmark, setBookmark] = useState<number | null>(null);
  const [retry, setRetry] = useState(0);
  const [openCount, setOpenCount] = useState(0);
  const [documentOpens, setDocumentOpens] = useState(0);
  const paperKeys = papers.map(paper => keyFor(paper)).join('|');
  const activeDoc = docs.current.get(activeKey);
  const activeBytes = activeDoc?.bytes;

  function refreshCount() {
    if (mounted.current) setOpenCount(docs.current.size);
  }
  function touch(doc: OpenDoc) {
    docs.current.delete(doc.key);
    docs.current.set(doc.key, doc);
  }
  function remember(doc: OpenDoc, force = false) {
    if (!doc.stage) return;
    // A deactivated stage can report its initial camera. Only trust an active
    // document (or the explicit hand-off from the previously active document).
    if (!force && activeKeyRef.current !== doc.key) return;
    try { rememberView(doc.key, doc.stage.getViewState()); } catch { /* closing document */ }
  }
  function closeDoc(doc: OpenDoc) {
    if (doc.closed) return;
    doc.closed = true;
    remember(doc);
    flushSavedViews();
    doc.detach?.();
    docs.current.delete(doc.key);
    refreshCount();
    const viewer = viewerRef.current;
    if (viewer) void viewer.documents.close(doc.id).catch(() => {});
  }
  function trim() {
    while (docs.current.size > MAX_OPEN_DOCUMENTS) {
      const victimKey = evictionVictim([...docs.current.values()].filter(doc => !doc.closed).map(doc => doc.key), activeKeyRef.current);
      if (!victimKey) break;
      const victim = docs.current.get(victimKey);
      if (!victim) break;
      closeDoc(victim);
    }
  }
  function attach(doc: OpenDoc) {
    if (!doc.stage || doc.detach) return;
    const stage = doc.stage;
    const report = () => {
      const value = progressOf(stage);
      if (activeKeyRef.current === doc.key) callbacks.current.onProgress(doc.paper, value);
      remember(doc);
    };
    const listeners = [stage.onPageChanged(report), stage.onZoomChanged(report), stage.onSettingsChanged(report), stage.onCameraChanged(() => remember(doc))];
    doc.detach = () => listeners.forEach(unsubscribe => unsubscribe());
    report();
  }
  async function waitForStage(doc: OpenDoc): Promise<Stage | null> {
    const deadline = performance.now() + 5000;
    while (mounted.current && !doc.closed) {
      const stage = viewerRef.current?.forDocument(doc.id).tryGet('stage');
      const size = stage?.getViewportSize();
      if (stage && size && size.width > 0 && size.height > 0 && stage.getPageBox(0)) return stage;
      if (performance.now() > deadline) return null;
      await nextFrame();
    }
    return null;
  }
  async function restore(doc: OpenDoc) {
    const stage = doc.stage ?? await waitForStage(doc);
    if (!stage || doc.closed) return;
    doc.stage = stage;
    const saved = doc.resetView ? undefined : savedViewFor(doc.key);
    if (saved) {
      stage.applyViewState(saved);
      const started = performance.now();
      // The stage performs its initial placement just after activation. Keep
      // reasserting the persisted view until that placement has settled.
      await new Promise<void>(resolve => {
        const stabilize = () => {
          if (!mounted.current || doc.closed) return resolve();
          if (!sameView(stage.getViewState(), saved)) stage.applyViewState(saved);
          if (performance.now() - started < 1200) requestAnimationFrame(stabilize);
          else { stage.applyViewState(saved); resolve(); }
        };
        requestAnimationFrame(stabilize);
      });
    } else {
      const initial = doc.resetView ? baseProgress : callbacks.current.initialFor(doc.paper);
      // Wide reading columns open at Fit page so the whole paper is visible;
      // Split panes and laptop widths keep the existing Fit width default.
      const fitPageOnWide = initial.zoom === 'page-width' && window.innerWidth >= 2200 && (element.current?.clientWidth ?? 0) >= 1150;
      const applyInitial = () => {
        stage.setViewRotation(validRotation(initial.rotation));
        if (fitPageOnWide || initial.zoom === 'page-fit') {
          stage.fitPage();
          if (fitPageOnWide) setZoomMode('page-fit');
        } else if (initial.zoom === 'page-width') stage.fitWidth();
        else stage.zoomTo(initial.zoom);
        stage.goToPage(initial.page - 1, { behavior: 'instant' });
      };
      applyInitial();
      // The default initial placement can land after the first frame. Reapply
      // a non-default progress record for a short settling window.
      if (initial.page > 1 || initial.rotation || (initial.zoom !== 'page-width' && initial.zoom !== 'page-fit')) {
        const started = performance.now();
        await new Promise<void>(resolve => {
          const stabilize = () => {
            if (!mounted.current || doc.closed) return resolve();
            applyInitial();
            if (performance.now() - started < 300) requestAnimationFrame(stabilize);
            else resolve();
          };
          requestAnimationFrame(stabilize);
        });
      } else await nextFrame();
    }
    if (doc.closed) return;
    setZoom(stage.getZoomLevel());
    setZoomMode(zoomStateOf(stage));
    remember(doc);
    attach(doc);
    doc.needsRestore = false;
    doc.resetView = false;
    if (activeKeyRef.current === doc.key) {
      setPages(stage.getPageCount());
      setLoading('');
      setError('');
    }
  }
  async function openPaper(paper: Paper, key: string) {
    const viewer = viewerRef.current;
    if (!viewer || docs.current.has(key) || pending.current.has(key)) return;
    const controller = new AbortController();
    pending.current.set(key, controller);
    if (activeKeyRef.current === key) {
      setError('');
      setPages(0);
      setLoading('Loading PDF…');
    }
    try {
      const bytes = await callbacks.current.load(paper, controller.signal, received => {
        if (activeKeyRef.current === key) setLoading(paper.pdf.size_bytes ? `Downloading PDF · ${Math.min(100, Math.round(received / paper.pdf.size_bytes * 100))}%` : 'Downloading PDF…');
      });
      if (!mounted.current || controller.signal.aborted) return;
      const name = (paper.short_title || paper.title) + '.pdf';
      if (activeKeyRef.current === key) setLoading('Opening PDF…');
      // A previous instance with the same stable key may still be closing.
      // Give every engine instance a unique id so reopen can never race close.
      const result = await viewer.documents.open({ kind: 'bytes', id: documentIdFor(`${key}#${++openInstance.current}`), bytes }, { name, activate: false, signal: controller.signal });
      if (!mounted.current || controller.signal.aborted) return;
      resumeView(key);
      const doc: OpenDoc = { key, id: result.document.id, paper, bytes, needsRestore: true, resetView: consumeViewReset(key), closed: false };
      docs.current.set(key, doc);
      setDocumentOpens(value => value + 1);
      refreshCount();
      if (activeKeyRef.current === key) {
        viewer.documents.setActive(doc.id);
        trim();
        await restore(doc);
      } else trim();
    } catch (failure) {
      if (!controller.signal.aborted && mounted.current && activeKeyRef.current === key) {
        setLoading('');
        setError(failure instanceof Error ? failure.message : 'Unable to open this PDF.');
      }
    } finally {
      pending.current.delete(key);
    }
  }

  useEffect(() => {
    mounted.current = true;
    const onPageHide = () => flushSavedViews();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      mounted.current = false;
      window.removeEventListener('pagehide', onPageHide);
      for (const controller of pending.current.values()) controller.abort();
      pending.current.clear();
      for (const doc of docs.current.values()) { remember(doc); doc.detach?.(); doc.closed = true; }
      docs.current.clear();
      const viewer = viewerRef.current;
      if (viewer) void viewer.documents.closeAll().catch(() => {});
      flushSavedViews();
    };
  }, []);

  useEffect(() => {
    if (!viewer) return;
    const previous = docs.current.get(previousActiveKey.current);
    if (previous) remember(previous, true);
    previousActiveKey.current = activeKeyRef.current;
    flushSavedViews();
    const key = activeKeyRef.current;
    const existing = docs.current.get(key);
    if (existing) {
      viewer.documents.setActive(existing.id);
      touch(existing);
      setPages(existing.stage?.getPageCount() ?? 0);
      setError('');
      if (existing.needsRestore) {
        setLoading('Restoring view…');
        void restore(existing);
      } else setLoading('');
      return;
    }
    if (!pending.current.has(key)) void openPaper(active, key);
  }, [viewer, activeKey, retry]);

  useEffect(() => {
    if (!viewer) return;
    const allowed = new Set(papers.map(paper => callbacks.current.keyFor(paper)));
    for (const [key, controller] of pending.current) {
      if (!allowed.has(key)) { controller.abort(); pending.current.delete(key); }
    }
    for (const doc of [...docs.current.values()]) if (!allowed.has(doc.key)) closeDoc(doc);
  }, [viewer, paperKeys]);

  useEffect(() => {
    const stage = docs.current.get(activeKey)?.stage;
    if (!stage) return;
    const sync = () => {
      const current = stage.getCurrentPageIndex() + 1;
      setPage(current);
      setPageField(String(current));
      setZoom(stage.getZoomLevel());
      setZoomMode(zoomStateOf(stage));
      viewCallback.current?.(active, current, stage.getPageCount());
    };
    const offs = [stage.onPageChanged(sync), stage.onZoomChanged(sync)];
    sync();
    return () => offs.forEach(off => off());
  }, [viewer, activeKey, pages, active]);

  useEffect(() => {
    setBookmark(readBookmark(active));
  }, [activeKey, active]);

  useEffect(() => {
    const doc = docs.current.get(activeKey);
    if (!viewer || !doc) { outlineCallback.current?.(active.id, []); return; }
    const outline = viewer.forDocument(doc.id).tryGet('outline');
    if (!outline) { outlineCallback.current?.(active.id, []); return; }
    let alive = true;
    const build = () => {
      if (!alive) return;
      const items = outline.list();
      const byRef = new Map(items.map(item => [item.ref.objectNumber, item]));
      const stage = doc.stage;
      const entries: OutlineEntry[] = items.map(item => {
        let depth = 0;
        let parent = item.parent;
        while (parent) { depth += 1; parent = byRef.get(parent.objectNumber)?.parent ?? null; }
        return {
          key: item.ref.objectNumber,
          title: item.title || 'Untitled section',
          depth,
          activate: () => {
            const activation = outline.activate(item.ref);
            if (activation.status === 'destination' && stage) stage.goToPage(activation.destination.page);
          },
        };
      });
      outlineCallback.current?.(active.id, entries);
    };
    const off = outline.onChanged(() => build());
    void outline.ensureLoaded().then(build).catch(() => { if (alive) outlineCallback.current?.(active.id, []); });
    return () => { alive = false; off(); };
  }, [viewer, activeKey, pages, active]);

  function ready(next: Viewer) {
    const shadow = element.current?.shadowRoot;
    if (shadow && !shadow.querySelector('[data-robopaper-reading-colors]')) {
      const style = document.createElement('style');
      style.setAttribute('data-robopaper-reading-colors', '');
      style.textContent = `${pageRasters} { filter: var(--rp-page-filter, none); }\n/* RoboPaper owns the tab strip; hide EmbedPDF's document tabs so they do not steal height. */\ndiv.bg-surface-alt:has(> div > [role="tab"][part^="tab"]) { display: none !important; }`;
      shadow.append(style);
    }
    viewerRef.current = next;
    setViewer(next);
  }

  const activeName = (active.short_title || active.title) + '.pdf';
  const stage = activeDoc?.stage;
  function goToPage(value: number) {
    const next = Math.max(1, Math.min(pages || 1, Number.isFinite(value) ? Math.round(value) : 1));
    stage?.goToPage(next - 1);
    setPage(next);
    setPageField(String(next));
  }
  function toggleBookmark() {
    if (bookmark === page) { setBookmark(null); storeBookmark(active, null); }
    else { setBookmark(page); storeBookmark(active, page); }
  }
  return <section className={`pdf-shell pdf-${bodyTheme}`} aria-label="PDF reader" data-open-documents={openCount} data-document-opens={documentOpens} data-viewer-session={session.current}>
    <div className="app-pdf-toolbar" role="toolbar" aria-label={toolbarLabel}>
      <div className="app-pdf-tabs">{toolbar}</div>
      <div className="app-pdf-tools">
        <PdfToolButton label="Previous page" disabled={page <= 1} onClick={() => goToPage(page - 1)}><ChevronLeft /></PdfToolButton>
        <label className="app-page-field" title="Current page">
          <span className="sr-only">Page number</span>
          <input ref={pageInput} aria-label="Page number" inputMode="numeric" value={pageField} onChange={event => setPageField(event.target.value.replace(/[^0-9]/g, ''))}
            onBlur={() => goToPage(Number(pageField))} onKeyDown={event => {
              if (event.nativeEvent.isComposing || event.keyCode === 229) return;
              if (event.key === 'Enter') { event.preventDefault(); goToPage(Number(pageField)); }
            }} />
          <span>/ {pages || '—'}</span>
          <button type="button" className="app-page-jump" aria-label={`${page} / ${pages || '—'}`} title="Edit page number" onClick={() => { pageInput.current?.focus(); pageInput.current?.select(); }}>{page} / {pages || '—'}</button>
        </label>
        <PdfToolButton label="Next page" disabled={!pages || page >= pages} onClick={() => goToPage(page + 1)}><ChevronRight /></PdfToolButton>
        <span className="app-tool-sep" aria-hidden="true" />
        <PdfToolButton label="Zoom out" onClick={() => stage?.zoomOut()}><Minus /></PdfToolButton>
        <span className="app-zoom-value" aria-label={`Zoom ${Math.round(zoom * 100)} percent`}>{Math.round(zoom * 100)}%</span>
        <PdfToolButton label="Zoom in" onClick={() => stage?.zoomIn()}><Plus /></PdfToolButton>
        <PdfToolButton label="Fit page" active={zoomMode === 'page-fit'} onClick={() => stage?.fitPage()}><Maximize /><span className="app-tool-label">Fit page</span></PdfToolButton>
        <PdfToolButton label="Fit width" active={zoomMode === 'page-width'} onClick={() => stage?.fitWidth()}><MoveHorizontal /><span className="app-tool-label">Fit width</span></PdfToolButton>
        <span className="app-tool-sep" aria-hidden="true" />
        <PdfToolButton label={bookmark === page ? 'Remove bookmark' : 'Bookmark page'} active={Boolean(bookmark)} onClick={toggleBookmark}>{bookmark === page ? <BookmarkCheck /> : <Bookmark />}</PdfToolButton>
        <PdfToolButton label="Download PDF (original)" disabled={!activeBytes} onClick={() => { if (activeBytes) download(new File([activeBytes.slice().buffer], activeName, { type: 'application/pdf' }), activeName); }}><Download /></PdfToolButton>
        <PdfToolButton label="Fullscreen" onClick={onFullscreen}><Maximize /></PdfToolButton>
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild><button type="button" className="app-tool-button" aria-label="PDF options"><span aria-hidden="true">⋯</span></button></DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>PDF options</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem disabled={!bookmark} onClick={() => bookmark && goToPage(bookmark)}>Go to bookmarked page {bookmark ? `(${bookmark})` : ''}</DropdownMenuItem>
            <DropdownMenuItem onClick={() => void viewer?.commands.execute('panel:search')}>Search in paper</DropdownMenuItem>
            <DropdownMenuItem onClick={() => void viewer?.commands.execute('panel:outline')}>Outline</DropdownMenuItem>
            <DropdownMenuItem onClick={() => void viewer?.commands.execute('panel:thumbnails')}>Thumbnails</DropdownMenuItem>
            <DropdownMenuItem onClick={() => void viewer?.commands.execute('page:rotate-clockwise')}>Rotate clockwise</DropdownMenuItem>
            <DropdownMenuItem onClick={() => void viewer?.commands.execute('page:rotate-counterclockwise')}>Rotate counterclockwise</DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>View controls</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem onClick={() => void viewer?.commands.execute('view:single-page')}>Single page</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void viewer?.commands.execute('view:two-pages')}>Two pages</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void viewer?.commands.execute('view:cover-page')}>Cover page</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void viewer?.commands.execute('view:scroll-vertical')}>Vertical scroll</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void viewer?.commands.execute('view:scroll-horizontal')}>Horizontal scroll</DropdownMenuItem>
                <DropdownMenuItem onClick={() => void viewer?.commands.execute('view:scroll-paged')}>Paged scroll</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setBodyTheme('original')}>Original page colors</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setBodyTheme('night')}>Night page colors</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setBodyTheme('sepia')}>Sepia page colors</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setBodyTheme('auto')}>Auto page colors</DropdownMenuItem>

          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
    <div className="embedpdf-stage">
      <PDFViewer elementRef={element} style={viewerStyle} onReady={ready}
        readOnly features={pdfFeatures} engine={engine} layout={readerLayout} plugins={readerPlugins} warnBeforeLeaving={false} locale="en"
        theme={{ preference: resolvedTheme, accent: resolvedTheme === 'dark' ? '#9fceb9' : '#245044', tokens: pdfTokens }} />
      {(loading || error) && <div className={`pdf-overlay ${error ? '' : 'pdf-loading'}`}>
        {error ? <><ErrorText error={error} /><Button variant="outline" onClick={() => setRetry(value => value + 1)}>Retry</Button></>
          : <><Loader2 className="animate-spin" size={24} /><span role="status">{loading}</span></>}
      </div>}
    </div>
    <div className="sr-only">{pages ? `${pages} pages` : 'PDF'}</div>
  </section>;
}
