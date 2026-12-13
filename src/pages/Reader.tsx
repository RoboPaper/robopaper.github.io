import { Check, Cloud, CloudOff, FileText, Loader2, Maximize2, Minimize2, PanelRight, Search } from 'lucide-react';
import { lazy, Suspense, Fragment, useEffect, useRef, useState } from 'react';
import type { DragEvent, ReactNode } from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../components/ui/sheet';
import { useReaderChrome } from '../components/useReaderChrome';
import { usePref } from '../app/preferences';
import { messages, useWorkspace } from '../app/workspace';
import { Main } from '../components/layout/main';
import { Button } from '../components/ui/button';
import Inspector from '../components/Inspector';
import type { NoteDraft } from '../components/Inspector';
import ReaderTabs from '../components/ReaderTabs';
import { SearchButton } from '../components/Controls';
import type { Paper } from '../services/model';
import { forgetView } from '../components/pdfViewState';
import PaperContextPanel from '../components/PaperContextPanel';
import { rememberPageCount, savedPageCount } from '../lib/reading';
import { pdfIdentity, pdfProgressKey, pdfReaderKey } from '../services/pdfIdentity';

const PdfWorkspace = lazy(() => import('../components/PdfWorkspace'));

type Progress = Paper['reading_progress'];
type Pane = { tabs: string[]; active: string | null };
type PaneState = { panes: [Pane, Pane]; focused: number };
const PANE_STATE_KEY = 'rp:reader-panes';

function uniqueIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => typeof id === 'string' && Boolean(id)))];
}
function normalizePane(value: unknown): Pane {
  const pane = value && typeof value === 'object' ? value as { tabs?: unknown; active?: unknown } : {};
  const tabs = uniqueIds(pane.tabs);
  return { tabs, active: typeof pane.active === 'string' && tabs.includes(pane.active) ? pane.active : tabs[0] ?? null };
}
function readPaneState(): PaneState | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(PANE_STATE_KEY) ?? 'null') as { version?: number; panes?: unknown; focused?: unknown } | null;
    if (!value || value.version !== 1 || !Array.isArray(value.panes) || value.panes.length !== 2) return null;
    return {
      panes: [normalizePane(value.panes[0]), normalizePane(value.panes[1])],
      focused: value.focused === 1 ? 1 : 0,
    };
  } catch { return null; }
}
function initialPaneState(openTabs: string[], active?: string): PaneState {
  const stored = readPaneState();
  if (stored) return stored;
  const tabs = uniqueIds(openTabs);
  return {
    panes: [{ tabs, active: active && tabs.includes(active) ? active : tabs[0] ?? null }, { tabs: [], active: null }],
    focused: 0,
  };
}

function ReadingProgress({ paper, handlerRef }: { paper: Paper; handlerRef: { current: (value: Progress) => void } }) {
  const w = useWorkspace();
  const sessionProgress = w.readPositions;
  const workspace = useRef(w);
  workspace.current = w;
  const branch = useRef(w.client);
  const latest = useRef<Paper>(paper);
  latest.current = paper;
  const scope = (w.client?.repository ?? 'local') + '/' + (w.client?.target.branch ?? '');
  const progressKey = pdfProgressKey(scope, paper.id, paper.pdf);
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
      await state.syncReading(latest.current.id, pdfIdentity(latest.current.pdf), value);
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
  return <div className="reader-status" data-slot="reader-status" data-state={sync}>
    <span className="reader-status-state" role="status" aria-live="polite" aria-atomic="true">
      {sync === 'saved' ? <Check size={12} aria-hidden="true" /> : sync === 'syncing' ? <Loader2 size={12} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : sync === 'error' ? <CloudOff size={12} aria-hidden="true" /> : <Cloud size={12} aria-hidden="true" />}
      <span>{sync === 'saved' ? 'Reading position synced' : sync === 'syncing' ? 'Syncing reading position…' : sync === 'error' ? 'Reading position sync failed' : 'Reading position saved locally'}</span>
    </span>
    {(sync === 'local' || sync === 'error') && <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => void flush.current?.()}>Sync now</Button>}
  </div>;
}

