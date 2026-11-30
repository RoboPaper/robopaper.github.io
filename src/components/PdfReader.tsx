import 'pdfjs-dist/web/pdf_viewer.css';
import { EventBus, PDFFindController, PDFLinkService, PDFViewer } from 'pdfjs-dist/legacy/web/pdf_viewer.mjs';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, Download, FileText, Grid2X2, ListTree, Loader2, Maximize, Minus, Plus, RotateCw, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { usePref } from '../app/preferences';
import { loadPDF } from '../services/pdfEngine';
import { download } from '../services/model';
import type { Paper } from '../services/model';
import { ErrorText } from './Controls';

type Progress = Paper['reading_progress'];
type Outline = NonNullable<Awaited<ReturnType<PDFDocumentProxy['getOutline']>>>;
type Loader = (signal: AbortSignal, progress: (bytes: number) => void) => Promise<Uint8Array>;
type Props = { load: Loader; name: string; size?: number; initial?: Progress; onProgress?: (value: Progress) => void; toolbar?: ReactNode };
const baseProgress: Progress = { page: 1, zoom: 'page-width', rotation: 0 };
const zoomStep = (current: number, factor: number) => String(Math.min(5, Math.max(.2, Math.round(current * factor * 100) / 100)));

function Thumbnail({ doc, page, rotation }: { doc: PDFDocumentProxy; page: number; rotation: number }) {
  const node = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!node.current) return;
    const canvas = node.current;
    let ended = false;
    let task: RenderTask | undefined;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      void doc.getPage(page).then(pdfPage => {
        if (ended) return;
        const angle = (rotation + pdfPage.rotate) % 360;
        const width = pdfPage.getViewport({scale: 1, rotation: angle}).width;
        const viewport = pdfPage.getViewport({ scale: 100 / width, rotation: angle });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        task = pdfPage.render({ canvas, viewport });
        return task.promise;
      }).catch(() => undefined);
    }, { rootMargin: '120px' });
    observer.observe(canvas);
    return () => { ended = true; observer.disconnect(); task?.cancel(); canvas.width = 0; canvas.height = 0; };
  }, [doc, page, rotation]);
  return <canvas width={100} height={133} ref={node} aria-hidden="true" />;
}

