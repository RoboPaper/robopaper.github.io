import { PDFViewer } from '@embedpdf/viewer-react';
import type { EmbedPdfViewerElement, Viewer } from '@embedpdf/viewer-react';
import { Download, FileText, Maximize } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { usePref } from '../app/preferences';
import { useTheme } from '../context/theme-provider';
import { download } from '../services/model';
import { Choice, ErrorText } from './Controls';
import { baseProgress, engine, pageRasters, pdfFeatures, readerLayout, pdfTokens, sameView, validRotation as rotation, viewerStyle } from './pdfViewerConfig';
import type { Progress, SavedView } from './pdfViewerConfig';
import { Button } from './ui/button';
import { Skeleton } from './ui/skeleton';

type Loader = (signal: AbortSignal, progress: (bytes: number) => void) => Promise<Uint8Array>;
type Props = { load: Loader; name: string; size?: number; initial?: Progress; viewKey?: string; onProgress?: (value: Progress) => void; toolbar?: ReactNode };
const savedViews = new Map<string, SavedView>();

export default function PdfReader({ load, name, size, initial = baseProgress, viewKey = name, onProgress, toolbar }: Props) {
  const outer = useRef<HTMLElement>(null);
  const element = useRef<EmbedPdfViewerElement>(null);
  const callbacks = useRef({ load, onProgress, initial, viewKey });
  callbacks.current = { load, onProgress, initial, viewKey };
  const { resolvedTheme } = useTheme();
  const [bodyTheme, setBodyTheme] = usePref<'original' | 'night' | 'sepia' | 'auto'>('pdf-theme', 'auto');
  const [file, setFile] = useState<File | null>(null);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState('Loading PDF…');
  const [error, setError] = useState('');
  const [pages, setPages] = useState(0);
  const [fullscreenError, setFullscreenError] = useState('');
  const [viewer, setViewer] = useState<Viewer | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setFile(null);
    setViewer(null);
    setPages(0);
    setLoading('Loading PDF…');
    void callbacks.current.load(controller.signal, bytes => {
      if (controller.signal.aborted) return;
      setLoading(size ? `Downloading PDF · ${Math.min(100, Math.round(bytes / size * 100))}%` : 'Downloading PDF…');
    }).then(bytes => {
      if (controller.signal.aborted) return;
      setLoading('Opening PDF…');
      setFile(new File([bytes.slice().buffer], name, { type: 'application/pdf' }));
    }).catch(failure => {
      if (!controller.signal.aborted) {
        setLoading('');
        setError(failure instanceof Error ? failure.message : 'Unable to open this PDF.');
      }
    });
    return () => controller.abort();
    // The caller keys this component by attachment identity. Metadata can change independently.
  }, [retry, size]);

  useEffect(() => {
    if (!viewer) return;
    let stopStage: (() => void) | undefined;
    let cancelled = false;
    let frame = 0;
    let restoring = false;
    function openDocument() {
      const stage = viewer?.tryGet('stage');
      if (!stage || !stage.getPageCount() || stopStage || restoring) return;
      const { initial: saved, viewKey: key } = callbacks.current;
      const savedView = savedViews.get(key);
      setPages(stage.getPageCount());
      const finish = () => {
        if (cancelled) return;
        restoring = false;
        const remember = () => savedViews.set(key, stage.getViewState());
        const report = () => {
          const mode: string = stage.getZoomMode();
          callbacks.current.onProgress?.({
            page: stage.getCurrentPageIndex() + 1,
            zoom: mode === 'fit-width' ? 'page-width'
              : mode === 'fit-page' ? 'page-fit' : stage.getZoomLevel(),
            rotation: stage.getViewRotation(),
          });
          remember();
        };
        const listeners = [stage.onPageChanged(report), stage.onZoomChanged(report), stage.onSettingsChanged(report), stage.onCameraChanged(remember)];
        stopStage = () => listeners.forEach(unsubscribe => unsubscribe());
        setLoading('');
        report();
      };
      if (savedView) {
        restoring = true;
        const started = performance.now();
        stage.applyViewState(savedView);
        // The stage completes its first placement just after the document opens.
        // Re-assert the saved view until that placement has settled; otherwise
        // the initial page/scroll wins and the reader lands on page one.
        const stabilize = () => {
          if (cancelled) return;
          if (!sameView(stage.getViewState(), savedView)) stage.applyViewState(savedView);
          if (performance.now() - started < 300) {
            frame = requestAnimationFrame(stabilize);
          } else {
            stage.applyViewState(savedView);
            finish();
          }
        };
        frame = requestAnimationFrame(stabilize);
      } else {
        stage.setViewRotation(rotation(saved.rotation));
        if (saved.zoom === 'page-width') stage.fitWidth();
        else if (saved.zoom === 'page-fit') stage.fitPage();
        else stage.zoomTo(saved.zoom);
        stage.goToPage(saved.page - 1, { behavior: 'instant' });
        finish();
      }
    }
    const opened = viewer.documents.onOpened(openDocument);
    const failed = viewer.documents.onOpenFailed(event => { setLoading(''); setError(event.error.message || 'Unable to open this PDF.'); });
    const locked = viewer.documents.onLocked(() => setLoading(''));
    openDocument();
    return () => { cancelled = true; cancelAnimationFrame(frame); stopStage?.(); opened(); failed(); locked(); };
  }, [viewer]);

  function ready(next: Viewer) {
    const shadow = element.current?.shadowRoot;
    if (shadow && !shadow.querySelector('[data-robopaper-reading-colors]')) {
      const style = document.createElement('style');
      style.setAttribute('data-robopaper-reading-colors', '');
      style.textContent = `${pageRasters} { filter: var(--rp-page-filter, none); }`;
      shadow.append(style);
    }
    setViewer(next);
  }

  return <section ref={outer} className={`pdf-shell pdf-${bodyTheme}`} aria-label="PDF reader">
    <div className="flex min-h-10 shrink-0 flex-wrap items-center gap-1 border-b bg-background px-2 py-1">
      {toolbar}
      <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate px-1 text-xs text-muted-foreground" title={name}>
        <FileText className="size-4 shrink-0" /><span className="truncate">{name}</span>
      </span>
      <Choice label="PDF page colors" className="h-8 w-auto px-2 text-xs" value={bodyTheme}
        options={[{value:'auto',label:'Auto'},{value:'original',label:'Original'},{value:'night',label:'Night'},{value:'sepia',label:'Sepia'}]}
        onChange={value => setBodyTheme(value as typeof bodyTheme)} />
      <Button variant="ghost" size="icon" className="size-8" aria-label="Download PDF (original)" title="Download PDF (original)" disabled={!file} onClick={() => { if (file) download(file, name); }}><Download /></Button>
      <Button variant="ghost" size="icon" className="size-8" aria-label="Fullscreen" title="Fullscreen" onClick={() => {
        const task = document.fullscreenElement ? document.exitFullscreen?.() : outer.current?.requestFullscreen?.();
        if (!task) { setFullscreenError('Fullscreen is unavailable in this browser.'); return; }
        void task.then(() => setFullscreenError('')).catch(() => setFullscreenError('Fullscreen is unavailable in this window.'));
      }}><Maximize /></Button>
    </div>
    {fullscreenError && <ErrorText error={fullscreenError} />}
    <div className="embedpdf-stage">
      {file && !error && <PDFViewer src={file} elementRef={element} style={viewerStyle} onReady={ready}
        readOnly features={pdfFeatures} engine={engine} layout={readerLayout} warnBeforeLeaving={false} locale="en"
        theme={{ preference: resolvedTheme, accent: resolvedTheme === 'dark' ? '#83cfc0' : '#2f6f68', tokens: pdfTokens }} />}
      {(loading || error) && <div className={`pdf-overlay ${error ? '' : 'pdf-loading'}`}>
        {error ? <><ErrorText error={error} /><Button variant="outline" onClick={() => setRetry(value => value + 1)}>Retry</Button></>
          : <><div className="pdf-loading-preview" aria-hidden="true"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-2 w-full" /><Skeleton className="h-2 w-full" /><Skeleton className="h-2 w-5/6" /></div><span role="status">{loading}</span></>}
      </div>}
    </div>
    <div className="pdf-footer border-t bg-background px-3 py-1 text-end text-xs text-muted-foreground">{pages ? `${pages} pages` : 'PDF'}</div>
  </section>;
}
