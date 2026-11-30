import { FileText, Maximize2, Minimize2, PanelLeft, PanelRight } from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Group, Panel, Separator, useGroupRef } from 'react-resizable-panels';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../components/ui/sheet';
import { readPref, usePref } from '../app/preferences';
import { messages, paperPatch, useWorkspace } from '../app/workspace';
import { Explorer } from '../components/Explorer';
import Inspector from '../components/Inspector';
import { SearchButton } from '../components/Controls';
import { now } from '../services/model';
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
    if (old && JSON.stringify(old) === JSON.stringify(value)) return;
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
      await state.commit('Sync reading position', library => {
        const p = library.papers.find(item => item.id === latest.current.id);
        if (!p || p.pdf.sha256 !== latest.current.pdf.sha256) throw new Error('The PDF changed. Reopen the document.');
        return paperPatch(library, p.id, { reading_progress: value, last_read_at: now() });
      }, true);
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
    {w.client && <div className="reading-sync"><span>{sync === 'saved' ? 'Reading position synced' : sync === 'syncing' ? 'Syncing reading position…' : sync === 'error' ? 'Reading position not synced' : 'Reading position saved in this session'}</span>
      {(sync === 'local' || sync === 'error') && <button className="subtle" onClick={() => void flush.current?.()}>Sync now</button>}</div>}
  </Suspense></div>;
}

export default function Reader({ id }: { id?: string }) {
  const w = useWorkspace();
  const paper = w.library.papers.find(p => p.id === (id || w.lastPaper)) ?? (!id ? w.library.papers[0] : undefined);
  const [savedLayout, setSavedLayout] = usePref('reader-panels', {
    explorer: readPref('reader-left', 18), inspector: readPref('reader-right', 22),
  });
  const [desktopLeft, setDesktopLeft] = usePref('reader-left-open', true);
  const [desktopRight, setDesktopRight] = usePref('reader-right-open', true);
  const [mobilePanel, setMobilePanel] = useState<'left' | 'right' | null>(null);
  const [maximized, setMaximized] = useState(false);
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 820px)').matches);
  const group = useGroupRef();
  const leftOpen = narrow ? mobilePanel === 'left' : desktopLeft && !maximized;
  const rightOpen = narrow ? mobilePanel === 'right' : desktopRight && !maximized;
  const leftSize = !narrow && leftOpen ? savedLayout.explorer : 0;
  const rightSize = !narrow && rightOpen ? savedLayout.inspector : 0;
  const defaultLayout = useRef({ explorer: leftSize, document: 100 - leftSize - rightSize, inspector: rightSize });
  useLayoutEffect(() => {
    group.current?.setLayout({ explorer: leftSize, document: 100 - leftSize - rightSize, inspector: rightSize });
  }, [leftSize, rightSize, group]);
  useEffect(() => {
    const query = matchMedia('(max-width: 820px)');
    const onChange = () => setNarrow(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  useEffect(() => {
    if (paper && paper.id !== w.lastPaper) w.open(paper.id);
  }, [paper, w]);
  function toggleSide(side: 'left' | 'right') {
    if (narrow) { setMobilePanel(current => current === side ? null : side); return; }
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
  const tools = <div className="reader-tools">
    <button className={`icon-button ${leftOpen ? 'on' : ''}`} aria-label="Toggle library explorer" aria-pressed={leftOpen} onClick={() => toggleSide('left')}><PanelLeft size={17} /></button>
    <button className={`icon-button ${rightOpen ? 'on' : ''}`} aria-label="Toggle paper inspector" aria-pressed={rightOpen} onClick={() => toggleSide('right')}><PanelRight size={17} /></button>
    {!narrow && <button className="icon-button" aria-label={maximized ? 'Restore reading layout' : 'Maximize reading area'} aria-pressed={maximized}
      onClick={() => setMaximized(!maximized)}>{maximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>}
  </div>;
  const details = paper ? <Inspector key={paper.id} paper={paper} /> : <aside className="inspector empty-inspector"><SearchButton /></aside>;
  return <main id="main" className="reader-layout">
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
        {!narrow && leftOpen && <Explorer reader selected={paper?.id} />}
      </Panel>
      <Separator id="reader-explorer-divider" className="panel-separator" aria-label="Resize library explorer" title="Double-click to reset reading layout"
        disabled={narrow || maximized} disableDoubleClick onDoubleClick={resetPanels} />
      <Panel id="document" className="document-panel" minSize="30%">
        {paper ? <CurrentPDF key={`${w.client?.repository}/${w.client?.target.branch}/${paper.id}/${paper.pdf.sha256}`} paper={paper} tools={tools} />
          : <div className="reader-center"><div className="pdf-toolbar">{tools}</div><div className="empty reader-empty">
            <FileText size={31} /><h2>{id ? 'Paper unavailable' : 'Open a paper'}</h2><p>{!w.client ? 'Connect your library in Settings to read private papers.' : 'Select a paper from your library to start reading.'}</p><SearchButton />
          </div></div>}
      </Panel>
      <Separator id="reader-inspector-divider" className="panel-separator" aria-label="Resize paper inspector" title="Double-click to reset reading layout"
        disabled={narrow || maximized} disableDoubleClick onDoubleClick={resetPanels} />
      <Panel id="inspector" className="reader-side-panel" minSize="14%" maxSize="35%" collapsible collapsedSize="0%">
        {!narrow && rightOpen && details}
      </Panel>
    </Group>
    {narrow && <Sheet open={mobilePanel !== null} onOpenChange={open => { if (!open) setMobilePanel(null); }}>
      <SheetContent side={mobilePanel === 'left' ? 'left' : 'right'} className="reader-drawer">
        <SheetHeader><SheetTitle>{mobilePanel === 'left' ? 'Paper library' : 'Paper details'}</SheetTitle>
          <SheetDescription className="sr-only">{mobilePanel === 'left' ? 'Explore paper categories.' : 'Inspect and manage the selected paper.'}</SheetDescription></SheetHeader>
        <div className="reader-drawer-content">{mobilePanel === 'left' ? <Explorer reader selected={paper?.id} /> : details}</div>
      </SheetContent>
    </Sheet>}
  </main>;
}
