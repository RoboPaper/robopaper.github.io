import { FileText, Maximize2, Minimize2, PanelRight } from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Group, Panel, Separator, useGroupRef } from 'react-resizable-panels';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../components/ui/sheet';
import { usePref } from '../app/preferences';
import { messages, useWorkspace } from '../app/workspace';
import { Main } from '../components/layout/main';
import { Button } from '../components/ui/button';
import Inspector from '../components/Inspector';
import ReaderTabs from '../components/ReaderTabs';
import { SearchButton } from '../components/Controls';
import type { Paper } from '../services/model';
import { forgetView } from '../components/pdfViewState';

const PdfWorkspace = lazy(() => import('../components/PdfWorkspace'));

type Progress = Paper['reading_progress'];

function ReadingProgress({ paper, handlerRef }: { paper: Paper; handlerRef: { current: (value: Progress) => void } }) {
  const w = useWorkspace();
  const sessionProgress = w.readPositions;
  const workspace = useRef(w);
  workspace.current = w;
  const branch = useRef(w.client);
  const latest = useRef<Paper>(paper);
  latest.current = paper;
  const progressKey = (w.client?.repository ?? 'local') + '/' + (w.client?.target.branch ?? '') + '/' + paper.pdf.sha256 + '/' + paper.id;
  const lastReported = useRef<Progress | undefined>(undefined);
  const [sync, setSync] = useState<'saved' | 'local' | 'syncing' | 'error'>(() => sessionProgress.has(progressKey) ? 'local' : 'saved');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);
  const generation = useRef(0);
  const flush = useRef<(() => Promise<void>) | undefined>(undefined);
  const mounted = useRef(true);
  const active = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; clearTimeout(timer.current); void flush.current?.(); };
  }, []);
  function onProgress(value: Progress) {
    const old = sessionProgress.get(progressKey);
    if (JSON.stringify(lastReported.current) === JSON.stringify(value)) return;
    lastReported.current = value;
    if (sessionProgress.size >= 128 && !old) sessionProgress.delete(sessionProgress.keys().next().value!);
    sessionProgress.set(progressKey, value);
    if (!w.client) return;
    dirty.current = true;
    generation.current++;
    setSync('local');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush.current?.(), 20_000);
  }
  handlerRef.current = onProgress;
  flush.current = async () => {
    const state = workspace.current;
    const value = sessionProgress.get(progressKey);
    if (!value || !dirty.current || active.current || !state.client || state.client !== branch.current) return;
    if (state.pending) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush.current?.(), 4000);
      return;
    }
    const revision = generation.current;
    active.current = true;
    if (mounted.current) setSync('syncing');
    try {
      await state.syncReading(latest.current.id, latest.current.pdf.sha256, value);
      if (revision === generation.current) { dirty.current = false; sessionProgress.delete(progressKey); }
      if (mounted.current) setSync(dirty.current ? 'local' : 'saved');
    } catch (error) {
      if (mounted.current) { setSync('error'); workspace.current.notify(messages(error), true); }
    } finally { active.current = false; }
  };
  useEffect(() => {
    if (sync !== 'local' || !branch.current) return;
    dirty.current = true;
    timer.current = setTimeout(() => void flush.current?.(), 20_000);
    return () => clearTimeout(timer.current);
  }, [sync]);

  if (!w.client) return null;
  return <div className="flex min-h-7 items-center justify-between gap-2 border-t bg-background px-3 text-xs text-muted-foreground"><span>{sync === 'saved' ? 'Reading position synced' : sync === 'syncing' ? 'Syncing reading position…' : sync === 'error' ? 'Reading position not synced' : 'Reading position saved in this session'}</span>
    {(sync === 'local' || sync === 'error') && <Button variant="ghost" size="sm" className="h-6" onClick={() => void flush.current?.()}>Sync now</Button>}</div>;
}

