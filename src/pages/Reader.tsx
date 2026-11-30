import { FileText, PanelLeft, PanelRight } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import { usePref } from '../app/preferences';
import { messages, paperPatch, useWorkspace } from '../app/workspace';
import { Explorer } from '../components/Explorer';
import Inspector from '../components/Inspector';
import { SearchButton } from '../components/Controls';
import { now } from '../services/model';
import type { Paper } from '../services/model';

const PdfReader = lazy(() => import('../components/PdfReader'));

function Grip({ label, value, reverse, update }: { label: string; value: number; reverse?: boolean; update: (value: number) => void }) {
  const constrain = (width: number) => Math.max(12, Math.min(33, width));
  function start(event: PointerEvent<HTMLButtonElement>) {
    const node = event.currentTarget;
    const parent = node.parentElement?.clientWidth || window.innerWidth;
    const origin = event.clientX;
    node.setPointerCapture(event.pointerId);
    const move = (e: globalThis.PointerEvent) => update(constrain(value + (e.clientX - origin) * (reverse ? -1 : 1) / parent * 100));
    const end = () => { node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', end); node.removeEventListener('pointercancel', end); };
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', end);
  }
  return <button className="panel-grip" aria-label={label} role="separator" aria-orientation="vertical" aria-valuenow={Math.round(value)} aria-valuemin={12} aria-valuemax={33}
    onPointerDown={start} onKeyDown={event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      update(constrain(value + (event.key === 'ArrowRight' ? 1 : -1) * (reverse ? -1 : 1)));
    }} />;
}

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
  const [left, setLeft] = usePref('reader-left', 18);
  const [right, setRight] = usePref('reader-right', 22);
  const [desktopLeft, setDesktopLeft] = usePref('reader-left-open', true);
  const [desktopRight, setDesktopRight] = usePref('reader-right-open', true);
  const [mobilePanel, setMobilePanel] = usePref<'left' | 'right' | null>('reader-mobile-panel', null);
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 820px)').matches);
  useEffect(() => {
    const query = matchMedia('(max-width: 820px)');
    const onChange = () => setNarrow(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  const leftOpen = narrow ? mobilePanel === 'left' : desktopLeft;
  const rightOpen = narrow ? mobilePanel === 'right' : desktopRight;
  useEffect(() => {
    if (paper && paper.id !== w.lastPaper) w.open(paper.id);
  }, [paper, w]);
  const tools = <div className="reader-tools">
    <button className={`icon-button ${leftOpen ? 'on' : ''}`} aria-label="Toggle library explorer" aria-pressed={leftOpen} onClick={() => narrow ? setMobilePanel(leftOpen ? null : 'left') : setDesktopLeft(!leftOpen)}><PanelLeft size={17} /></button>
    <button className={`icon-button ${rightOpen ? 'on' : ''}`} aria-label="Toggle paper inspector" aria-pressed={rightOpen} onClick={() => narrow ? setMobilePanel(rightOpen ? null : 'right') : setDesktopRight(!rightOpen)}><PanelRight size={17} /></button>
  </div>;
  return <main id="main" className={`reader-layout ${leftOpen ? 'has-left' : ''} ${rightOpen ? 'has-right' : ''}`}
    style={{ '--left-width': left + '%', '--right-width': right + '%' } as CSSProperties}>
    {leftOpen && <><Explorer reader selected={paper?.id} /><Grip label="Resize library explorer" value={left} update={setLeft} /></>}
    {paper ? <CurrentPDF key={`${w.client?.repository}/${w.client?.target.branch}/${paper.id}/${paper.pdf.sha256}`} paper={paper} tools={tools} />
      : <div className="reader-center"><div className="pdf-toolbar">{tools}</div><div className="empty reader-empty">
        <FileText size={31} /><h2>{id ? 'Paper unavailable' : 'Open a paper'}</h2><p>{!w.client ? 'Connect your library in Settings to read private papers.' : 'Select a paper from your library to start reading.'}</p><SearchButton />
      </div></div>}
    {rightOpen && <><Grip label="Resize paper inspector" value={right} reverse update={setRight} />
      {paper ? <Inspector key={paper.id} paper={paper} /> : <aside className="inspector empty-inspector"><SearchButton /></aside>}</>}
  </main>;
}
