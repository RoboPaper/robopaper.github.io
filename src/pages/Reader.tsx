import { FileText, Maximize2, Minimize2, PanelLeft, PanelRight } from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Group, Panel, Separator, useGroupRef } from 'react-resizable-panels';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../components/ui/sheet';
import { readPref, usePref } from '../app/preferences';
import { messages, useWorkspace } from '../app/workspace';
import { AppSidebar } from '../components/layout/app-sidebar';
import { Main } from '../components/layout/main';
import { Button } from '../components/ui/button';
import { useSidebar } from '../components/ui/sidebar';
import Inspector from '../components/Inspector';
import { SearchButton } from '../components/Controls';
import type { Paper } from '../services/model';

const PdfReader = lazy(() => import('../components/PdfReader'));

type Progress = Paper['reading_progress'];

function CurrentPDF({ paper, tools }: { paper: Paper; tools: React.ReactNode }) {
  const w = useWorkspace();
  const sessionProgress = w.readPositions;
  const workspace = useRef(w);
  workspace.current = w;
  const branch = useRef(w.client);
  const latest = useRef<Paper>(paper);
  latest.current = paper;
  const progressKey = (w.client?.repository ?? 'demo') + '/' + (w.client?.target.branch ?? '') + '/' + paper.pdf.sha256 + '/' + paper.id;
  const initial = useRef(sessionProgress.get(progressKey) ?? paper.reading_progress);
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
    return () => { mounted.current = false; clearTimeout(timer.current); };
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
    setSync('syncing');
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

  return <div className="reader-center"><Suspense fallback={<div className="pdf-overlay">Starting PDF reader…</div>}>
    <PdfReader name={(paper.short_title || paper.title) + '.pdf'} size={w.isDemo ? undefined : paper.pdf.size_bytes}
      initial={initial.current} onProgress={onProgress} load={(signal, progress) => w.pdf(paper, signal, progress)} toolbar={tools} />
    {w.client && <div className="flex min-h-7 items-center justify-between gap-2 border-t bg-background px-3 text-xs text-muted-foreground"><span>{sync === 'saved' ? 'Reading position synced' : sync === 'syncing' ? 'Syncing reading position…' : sync === 'error' ? 'Reading position not synced' : 'Reading position saved in this session'}</span>
      {(sync === 'local' || sync === 'error') && <Button variant="ghost" size="sm" className="h-6" onClick={() => void flush.current?.()}>Sync now</Button>}</div>}
  </Suspense></div>;
}