export default function Reader({ id }: { id?: string }) {
  const w = useWorkspace();
  const openPapers = w.openTabs.map(tab => w.library.papers.find(paper => paper.id === tab)).filter((paper): paper is Paper => Boolean(paper));
  const routed = id ? w.library.papers.find(paper => paper.id === id) : undefined;
  const paper = routed ?? (!id ? openPapers[0] : undefined);
  const tabPapers = paper && !openPapers.some(open => open.id === paper.id) ? [...openPapers, paper] : openPapers;
  const keyFor = (item: Paper) => `${w.client?.repository ?? 'local'}/${w.client?.target.branch ?? ''}/${item.id}/${item.pdf.sha256}`;
  const progressKeyFor = (item: Paper) => `${w.client?.repository ?? 'local'}/${w.client?.target.branch ?? ''}/${item.pdf.sha256}/${item.id}`;
  const initialFor = (item: Paper) => w.readPositions.get(progressKeyFor(item)) ?? item.reading_progress;
  const progressHandler = useRef<(value: Progress) => void>(() => {});
  const [savedInspector, setSavedInspector] = usePref('reader-inspector-width', 22);
  const [desktopRight, setDesktopRight] = usePref('reader-right-open', true);
  const [mobileInspector, setMobileInspector] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 767px)').matches);
  const group = useGroupRef();
  const closedRoute = useRef<string | null>(null);
  const rightOpen = narrow ? mobileInspector : desktopRight && !maximized;
  const rightSize = !narrow && rightOpen ? savedInspector : 0;
  const defaultLayout = useRef({ document: 100 - rightSize, inspector: rightSize });
  useLayoutEffect(() => {
    group.current?.setLayout({ document: 100 - rightSize, inspector: rightSize });
  }, [rightSize, group]);
  useEffect(() => {
    const query = matchMedia('(max-width: 767px)');
    const onChange = () => setNarrow(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  useEffect(() => {
    if (closedRoute.current && closedRoute.current !== id) closedRoute.current = null;
  }, [id]);
  useEffect(() => {
    if (!id && w.openTabs.length) w.open(w.lastPaper && w.openTabs.includes(w.lastPaper) ? w.lastPaper : w.openTabs[0]);
  }, [id, w]);
  useEffect(() => {
    if (id && id !== closedRoute.current && paper && !w.openTabs.includes(id)) w.open(id);
  }, [id, paper, w]);
  function toggleInspector() {
    if (narrow) { setMobileInspector(!mobileInspector); return; }
    if (maximized) { setMaximized(false); setDesktopRight(true); return; }
    setDesktopRight(!desktopRight);
  }
  function closeTab(tabId: string) {
    const index = tabPapers.findIndex(item => item.id === tabId);
    const next = tabPapers[index + 1] ?? tabPapers[index - 1];
    const closing = tabPapers.find(item => item.id === tabId);
    if (closing) {
      forgetView(keyFor(closing));
      w.readPositions.delete(progressKeyFor(closing));
    }
    if (tabId === paper?.id) closedRoute.current = tabId;
    w.closeTab(tabId);
    if (tabId !== paper?.id) return;
    if (next) w.open(next.id);
    else location.hash = '/reader';
  }
  function resetPanels() {
    if (narrow) return;
    setMaximized(false);
    setDesktopRight(true);
    setSavedInspector(22);
    group.current?.setLayout({ document: 78, inspector: 22 });
  }
  const tools = <div className="flex shrink-0 items-center gap-0.5 border-e pe-1">
    <Button variant={rightOpen ? 'secondary' : 'ghost'} size="icon" className="size-8" aria-label="Toggle paper inspector" aria-pressed={rightOpen} onClick={toggleInspector}><PanelRight /></Button>
    {!narrow && <Button variant="ghost" size="icon" className="size-8" aria-label={maximized ? 'Restore reading layout' : 'Maximize reading area'} aria-pressed={maximized}
      onClick={() => setMaximized(!maximized)}>{maximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</Button>}
  </div>;
  const details = paper ? <Inspector key={paper.id} paper={paper} /> : <aside className="p-4"><SearchButton /></aside>;
  const inspectors = tabPapers.map(item => <div key={item.id} className={item.id === paper?.id ? 'h-full' : 'hidden'}>
    <Inspector paper={item} />
  </div>);
  return <Main id="main" tabIndex={-1} fixed fluid className="reader-layout min-h-0 p-0">
    {tabPapers.length > 0 && <ReaderTabs papers={tabPapers} active={paper?.id} onSelect={w.open} onClose={closeTab} />}
    <Group className="reader-panel-group min-h-0 flex-1" id="reading-workbench" defaultLayout={defaultLayout.current} groupRef={group}
      orientation="horizontal" disabled={narrow} onLayoutChanged={(layout, meta) => {
        if (narrow || maximized || !meta.isUserInteraction) return;
        setDesktopRight(layout.inspector > 0);
        const preferred = meta.requestedLayout ?? layout;
        if (preferred.inspector > 0) setSavedInspector(preferred.inspector);
      }}>
      <Panel id="document" className="document-panel" minSize="50%">
        {/* One persistent EmbedPDF viewer owns all open documents; tab changes only
            switch the active document, so its stage never remounts. */}
        {paper ? <div className="reader-tab-stack">
          <div id={`reader-tabpanel-${paper.id}`} role="tabpanel" aria-label={paper.short_title || paper.title} className="reader-tab-pane">
            <div className="reader-center">
              <Suspense fallback={<div className="pdf-overlay">Starting PDF reader…</div>}>
                <PdfWorkspace papers={tabPapers} active={paper} toolbar={tools} keyFor={keyFor} initialFor={initialFor}
                  load={(item, signal, progress) => w.pdf(item, signal, progress)}
                  onProgress={(item, value) => { if (item.id === paper.id) progressHandler.current(value); }} />
              </Suspense>
              <ReadingProgress key={`${w.client?.repository ?? 'local'}/${w.client?.target.branch ?? ''}/${paper.id}/${paper.pdf.sha256}`} paper={paper} handlerRef={progressHandler} />
            </div>
          </div>
        </div>
          : <div className="reader-center"><div className="border-b bg-background p-1">{tools}</div><div className="grid flex-1 place-content-center justify-items-center gap-3 p-4 text-center text-sm text-muted-foreground">
            <FileText size={28} /><h2 className="text-lg font-semibold text-foreground">{id ? 'Paper unavailable' : 'Open a paper'}</h2><p>{!w.client ? 'Connect your library in Settings to read private papers.' : 'Select a paper from the library sidebar to start reading.'}</p><SearchButton />
          </div></div>}
      </Panel>
      <Separator id="reader-inspector-divider" className="panel-separator" aria-label="Resize paper inspector" title="Double-click to reset reading layout"
        disabled={narrow || maximized} disableDoubleClick onDoubleClick={resetPanels} />
      <Panel id="inspector" className="reader-side-panel" minSize="14%" maxSize="35%" collapsible collapsedSize="0%">
        {!narrow && rightOpen && (inspectors.length ? inspectors : details)}
      </Panel>
    </Group>
    {narrow && <Sheet open={mobileInspector} onOpenChange={setMobileInspector}>
      <SheetContent side="right" className="w-[min(360px,88vw)] gap-0">
        <SheetHeader className="border-b"><SheetTitle>Paper details</SheetTitle>
          <SheetDescription className="sr-only">Inspect and manage the selected paper.</SheetDescription></SheetHeader>
        <div className="min-h-0 flex-1">{details}</div>
      </SheetContent>
    </Sheet>}
  </Main>;
}
