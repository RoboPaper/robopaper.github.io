import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { cn } from '../lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import type { DragEvent } from 'react';
import type { Paper } from '../services/model';

type ReaderTabsProps = {
  papers: Paper[];
  active?: string;
  label?: string;
  idPrefix?: string;
  panelId?: string;
  autoFocus?: boolean;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onDragStart?: (id: string, event: DragEvent<HTMLDivElement>) => void;
  onDragEnd?: () => void;
};

export default function ReaderTabs({ papers, active, label = 'Open papers', idPrefix = 'reader', panelId = 'reader-panel', autoFocus = true, onSelect, onClose, onDragStart, onDragEnd }: ReaderTabsProps) {
  const refs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (!active) return;
    const tab = refs.current.get(active);
    if (!tab) return;
    tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (!autoFocus) return;
    const frame = requestAnimationFrame(() => tab.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [active, autoFocus]);

  function move(id: string, direction: -1 | 1) {
    const index = papers.findIndex(paper => paper.id === id);
    const next = papers[index + direction];
    if (next) onSelect(next.id);
  }

  return <div className="reader-tabs" role="tablist" aria-label={label}>
    {papers.map(paper => {
      const selected = paper.id === active;
      const title = paper.short_title || paper.title;
      const tabId = `${idPrefix}-tab-${paper.id}`;
      return <div key={paper.id} role="presentation" data-paper-id={paper.id}
        className={cn('reader-tab group', selected ? 'reader-tab-active' : 'reader-tab-inactive')}
        draggable={Boolean(onDragStart)}
        onDragStart={event => {
          if ((event.target as HTMLElement).closest('.reader-tab-close')) { event.preventDefault(); return; }
          onDragStart?.(paper.id, event);
        }}
        onDragEnd={() => onDragEnd?.()}
        onAuxClick={event => {
          if (event.button !== 1) return;
          event.preventDefault();
          onClose(paper.id);
        }}
        onMouseDown={event => { if (event.button === 1) event.preventDefault(); }}>
        <button ref={element => {
          if (element) refs.current.set(paper.id, element);
          else refs.current.delete(paper.id);
        }} type="button" role="tab" id={tabId} aria-controls={panelId} aria-selected={selected} aria-label={title} tabIndex={selected ? 0 : -1}
          title={title}
          className="reader-tab-select"
          onClick={() => onSelect(paper.id)}
          onKeyDown={event => {
            if (event.key === 'ArrowLeft') { event.preventDefault(); move(paper.id, -1); }
            else if (event.key === 'ArrowRight') { event.preventDefault(); move(paper.id, 1); }
            else if (event.key === 'Home') { event.preventDefault(); if (papers[0]) onSelect(papers[0].id); }
            else if (event.key === 'End') { event.preventDefault(); if (papers.at(-1)) onSelect(papers.at(-1)!.id); }
            else if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); onClose(paper.id); }
            else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(paper.id); }
          }}>
          <span className="min-w-0 flex-1 truncate">{title}</span>
        </button>
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" tabIndex={0} aria-label={`Close ${title}`}
              className="reader-tab-close" onClick={event => {
                event.stopPropagation();
                onClose(paper.id);
              }}>
              <X size={14} aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent>Close {title}</TooltipContent>
        </Tooltip>
      </div>;
    })}
  </div>;
}
