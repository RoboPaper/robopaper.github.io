import { FileText, Maximize2, Minimize2, Info, Search } from 'lucide-react';
import { lazy, Suspense, Fragment, useEffect, useRef, useState } from 'react';
import type { DragEvent, ReactNode } from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../components/ui/sheet';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { useReaderChrome } from '../components/useReaderChrome';
import { usePref } from '../app/preferences';
import { messages, useWorkspace } from '../app/workspace';
import { Main } from '../components/layout/main';
import { Button } from '../components/ui/button';
import Inspector from '../components/Inspector';
import type { NoteDraft } from '../components/Inspector';
import { LiquidGlassSurface } from '../components/LiquidGlassSurface';
import ReaderTabs from '../components/ReaderTabs';
import { SearchButton } from '../components/Controls';
import type { Paper } from '../services/model';
import { ThemeSwitch } from '../components/theme-switch';
import { SidebarTrigger } from '../components/ui/sidebar';
import { forgetView } from '../components/pdfViewState';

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
  return <div className="reading-sync"><span>{sync === 'saved' ? 'Reading position synced' : sync === 'syncing' ? 'Syncing reading position…' : sync === 'error' ? 'Reading position not synced' : 'Reading position saved in this session'}</span>
    {(sync === 'local' || sync === 'error') && <Button variant="ghost" size="sm" className="h-6" onClick={() => void flush.current?.()}>Sync now</Button>}</div>;
}

type PaneContentProps = {
  paper: Paper;
  papers: Paper[];
  toolbar?: ReactNode;
  actionsHost: HTMLElement | null;
  onFullscreen: () => void;
  keyFor: (paper: Paper) => string;
  initialFor: (paper: Paper) => Progress;
  load: (paper: Paper, signal: AbortSignal, progress: (bytes: number) => void) => Promise<Uint8Array>;
};