type PaneContentProps = {
  paper: Paper;
  papers: Paper[];
  toolbar?: ReactNode;
  toolbarLabel?: string;
  onFullscreen: () => void;
  onView: (paper: Paper, page: number, pages: number) => void;
  keyFor: (paper: Paper) => string;
  initialFor: (paper: Paper) => Progress;
  load: (paper: Paper, signal: AbortSignal, progress: (bytes: number) => void) => Promise<Uint8Array>;
};

function ReaderPaneContent({ paper, papers, toolbar, toolbarLabel, onFullscreen, onView, keyFor, initialFor, load }: PaneContentProps) {
  const progressHandler = useRef<(value: Progress) => void>(() => {});
  return <>
    <div className="reader-center">
      <Suspense fallback={<div className="pdf-overlay">Starting PDF reader…</div>}>
        <PdfWorkspace papers={papers} active={paper} toolbar={toolbar} toolbarLabel={toolbarLabel} onFullscreen={onFullscreen} onView={onView} keyFor={keyFor} initialFor={initialFor} load={load}
          onProgress={(item, value) => { if (item.id === paper.id) progressHandler.current(value); }} />
      </Suspense>
    </div>
    <ReadingProgress key={keyFor(paper)} paper={paper} handlerRef={progressHandler} />
  </>;
}

