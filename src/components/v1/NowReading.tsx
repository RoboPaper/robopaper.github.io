import { BookOpen, FileText } from 'lucide-react';
import { useWorkspace } from '@/app/workspace';
import type { Paper } from '@/services/model';
import { readingProgress, savedPageCount } from './reading';

function currentPaper(paper: Paper | undefined, pages: number, page: number) {
  const total = pages || savedPageCount(paper);
  return { total, page: total ? Math.min(page, total) : page, percent: readingProgress(page, total) };
}

function Empty({ shortcut }: { shortcut: boolean }) {
  if (shortcut) {
    return <a className="v1-now-shortcut" href="#/library" aria-label="No paper open. Browse library">
      <span className="v1-now-shortcut-icon" aria-hidden="true"><BookOpen /></span>
      <span className="v1-now-shortcut-copy"><span className="v1-now-shortcut-label">Now reading</span><span className="v1-now-shortcut-title">No paper open</span></span>
      <span className="v1-now-ring" aria-hidden="true"><svg viewBox="0 0 24 24"><circle className="track" cx="12" cy="12" r="9" /><circle className="track" cx="12" cy="12" r="9" strokeDasharray="0 99" /></svg></span>
    </a>;
  }
  return <div className="v1-now-card" role="group" aria-label="Now reading">
    <p className="v1-now-head"><BookOpen aria-hidden="true" />Now reading</p>
    <p className="v1-now-empty">No paper open.<br /><a href="#/library">Browse library</a></p>
  </div>;
}

export function NowReadingCard({ paperId, className }: { paperId?: string; className?: string }) {
  const w = useWorkspace();
  const paper = w.library.papers.find(item => item.id === paperId);
  if (!paper) return <div className={className}><Empty shortcut={false} /></div>;
  const live = w.readerView?.id === paper.id ? w.readerView : null;
  const state = currentPaper(paper, live?.pages ?? 0, live?.page ?? paper.reading_progress.page);
  const title = paper.short_title || paper.title;
  return <a className={'v1-now-card ' + (className ?? '')} href={'#/reader/' + encodeURIComponent(paper.id)}
    aria-label={`Now reading: ${title}. Page ${state.page}${state.total ? ' of ' + state.total : ''}.`}
    onClick={event => { event.preventDefault(); w.open(paper.id); }}>
    <p className="v1-now-head"><BookOpen aria-hidden="true" />Now reading</p>
    <span className="v1-now-doc">
      <span className="v1-now-doc-icon" aria-hidden="true"><FileText /></span>
      <span className="v1-now-title" title={paper.title}>{title}</span>
    </span>
    <span className="v1-now-meta"><span>Page <strong>{state.page}</strong>{state.total ? ` / ${state.total}` : ''}</span><span>{state.percent}%</span></span>
    <span className="v1-progress" aria-hidden="true"><span style={{ width: state.percent + '%' }} /></span>
  </a>;
}

export function NowReadingShortcut({ paperId, className }: { paperId?: string; className?: string }) {
  const w = useWorkspace();
  const paper = w.library.papers.find(item => item.id === paperId);
  if (!paper) return <div className={className}><Empty shortcut /></div>;
  const live = w.readerView?.id === paper.id ? w.readerView : null;
  const state = currentPaper(paper, live?.pages ?? 0, live?.page ?? paper.reading_progress.page);
  const title = paper.short_title || paper.title;
  const radius = 9;
  const circumference = 2 * Math.PI * radius;
  return <a className={'v1-now-shortcut ' + (className ?? '')} href={'#/reader/' + encodeURIComponent(paper.id)}
    aria-label={`Now reading shortcut: ${title}. Page ${state.page}${state.total ? ' of ' + state.total : ''}.`}
    onClick={event => { event.preventDefault(); w.open(paper.id); }}>
    <span className="v1-now-shortcut-icon" aria-hidden="true"><BookOpen /></span>
    <span className="v1-now-shortcut-copy">
      <span className="v1-now-shortcut-label">Now reading</span>
      <span className="v1-now-shortcut-title" title={paper.title}>{title}</span>
    </span>
    <span className="v1-now-ring" aria-hidden="true" title={`${state.percent}% read`}>
      <svg viewBox="0 0 24 24">
        <circle className="track" cx="12" cy="12" r={radius} />
        <circle className="value" cx="12" cy="12" r={radius}
          strokeDasharray={`${circumference * state.percent / 100} ${circumference}`} />
      </svg>
    </span>
  </a>;
}