function ReaderPaneContent({ paper, papers, toolbar, actionsHost, onFullscreen, keyFor, initialFor, load }: PaneContentProps) {
  const progressHandler = useRef<(value: Progress) => void>(() => {});
  return <div className="reader-center">
    <Suspense fallback={<div className="pdf-overlay">Starting PDF reader…</div>}>
      <PdfWorkspace papers={papers} active={paper} toolbar={toolbar} actionsHost={actionsHost} onFullscreen={onFullscreen} keyFor={keyFor} initialFor={initialFor} load={load}
        onProgress={(item, value) => { if (item.id === paper.id) progressHandler.current(value); }} />
    </Suspense>
    <ReadingProgress key={keyFor(paper)} paper={paper} handlerRef={progressHandler} />
  </div>;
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
  const keyFor = (item: Paper) => `${w.client?.repository ?? 'local'}/${w.client?.target.branch ?? ''}/${item.id}/${item.pdf.sha256}`;
  const progressKeyFor = (item: Paper) => `${w.client?.repository ?? 'local'}/${w.client?.target.branch ?? ''}/${item.pdf.sha256}/${item.id}`;
  const initialFor = (item: Paper) => w.readPositions.get(progressKeyFor(item)) ?? item.reading_progress;
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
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
  const [singleActions, setSingleActions] = useState<HTMLDivElement | null>(null);
  const [leftActions, setLeftActions] = useState<HTMLDivElement | null>(null);
  const [rightActions, setRightActions] = useState<HTMLDivElement | null>(null);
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
  const chromeHidden = useReaderChrome(readerRoot, immersive, inspectorOpen || detailsOpen || Boolean(w.dialog));
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      // Inner menus and panels consume their first Escape before the workspace.
      if (event.key !== 'Escape' || event.defaultPrevented || inspectorOpen || detailsOpen || w.dialog) return;
      const shadowPanelOpen = [...(readerRoot.current?.querySelectorAll('embedpdf-viewer') ?? [])]
        .some(element => element.shadowRoot?.querySelector('[role="dialog"], [role="menu"]'));
      if (!shadowPanelOpen) setImmersive(false);
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [inspectorOpen, detailsOpen, w.dialog]);
  const workspaceTools = <div className="reader-workspace-tools"><SidebarTrigger className="size-8" /><Button variant="ghost" size="icon" className="size-8" aria-label="Search papers" title="Search papers · ⌘K / Ctrl+K" onClick={() => w.setDialog({type:'search'})}><Search /></Button><ThemeSwitch /></div>;
  const tools = <LiquidGlassSurface className="reader-global-tools" data-glass="clear" refract>
    <Popover open={inspectorOpen} onOpenChange={setInspectorOpen}>
      <PopoverTrigger asChild><Button variant={inspectorOpen ? 'secondary' : 'ghost'} size="icon" className="size-8" aria-label="Toggle paper inspector" title="Paper information" aria-pressed={inspectorOpen}><Info /></Button></PopoverTrigger>
      <PopoverContent align="end" sideOffset={12} className="adaptive-inspector glass-surface" data-glass="solid"
        aria-label="Paper information">
        {inspectorPapers.map(item => <div key={item.id} hidden={item.id !== paper?.id}>
          <Inspector paper={item} compact onDetails={() => { setInspectorOpen(false); setDetailsOpen(true); }} />
        </div>)}
        {!paper && <p className="p-3 text-sm text-muted-foreground">Open a paper to see its information.</p>}
      </PopoverContent>
    </Popover>
    <Button variant="ghost" size="icon" className="size-8" aria-label={immersive ? 'Exit immersive reading' : 'Enter immersive reading'} title={immersive ? 'Exit immersive reading · Esc' : 'Immersive reading'} aria-pressed={immersive}
      onClick={() => setImmersive(!immersive)}>{immersive ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</Button>
  </LiquidGlassSurface>;
  const paneContent = (active: Paper, papers: Paper[], paneKey: string, actionsHost: HTMLElement | null, toolbar?: ReactNode) => <div id={paneKey} role="tabpanel" aria-label={active.short_title || active.title} className="reader-tab-pane reader-split-tab-pane">
    <ReaderPaneContent paper={active} papers={papers} toolbar={toolbar} actionsHost={actionsHost} onFullscreen={toggleFullscreen} keyFor={keyFor} initialFor={initialFor}
      load={(item, signal, progress) => w.pdf(item, signal, progress)} />
  </div>;

  return <Main ref={readerRoot} id="main" tabIndex={-1} fixed fluid className="reader-layout min-h-0 p-0" data-mode={immersive ? 'immersive' : 'spatial'} data-chrome-hidden={chromeHidden}>
    {(splitActive || singleTabs.length > 0) && <LiquidGlassSurface className={splitActive ? 'reader-tabs-row reader-split-bar glass-surface' : 'reader-tabs-row glass-surface'}>
      {splitActive
        ? <><div className="reader-split-title">{workspaceTools}<span>Split reading</span></div>
          <div className="reader-split-actions">{tools}<ViewSwitch split={splitActive} disabled={narrow} onChange={setReadMode} /></div></>
        : <>{workspaceTools}<ReaderTabs papers={singleTabs} active={singlePaper?.id} onSelect={w.open} onClose={closeSingleTab} />
          <div ref={setSingleActions} className="reader-actions-host" />
          {tools}<ViewSwitch split={splitActive} disabled={narrow} onChange={setReadMode} /></>}
    </LiquidGlassSurface>}
    <div className="reader-panel-group min-h-0 flex-1">
      <div className="document-panel h-full">
        {splitActive ? <Group className="reader-split" id="reader-documents" orientation="horizontal"
          defaultLayout={{'reading-pane-0':safeSplitRatio,'reading-pane-1':100-safeSplitRatio}}
          onLayoutChanged={(layout, meta) => { if (meta.isUserInteraction) setSplitRatio(layout['reading-pane-0']); }}>
          {[0, 1].map(index => {
            const pane = panes[index];
            const active = pane.active ? panePapers[index].find(item => item.id === pane.active) : undefined;
            return <Fragment key={index}><Panel id={`reading-pane-${index}`} minSize="25%"><section role="region" aria-label={`Reading pane ${index + 1}`} className="reader-split-pane"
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
              <div className="reader-split-tabbar">
                <ReaderTabs papers={panePapers[index]} active={active?.id} label={`Open papers (${index === 0 ? 'left' : 'right'})`}
                  autoFocus={focused === index} onSelect={tabId => selectPaneTab(index, tabId)}
                  onClose={tabId => closeSplitTab(index, tabId)} onDragStart={startDrag} onDragEnd={() => { setDragged(null); setDropTarget(null); }} />
                <div ref={index === 0 ? setLeftActions : setRightActions} className="reader-actions-host" />
              </div>
              <div className="reader-split-body">
                {active ? paneContent(active, panePapers[index], `reader-pane-${index}-tabpanel-${active.id}`, index === 0 ? leftActions : rightActions)
                  : <div className="reader-split-empty"><FileText size={24} /><p>{index === 0 ? 'Drop a paper here' : 'Click this pane, then open a paper from the library'}</p>{index === 1 && <span className="text-[.7rem] opacity-70">or drag a paper tab here</span>}</div>}
              </div>
            </section></Panel>{index === 0 && <Separator className="reader-split-divider" aria-label="Resize reading panes" />}</Fragment>;
          })}
        </Group>
          : paper ? <div className="reader-tab-stack">
            <div id={`reader-tabpanel-${paper.id}`} role="tabpanel" aria-label={paper.short_title || paper.title} className="reader-tab-pane">
              <ReaderPaneContent paper={paper} papers={singleTabs} actionsHost={singleActions} onFullscreen={toggleFullscreen} keyFor={keyFor} initialFor={initialFor}
                load={(item, signal, progress) => w.pdf(item, signal, progress)} />
            </div>
          </div>
            : <div className="reader-center"><div className="reader-empty-tools">{workspaceTools}{tools}</div><div className="grid flex-1 place-content-center justify-items-center gap-3 p-4 text-center text-sm text-muted-foreground">
              <FileText size={28} /><h2 className="text-lg font-semibold text-foreground">{id ? 'Paper unavailable' : 'Open a paper'}</h2><p>{!w.client ? 'Connect your library in Settings to read private papers.' : 'Select a paper from the library sidebar to start reading.'}</p><SearchButton />
            </div></div>}
      </div>
    </div>
    <Sheet open={detailsOpen} onOpenChange={setDetailsOpen}>
      <SheetContent side="right" className="paper-details-sheet gap-0">
        <SheetHeader className="border-b"><SheetTitle>Paper details</SheetTitle>
          <SheetDescription className="sr-only">Full metadata, links, notes and paper actions.</SheetDescription></SheetHeader>
        <div className="min-h-0 flex-1">{inspectorPapers.map(item => <div key={item.id} className={item.id === paper?.id ? 'h-full' : 'hidden'}><Inspector paper={item} draft={noteDrafts.current.get(keyFor(item))} onDraft={draft => { if (draft) noteDrafts.current.set(keyFor(item),draft); else noteDrafts.current.delete(keyFor(item)); }} /></div>)}</div>
      </SheetContent>
    </Sheet>
  </Main>;
}