export default function Reader({ id }: { id?: string }) {
  const w = useWorkspace();
  const paper = w.library.papers.find(p => p.id === (id || w.lastPaper)) ?? (!id ? w.library.papers[0] : undefined);
  const [savedLayout, setSavedLayout] = usePref('reader-panels', {
    explorer: readPref('reader-left', 18), inspector: readPref('reader-right', 22),
  });
  const { open: desktopLeft, setOpen: setDesktopLeft, openMobile, setOpenMobile } = useSidebar();
  const [desktopRight, setDesktopRight] = usePref('reader-right-open', true);
  const [mobileInspector, setMobileInspector] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 767px)').matches);
  const group = useGroupRef();
  const leftOpen = narrow ? openMobile : desktopLeft && !maximized;
  const rightOpen = narrow ? mobileInspector : desktopRight && !maximized;
  const leftSize = !narrow && leftOpen ? savedLayout.explorer : 0;
  const rightSize = !narrow && rightOpen ? savedLayout.inspector : 0;
  const defaultLayout = useRef({ explorer: leftSize, document: 100 - leftSize - rightSize, inspector: rightSize });
  useLayoutEffect(() => {
    group.current?.setLayout({ explorer: leftSize, document: 100 - leftSize - rightSize, inspector: rightSize });
  }, [leftSize, rightSize, group]);
  useEffect(() => {
    const query = matchMedia('(max-width: 767px)');
    const onChange = () => setNarrow(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  useEffect(() => {
    if (paper && paper.id !== w.lastPaper) w.open(paper.id);
  }, [paper, w]);
  function toggleSide(side: 'left' | 'right') {
    if (narrow) {
      if (side === 'left') { setMobileInspector(false); setOpenMobile(!openMobile); }
      else { setOpenMobile(false); setMobileInspector(!mobileInspector); }
      return;
    }
    if (maximized) {
      setMaximized(false);
      if (side === 'left') setDesktopLeft(true); else setDesktopRight(true);
      return;
    }
    if (side === 'left') setDesktopLeft(!desktopLeft); else setDesktopRight(!desktopRight);
  }
  function resetPanels() {
    if (narrow) return;
    setMaximized(false);
    setDesktopLeft(true);
    setDesktopRight(true);
    setSavedLayout({ explorer: 18, inspector: 22 });
    group.current?.setLayout({ explorer: 18, document: 60, inspector: 22 });
  }
  const tools = <div className="flex shrink-0 items-center gap-0.5 border-e pe-1">
    <Button variant={leftOpen ? "secondary" : "ghost"} size="icon" className="size-8" aria-label="Toggle library explorer" aria-pressed={leftOpen} onClick={() => toggleSide('left')}><PanelLeft /></Button>
    <Button variant={rightOpen ? "secondary" : "ghost"} size="icon" className="size-8" aria-label="Toggle paper inspector" aria-pressed={rightOpen} onClick={() => toggleSide('right')}><PanelRight /></Button>
    {!narrow && <Button variant="ghost" size="icon" className="size-8" aria-label={maximized ? 'Restore reading layout' : 'Maximize reading area'} aria-pressed={maximized}
      onClick={() => setMaximized(!maximized)}>{maximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</Button>}
  </div>;
  const details = paper ? <Inspector key={paper.id} paper={paper} /> : <aside className="p-4"><SearchButton /></aside>;
  return <Main id="main" tabIndex={-1} fixed fluid className="reader-layout min-h-0 p-0">
    <Group className="reader-panel-group" id="reading-workbench" defaultLayout={defaultLayout.current} groupRef={group}
      orientation="horizontal" disabled={narrow} onLayoutChanged={(layout, meta) => {
        if (narrow || maximized || !meta.isUserInteraction) return;
        setDesktopLeft(layout.explorer > 0);
        setDesktopRight(layout.inspector > 0);
        const preferred = meta.requestedLayout ?? layout;
        setSavedLayout({ explorer: preferred.explorer > 0 ? preferred.explorer : savedLayout.explorer,
          inspector: preferred.inspector > 0 ? preferred.inspector : savedLayout.inspector });
      }}>
      <Panel id="explorer" className="reader-side-panel" minSize="12%" maxSize="35%" collapsible collapsedSize="0%">
        {!narrow && leftOpen && <AppSidebar page="reader" selected={paper?.id} embedded />}
      </Panel>
      <Separator id="reader-explorer-divider" className="panel-separator" aria-label="Resize library explorer" title="Double-click to reset reading layout"
        disabled={narrow || maximized} disableDoubleClick onDoubleClick={resetPanels} />
      <Panel id="document" className="document-panel" minSize="30%">
        {paper ? <CurrentPDF key={`${w.client?.repository}/${w.client?.target.branch}/${paper.id}/${paper.pdf.sha256}`} paper={paper} tools={tools} />
          : <div className="reader-center"><div className="border-b bg-background p-1">{tools}</div><div className="grid flex-1 place-content-center justify-items-center gap-3 p-4 text-center text-sm text-muted-foreground">
            <FileText size={28} /><h2 className="text-lg font-semibold text-foreground">{id ? 'Paper unavailable' : 'Open a paper'}</h2><p>{!w.client ? 'Connect your library in Settings to read private papers.' : 'Select a paper from your library to start reading.'}</p><SearchButton />
          </div></div>}
      </Panel>
      <Separator id="reader-inspector-divider" className="panel-separator" aria-label="Resize paper inspector" title="Double-click to reset reading layout"
        disabled={narrow || maximized} disableDoubleClick onDoubleClick={resetPanels} />
      <Panel id="inspector" className="reader-side-panel" minSize="14%" maxSize="35%" collapsible collapsedSize="0%">
        {!narrow && rightOpen && details}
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