export default function PdfReader({ load, name, size, initial = baseProgress, onProgress, toolbar }: Props) {
  const outer = useRef<HTMLDivElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const api = useRef<PDFViewer | null>(null);
  const bus = useRef<EventBus | null>(null);
  const links = useRef<PDFLinkService | null>(null);
  const callbacks = useRef({ load, initial, onProgress });
  callbacks.current = { load, initial, onProgress };
  const bytes = useRef<Uint8Array | null>(null);
  const [bodyTheme, setBodyTheme] = usePref<'original' | 'night' | 'sepia' | 'auto'>('pdf-theme', 'auto');
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState('Loading PDF…');
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [outline, setOutline] = useState<Outline>([]);
  const [panel, setPanel] = useState<'thumbs' | 'outline' | null>(null);
  const [thumbSection, setThumbSection] = useState(0);
  const [page, setPage] = useState('1');
  const [current, setCurrent] = useState(1);
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [findOpen, setFindOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState('0 results');
  const [fullscreenError, setFullscreenError] = useState('');
  const findInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const node = container.current;
    const pdfNode = view.current;
    if (!node || !pdfNode) return;
    const abort = new AbortController();
    const events = new EventBus();
    const link = new PDFLinkService({ eventBus: events, externalLinkTarget: 2, externalLinkRel: 'noopener noreferrer nofollow' });
    const finder = new PDFFindController({ eventBus: events, linkService: link });
    const viewerOptions = { container: node, viewer: pdfNode, eventBus: events, linkService: link, findController: finder,
      imageResourcesPath: '/pdf/images/', annotationMode: 1, maxCanvasPixels: 16_777_216, enableAutoLinking: false, abortSignal: abort.signal };
    const viewer = new PDFViewer(viewerOptions);
    link.setViewer(viewer);
    api.current = viewer;
    links.current = link;
    bus.current = events;
    let task: ReturnType<typeof loadPDF> | null = null;
    let ready = false;
    const fitObserver = new ResizeObserver(() => {
      const zoom = viewer.currentScaleValue;
      if (ready && (zoom === 'page-width' || zoom === 'page-fit')) viewer.currentScaleValue = zoom;
    });
    fitObserver.observe(node);
    const setReadProgress = () => {
      if (!ready || abort.signal.aborted) return;
      const zoom = viewer.currentScaleValue;
      callbacks.current.onProgress?.({ page: viewer.currentPageNumber, zoom: zoom === 'page-fit' || zoom === 'page-width' ? zoom : viewer.currentScale, rotation: viewer.pagesRotation });
    };
    const onInit = () => {
      const p = callbacks.current.initial;
      viewer.pagesRotation = p.rotation ?? 0;
      viewer.currentScaleValue = String(p.zoom);
      viewer.currentPageNumber = Math.min(Math.max(p.page, 1), viewer.pagesCount);
      ready = true;
      setLoading('');
      setReadProgress();
    };
    events.on('pagesinit', onInit);
    events.on('pagechanging', ({ pageNumber }: { pageNumber: number }) => {
      setPage(String(pageNumber));
      setCurrent(pageNumber);
      setThumbSection(Math.floor((pageNumber - 1) / 50));
      setReadProgress();
    });
    events.on('scalechanging', ({ scale }: { scale: number }) => { setScale(scale); setReadProgress(); });
    events.on('rotationchanging', ({ pagesRotation }: { pagesRotation: number }) => { setRotation(pagesRotation); setReadProgress(); });
    function matched({ matchesCount }: { matchesCount: { current: number; total: number } }) {
      setMatches(matchesCount.total ? `${matchesCount.current} / ${matchesCount.total}` : '0 results');
    }
    events.on('updatefindmatchescount', matched);
    events.on('updatefindcontrolstate', matched);

    void (async () => {
      try {
        setError('');
        setDoc(null);
        setOutline([]);
        setLoading('Loading PDF…');
        const data = await callbacks.current.load(abort.signal, count => {
          if (!abort.signal.aborted) setLoading(size ? `Downloading PDF · ${Math.min(100, Math.round(count / size * 100))}%` : 'Downloading PDF…');
        });
        if (abort.signal.aborted) return;
        bytes.current = data;
        setLoading('Opening PDF…');
        task = loadPDF(data);
        task.onPassword = () => {
          if (!abort.signal.aborted) setError('This PDF is password protected.');
          void task?.destroy().catch(() => undefined);
        };
        const loaded = await task.promise;
        if (abort.signal.aborted) return;
        viewer.setDocument(loaded);
        link.setDocument(loaded);
        setDoc(loaded);
        void loaded.getOutline().then(items => { if (!abort.signal.aborted) setOutline(items ?? []); }).catch(() => undefined);
      } catch (e) {
        if (abort.signal.aborted) return;
        setLoading('');
        setError(previous => previous || (e instanceof Error ? e.message : 'Unable to open this PDF.'));
      }
    })();
    return () => {
      fitObserver.disconnect();
      abort.abort();
      if (ready && bytes.current) viewer.cleanup();
      viewer.setDocument(null);
      link.setDocument(null);
      void task?.destroy().catch(() => undefined);
      bytes.current = null;
      api.current = null;
      bus.current = null;
    };
  }, [retry, size]);

  function jump(event: FormEvent) {
    event.preventDefault();
    const target = Number(page);
    if (api.current && doc && Number.isInteger(target) && target > 0 && target <= doc.numPages) api.current.currentPageNumber = target;
    else setPage(String(current));
  }
  function doFind(value: string, repeat = false, previous = false) {
    setQuery(value);
    bus.current?.dispatch('find', {
      source: findInput.current, type: repeat ? 'again' : '', query: value,
      phraseSearch: true, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: previous,
    });
  }
  function renderOutline(items: Outline): ReactNode {
    return <ul>{items.map((item, index) => <li key={index}>
      {item.dest ? <button onClick={() => { if (item.dest) void links.current?.goToDestination(item.dest); }}>{item.title}</button> : <span>{item.title}</span>}
      {item.items.length > 0 && renderOutline(item.items)}
    </li>)}</ul>;
  }
  const controlsDisabled = !doc || Boolean(error);
  return <section className={`pdf-shell pdf-${bodyTheme}`} ref={outer} aria-label="PDF reader">
    <div className="pdf-toolbar">
      {toolbar}
      <button className={`icon-button ${panel === 'thumbs' ? 'on' : ''}`} aria-label="Thumbnails" title="Thumbnails" disabled={controlsDisabled} onClick={() => setPanel(panel === 'thumbs' ? null : 'thumbs')}><Grid2X2 size={16} /></button>
      <button className={`icon-button ${panel === 'outline' ? 'on' : ''}`} aria-label="Outline" title="Outline" disabled={controlsDisabled} onClick={() => setPanel(panel === 'outline' ? null : 'outline')}><ListTree size={16} /></button>
      <i className="toolbar-divider" />
      <button className="icon-button" aria-label="Previous PDF page" disabled={controlsDisabled || current === 1} onClick={() => api.current?.previousPage()}><ChevronLeft size={17} /></button>
      <form className="page-control" onSubmit={jump}><input aria-label="PDF page number" value={page} disabled={controlsDisabled} inputMode="numeric" onChange={event => setPage(event.target.value)} /><span>/ {doc?.numPages ?? '—'}</span></form>
      <button className="icon-button" aria-label="Next PDF page" disabled={controlsDisabled || current === doc?.numPages} onClick={() => api.current?.nextPage()}><ChevronRight size={17} /></button>
      <i className="toolbar-divider" />
      <button className="icon-button" aria-label="Zoom out" disabled={controlsDisabled} onClick={() => { if (api.current) api.current.currentScaleValue = zoomStep(scale, 1 / 1.15); }}><Minus size={16} /></button>
      <details className="dropdown zoom"><summary aria-label="Zoom options">{Math.round(scale * 100)}% <ChevronDown size={13} /></summary><div className="dropdown-panel">
        {[['page-width', 'Fit width'], ['page-fit', 'Fit page'], ['1', 'Actual size']].map(([value, label]) => <button disabled={controlsDisabled} key={value} onClick={e => {
          if (api.current) api.current.currentScaleValue = value;
          e.currentTarget.closest('details')?.removeAttribute('open');
        }}>{label}</button>)}</div></details>
      <button className="icon-button" aria-label="Zoom in" disabled={controlsDisabled} onClick={() => { if (api.current) api.current.currentScaleValue = zoomStep(scale, 1.15); }}><Plus size={16} /></button>
      <span className="toolbar-fill" />
      <button className="icon-button" aria-label="Search PDF" title="Search PDF" disabled={controlsDisabled} onClick={() => {
        setFindOpen(!findOpen);
        if (findOpen) doFind(''); else setTimeout(() => findInput.current?.focus(), 0);
      }}><Search size={17} /></button>
      <button className="icon-button" aria-label="Rotate PDF" title="Rotate clockwise" disabled={controlsDisabled} onClick={() => { if (api.current) api.current.pagesRotation = (rotation + 90) % 360; }}><RotateCw size={16} /></button>
      <select className="pdf-theme" aria-label="PDF page colors" value={bodyTheme} onChange={e => setBodyTheme(e.target.value as typeof bodyTheme)}>
        <option value="auto">Auto</option><option value="original">Original</option><option value="night">Night</option><option value="sepia">Sepia</option>
      </select>
      <button className="icon-button" aria-label="Download PDF" title="Download original" disabled={controlsDisabled} onClick={() => {
        if (bytes.current) download(new Blob([bytes.current.slice().buffer], { type: 'application/pdf' }), name);
      }}><Download size={17} /></button>
      <button className="icon-button" aria-label="Fullscreen" title="Fullscreen" onClick={() => {
        const node = outer.current;
        if (!node) return;
        const result = document.fullscreenElement ? document.exitFullscreen?.() : node.requestFullscreen?.();
        if (!result) setFullscreenError('Fullscreen is unavailable in this browser.');
        else void result.then(() => setFullscreenError('')).catch(() => setFullscreenError('Fullscreen is unavailable in this window.'));
      }}><Maximize size={16} /></button>
    </div>
    {findOpen && <form className="pdf-find" onSubmit={event => { event.preventDefault(); doFind(query, true); }}>
      <Search size={16} /><input ref={findInput} value={query} aria-label="Find in PDF" placeholder="Find in PDF…" onChange={event => doFind(event.target.value)} />
      <span aria-live="polite">{query && matches}</span><button className="icon-button" type="button" aria-label="Previous match" onClick={() => doFind(query, true, true)}><ChevronLeft size={16} /></button>
      <button className="icon-button" aria-label="Next match"><ChevronRight size={16} /></button><button type="button" className="icon-button" aria-label="Close PDF search" onClick={() => { doFind(''); setFindOpen(false); }}><X size={16} /></button>
    </form>}
    {fullscreenError && <ErrorText error={fullscreenError} />}
    <div className="pdf-stage">
      {panel && doc && <aside className="pdf-side" aria-label={panel === 'outline' ? 'PDF outline' : 'PDF thumbnails'}>
        {panel === 'outline' ? outline.length ? renderOutline(outline) : <p>No outline in this document.</p> : <>
          {doc.numPages > 50 && <select aria-label="Thumbnail page group" value={thumbSection} onChange={e => setThumbSection(Number(e.target.value))}>
            {Array.from({ length: Math.ceil(doc.numPages / 50) }, (_, i) => <option key={i} value={i}>{i * 50 + 1}–{Math.min((i + 1) * 50, doc.numPages)}</option>)}</select>}
          {Array.from({ length: Math.min(50, doc.numPages - thumbSection * 50) }, (_, i) => i + 1 + thumbSection * 50).map(n => <button key={n}
            className={current === n ? 'active-thumbnail' : ''} onClick={() => { if (api.current) api.current.currentPageNumber = n; }} title={`Page ${n}`} aria-label={`Open thumbnail page ${n}`}>
            <Thumbnail doc={doc} page={n} rotation={rotation} /><span>{n}</span></button>)}
        </>}
      </aside>}
      <div className="pdf-document-area">
        <div className="pdf-container" ref={container} tabIndex={0} aria-label="PDF document"><div className="pdfViewer" ref={view} /></div>
        {(loading || error) && <div className="pdf-overlay">{error ? <><FileText size={27} /><ErrorText error={error} /><button className="subtle" onClick={() => setRetry(n => n + 1)}>Retry</button></> : <><Loader2 className="spin" size={24} /><span role="status">{loading}</span></>}</div>}
      </div>
    </div>
    <div className="pdf-footer"><FileText size={13} /><span title={name}>{name}</span><ChevronsUpDown size={12} /><span>{doc ? `${doc.numPages} pages` : 'PDF'}</span></div>
  </section>;
}