function ViewSwitch({ split, disabled, onChange }: { split: boolean; disabled: boolean; onChange: (split: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={split} aria-label="Split view" disabled={disabled}
    className="reader-view-switch" data-split={split} title={disabled ? 'Split view is available on wider screens' : split ? 'Switch to single pane' : 'Switch to two panes'}
    onClick={() => onChange(!split)}>
    <span className="reader-view-switch-knob" aria-hidden="true" />
    <span className="reader-view-option" data-active={!split}>Single</span>
    <span className="reader-view-option" data-active={split}>Split</span>
  </button>;
}

export default function Reader({ id }: { id?: string }) {
  const w = useWorkspace();
  const openPapers = w.openTabs.map(tab => w.library.papers.find(paper => paper.id === tab)).filter((paper): paper is Paper => Boolean(paper));
  const routed = id ? w.library.papers.find(paper => paper.id === id) : undefined;
  const singlePaper = routed ?? (!id ? openPapers[0] : undefined);
  const singleTabs = singlePaper && !openPapers.some(open => open.id === singlePaper.id) ? [...openPapers, singlePaper] : openPapers;
  const scope = `${w.client?.repository ?? 'local'}/${w.client?.target.branch ?? ''}`;
  const keyFor = (item: Paper) => pdfReaderKey(scope, item.id, item.pdf);
  const progressKeyFor = (item: Paper) => pdfProgressKey(scope, item.id, item.pdf);
  const initialFor = (item: Paper) => w.readPositions.get(progressKeyFor(item)) ?? item.reading_progress;
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [contextSheet, setContextSheet] = useState(false);
  const [contextCollapsed, setContextCollapsed] = usePref('reader-context-collapsed', false);
  const [immersive, setImmersive] = useState(false);
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 767px)').matches);
  const [split, setSplit] = usePref('reader-split-view', false);
  const [splitRatio, setSplitRatio] = usePref('reader-split-ratio', 50);
  const safeSplitRatio = Math.min(75, Math.max(25, Number.isFinite(splitRatio) ? splitRatio : 50));
  const splitActive = split && !narrow;
  const initialPanes = useRef<PaneState | null>(null);
  if (!initialPanes.current) initialPanes.current = initialPaneState(w.openTabs, routed?.id);
  const [panes, setPanes] = useState<[Pane, Pane]>(initialPanes.current.panes);
  const [focused, setFocused] = useState(initialPanes.current.focused);
  const [dragged, setDragged] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<number | null>(null);
  const lastRouteId = useRef(id);
  const readerRoot = useRef<HTMLElement>(null);
  const noteDrafts = useRef(new Map<string, NoteDraft>());
  const closedRoute = useRef<string | null>(null);
  const focusedPane = panes[focused] ?? panes[0];
  const focusedPaper = focusedPane?.active ? w.library.papers.find(item => item.id === focusedPane.active) : undefined;
  const paper = splitActive ? focusedPaper ?? routed : singlePaper;
  const panePapers = panes.map(pane => pane.tabs.map(tab => w.library.papers.find(item => item.id === tab)).filter((item): item is Paper => Boolean(item)));
  const inspectorPapers = splitActive
    ? [...new Set([...w.openTabs, ...panes[0].tabs, ...panes[1].tabs, ...(routed ? [routed.id] : [])])]
      .map(tab => w.library.papers.find(item => item.id === tab))
      .filter((item): item is Paper => Boolean(item))
    : singleTabs;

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
    if (id && id !== closedRoute.current && routed && !w.openTabs.includes(id)) w.open(id);
  }, [id, routed, w]);
  useEffect(() => {
    if (!splitActive) return;
    try { sessionStorage.setItem(PANE_STATE_KEY, JSON.stringify({ version: 1, focused, panes })); } catch { /* Session-only. */ }
  }, [splitActive, focused, panes]);
  useEffect(() => {
    if (!splitActive) return;
    const openTabs = w.openTabs;
    setPanes(current => {
      const allowed = new Set(openTabs);
      const seen = new Set<string>();
      let changed = false;
      const next = current.map(pane => {
        const tabs = pane.tabs.filter(tab => allowed.has(tab) && !seen.has(tab));
        tabs.forEach(tab => seen.add(tab));
        let active = pane.active;
        if (!active || !tabs.includes(active)) active = tabs[0] ?? null;
        if (tabs.length !== pane.tabs.length || active !== pane.active) changed = true;
        return { tabs, active };
      }) as [Pane, Pane];
      const missing = openTabs.filter(tab => !seen.has(tab));
      if (missing.length) {
        next[focused].tabs = [...next[focused].tabs, ...missing];
        if (!next[focused].active) next[focused].active = missing[0];
        changed = true;
      }
      return changed ? next : current;
    });
  }, [splitActive, focused, w.openTabs]);
  useEffect(() => {
    const routeChanged = lastRouteId.current !== id;
    lastRouteId.current = id;
    if (!splitActive || !id || !w.openTabs.includes(id)) return;
    const owner = panes.findIndex(pane => pane.tabs.includes(id));
    if (owner >= 0) {
      if (routeChanged && owner !== focused) { setFocused(owner); return; }
      if (panes[owner].active !== id) setPanes(current => current.map((pane, index) => index === owner ? { ...pane, active: id } : pane) as [Pane, Pane]);
      return;
    }
    setPanes(current => current.map((pane, index) => index === focused
      ? { tabs: pane.tabs.includes(id) ? pane.tabs : [...pane.tabs, id], active: id }
      : pane) as [Pane, Pane]);
  }, [splitActive, id, focused, panes, w.openTabs]);

  function forgetClosed(item: Paper) {
    noteDrafts.current.delete(keyFor(item));
    forgetView(keyFor(item));
    w.readPositions.delete(progressKeyFor(item));
  }
  function closeSingleTab(tabId: string) {
    const index = singleTabs.findIndex(item => item.id === tabId);
    const next = singleTabs[index + 1] ?? singleTabs[index - 1];
    const closing = singleTabs.find(item => item.id === tabId);
    if (closing) forgetClosed(closing);
    if (tabId === singlePaper?.id) closedRoute.current = tabId;
    w.closeTab(tabId);
    if (tabId !== singlePaper?.id) return;
    if (next) w.open(next.id);
    else location.hash = '/reader';
  }
  function focusPane(index: number) {
    if (!splitActive || index === focused) return;
    setFocused(index);
    const active = panes[index]?.active;
    if (active && active !== id) w.open(active);
  }
  function selectPaneTab(index: number, tabId: string) {
    setFocused(index);
    setPanes(current => current.map((pane, paneIndex) => paneIndex === index ? { ...pane, active: tabId } : pane) as [Pane, Pane]);
    w.open(tabId);
  }
  function closeSplitTab(index: number, tabId: string) {
    const pane = panes[index];
    if (!pane) return;
    const tabIndex = pane.tabs.findIndex(tab => tab === tabId);
    const next = pane.tabs[tabIndex + 1] ?? pane.tabs[tabIndex - 1];
    const closing = w.library.papers.find(item => item.id === tabId);
    if (closing) forgetClosed(closing);
    w.closeTab(tabId);
    setPanes(current => current.map((item, paneIndex) => {
      if (paneIndex !== index) return item;
      const tabs = item.tabs.filter(tab => tab !== tabId);
      return { tabs, active: item.active === tabId ? next ?? null : item.active };
    }) as [Pane, Pane]);
    const routeTab = id === tabId;
    if (!routeTab && (focused !== index || pane.active !== tabId)) return;
    if (routeTab) closedRoute.current = tabId;
    if (focused === index && pane.active === tabId) {
      if (next) { w.open(next); return; }
      const other = panes[1 - index]?.active;
      if (other) { setFocused(1 - index); w.open(other); }
      else location.hash = '/reader';
      return;
    }
    // The focused pane can be empty while the route still points at the other
    // pane. Closing that route tab must move the route instead of reopening it.
    const focusedActive = panes[focused]?.active;
    if (focused !== index && focusedActive && focusedActive !== tabId) { w.open(focusedActive); return; }
    if (next) { setFocused(index); w.open(next); return; }
    const other = panes[1 - index]?.active;
    if (other) { setFocused(1 - index); w.open(other); }
    else location.hash = '/reader';
  }
  function moveTab(tabId: string, target: number) {
    if (!splitActive) return;
    const source = panes.findIndex(pane => pane.tabs.includes(tabId));
    if (source < 0 || source === target) { focusPane(target); return; }
    if (panes[target].tabs.includes(tabId)) return;
    setPanes(current => {
      if (current[source].tabs.includes(tabId) === false || current[target].tabs.includes(tabId)) return current;
      return current.map((pane, index) => {
        if (index === source) {
          const tabs = pane.tabs.filter(tab => tab !== tabId);
          return { tabs, active: pane.active === tabId ? tabs[0] ?? null : pane.active };
        }
        if (index === target) return { tabs: [...pane.tabs, tabId], active: tabId };
        return pane;
      }) as [Pane, Pane];
    });
    setFocused(target);
    w.open(tabId);
  }
  function setReadMode(next: boolean) {
    if (next) {
      const allowed = new Set(w.openTabs);
      const previous = panes.map(pane => {
        const tabs = pane.tabs.filter(tab => allowed.has(tab));
        return { tabs, active: pane.active && tabs.includes(pane.active) ? pane.active : tabs[0] ?? null };
      }) as [Pane, Pane];
      if (previous[1].tabs.length > 0) {
        const assigned = new Set([...previous[0].tabs, ...previous[1].tabs]);
        const missing = w.openTabs.filter(tab => !assigned.has(tab));
        if (missing.length) {
          previous[focused].tabs = [...previous[focused].tabs, ...missing];
          if (!previous[focused].active) previous[focused].active = missing[0];
        }
        if (!previous[focused].tabs.length) setFocused(previous[0].tabs.length ? 0 : 1);
        setPanes(previous);
      } else {
        const tabs = [...w.openTabs];
        const active = paper?.id && tabs.includes(paper.id) ? paper.id : tabs[0] ?? null;
        setPanes([{ tabs, active }, { tabs: [], active: null }]);
        setFocused(0);
      }
      setSplit(true);
    } else {
      const active = panes[focused]?.active ?? paper?.id;
      setSplit(false);
      if (active) w.open(active);
    }
  }
  function startDrag(tabId: string, event: DragEvent<HTMLDivElement>) {
    setDragged(tabId);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', tabId);
  }
  function dropTab(event: DragEvent<HTMLElement>, target: number) {
    event.preventDefault();
    const tabId = event.dataTransfer.getData('text/plain') || dragged;
    setDragged(null);
    setDropTarget(null);
    if (tabId) moveTab(tabId, target);
  }
  function toggleFullscreen() {
    const task = document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
    if (!task) { w.notify('Fullscreen is unavailable in this browser.', true); return; }
    void task.catch(error => w.notify(messages(error), true));
  }
  useEffect(() => {
    document.documentElement.dataset.readerImmersive = immersive ? 'true' : 'false';
    return () => { delete document.documentElement.dataset.readerImmersive; };
  }, [immersive]);
  const chromeHidden = useReaderChrome(readerRoot, immersive, detailsOpen || contextSheet || Boolean(w.dialog));
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      // Inner menus and panels consume their first Escape before the workspace.
      if (event.key !== 'Escape' || event.defaultPrevented || detailsOpen || contextSheet || w.dialog) return;
      const shadowPanelOpen = [...(readerRoot.current?.querySelectorAll('embedpdf-viewer') ?? [])]
        .some(element => element.shadowRoot?.querySelector('[role="dialog"], [role="menu"]'));
      if (!shadowPanelOpen) setImmersive(false);
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [detailsOpen, contextSheet, w.dialog]);
  const handleView = (item: Paper, value: number, pages: number) => {
    w.setReaderView({ id: item.id, page: value, pages });
    rememberPageCount(item, pages);
  };
  const readerTools = <>
    {!splitActive && paper && <>
      <button type="button" className="app-tool-button app-context-desktop-toggle" aria-label={contextCollapsed ? 'Show paper details' : 'Hide paper details'} title={contextCollapsed ? 'Show paper details' : 'Hide paper details'} onClick={() => setContextCollapsed(!contextCollapsed)}><PanelRight /></button>
      <button type="button" className="app-tool-button app-context-mobile-toggle" aria-label="Paper details" title="Paper details" onClick={() => setContextSheet(true)}><PanelRight /></button>
    </>}
    {splitActive && paper && <button type="button" className="app-tool-button" aria-label="Open paper details" title="Paper details" onClick={() => setDetailsOpen(true)}><PanelRight /></button>}
    <ViewSwitch split={splitActive} disabled={narrow} onChange={setReadMode} />
    <button type="button" className="app-tool-button" aria-label={immersive ? 'Exit immersive reading' : 'Enter immersive reading'} title={immersive ? 'Exit immersive reading · Esc' : 'Immersive reading'} aria-pressed={immersive} onClick={() => setImmersive(!immersive)}>{immersive ? <Minimize2 /> : <Maximize2 />}</button>
    <button type="button" className="app-tool-button" aria-label="Search papers" title="Search papers · ⌘K / Ctrl+K" onClick={() => w.setDialog({type:'search'})}><Search /></button>
  </>;
  const paneContent = (active: Paper, papers: Paper[], panelId: string, toolbar: ReactNode, toolbarLabel: string, tabId: string) => <div id={panelId} role="tabpanel" aria-labelledby={tabId} className="reader-tab-pane app-pane">
    <ReaderPaneContent paper={active} papers={papers} toolbar={toolbar} toolbarLabel={toolbarLabel} onFullscreen={toggleFullscreen} onView={handleView} keyFor={keyFor} initialFor={initialFor}
      load={(item, signal, progress) => w.pdf(item, signal, progress)} />
  </div>;
  const contextPaperPage = paper ? (w.readerView?.id === paper.id ? w.readerView.page : paper.reading_progress.page) : 1;
  const contextPaperPages = paper ? (w.readerView?.id === paper.id ? w.readerView.pages : savedPageCount(paper)) : 0;

  return <Main ref={readerRoot} id="main" tabIndex={-1} fixed fluid className="app-page app-reader" data-page="reader" data-mode={immersive ? 'immersive' : 'spatial'} data-split={splitActive ? 'true' : undefined} data-chrome-hidden={chromeHidden}>
    <h1 className="sr-only">{paper ? paper.title : 'Reader'}</h1>
    <div className="app-reader-top">
      <nav className="app-breadcrumb" aria-label="Breadcrumb"><span className="app-reader-title" aria-current="page">Reader</span></nav>
      <div className="app-reader-top-actions">{readerTools}</div>
    </div>
    <div className={splitActive ? 'app-reader-body app-reader-split' : 'app-reader-body'} data-context={!splitActive && contextCollapsed ? 'collapsed' : undefined}>
      {splitActive ? <section className="surface-panel app-pdf-panel app-pdf-split" aria-label="Split reading workspace">
        <Group className="reader-split" id="reader-documents" orientation="horizontal"
          defaultLayout={{'reading-pane-0':safeSplitRatio,'reading-pane-1':100-safeSplitRatio}}
          onLayoutChanged={(layout, meta) => { if (meta.isUserInteraction) setSplitRatio(layout['reading-pane-0']); }}>
          {[0, 1].map(index => {
            const pane = panes[index];
            const active = pane.active ? panePapers[index].find(item => item.id === pane.active) : undefined;
            const paneId = `reader-pane-${index}`;
            const tabs = <ReaderTabs papers={panePapers[index]} active={active?.id} label={`Open papers (${index === 0 ? 'left' : 'right'})`}
              idPrefix={paneId} panelId={`${paneId}-panel`} autoFocus={focused === index} onSelect={tabId => selectPaneTab(index, tabId)}
              onClose={tabId => closeSplitTab(index, tabId)} onDragStart={startDrag} onDragEnd={() => { setDragged(null); setDropTarget(null); }} />;
            return <Fragment key={index}><Panel id={`reading-pane-${index}`} minSize="25%"><section role="region" aria-label={`Reading pane ${index + 1}`} className="reader-split-pane app-split-pane"
              data-active={focused === index} data-drop-target={dropTarget === index}
              onPointerDownCapture={() => focusPane(index)}
              onFocusCapture={() => focusPane(index)}
              onDragOver={event => {
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                if (dropTarget !== index) setDropTarget(index);
              }}
              onDragLeave={event => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(null);
              }}
              onDrop={event => dropTab(event, index)}>
              {active ? paneContent(active, panePapers[index], `${paneId}-panel`, tabs, `PDF controls — ${index === 0 ? 'left' : 'right'} pane`, `${paneId}-tab-${active.id}`)
                : <div className="app-split-empty"><FileText size={24} /><p>{index === 0 ? 'Drop a paper here' : 'Click this pane, then open a paper from the library'}</p>{index === 1 && <span>or drag a paper tab here</span>}</div>}
            </section></Panel>{index === 0 && <Separator className="reader-split-divider" aria-label="Resize reading panes" />}</Fragment>;
          })}
        </Group>
      </section>
        : paper ? <>
          <section className="surface-panel app-pdf-panel">
            {paneContent(paper, singleTabs, 'reader-single-panel', <ReaderTabs papers={singleTabs} active={paper.id} idPrefix="reader-single" panelId="reader-single-panel" onSelect={w.open} onClose={closeSingleTab} />, 'PDF controls', `reader-single-tab-${paper.id}`)}
          </section>
          {!contextCollapsed && <PaperContextPanel paper={paper} page={contextPaperPage} pages={contextPaperPages}
            onDetails={() => setDetailsOpen(true)} onCollapse={() => setContextCollapsed(true)} />}
        </>
          : <section className="surface-panel app-pdf-panel">
            <div className="app-reader-empty"><FileText /><h2>{id ? 'Paper unavailable' : 'Open a paper'}</h2><p>{!w.client ? 'Connect your library in Settings to read private papers.' : 'Select a paper from the library to start reading.'}</p><SearchButton /></div>
          </section>}
    </div>
    <Sheet open={detailsOpen} onOpenChange={setDetailsOpen}>
      <SheetContent side="right" className="paper-details-sheet gap-0">
        <SheetHeader className="border-b"><SheetTitle>Paper details</SheetTitle>
          <SheetDescription className="sr-only">Full metadata, links, notes and paper actions.</SheetDescription></SheetHeader>
        <div className="min-h-0 flex-1">{inspectorPapers.map(item => <div key={item.id} className={item.id === paper?.id ? 'h-full' : 'hidden'}><Inspector paper={item} draft={noteDrafts.current.get(keyFor(item))} onDraft={draft => { if (draft) noteDrafts.current.set(keyFor(item),draft); else noteDrafts.current.delete(keyFor(item)); }} /></div>)}</div>
      </SheetContent>
    </Sheet>
    <Sheet open={contextSheet} onOpenChange={setContextSheet}>
      <SheetContent side="right" className="paper-details-sheet gap-0 app-context-sheet">
        <SheetHeader className="sr-only"><SheetTitle>Paper details</SheetTitle><SheetDescription>Paper metadata, abstract, tags and reading progress.</SheetDescription></SheetHeader>
        {paper && <PaperContextPanel embedded paper={paper} page={contextPaperPage} pages={contextPaperPages}
          onDetails={() => { setContextSheet(false); setDetailsOpen(true); }} />}
      </SheetContent>
    </Sheet>
  </Main>;
}
