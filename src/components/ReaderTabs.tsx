import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { cn } from '../lib/utils';
import type { DragEvent } from 'react';
import type { Paper } from '../services/model';

type ReaderTabsProps = {
  papers: Paper[];
  active?: string;
  label?: string;
  autoFocus?: boolean;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onDragStart?: (id: string, event: DragEvent<HTMLDivElement>) => void;
  onDragEnd?: () => void;
};

export default function ReaderTabs({ papers, active, label = 'Open papers', autoFocus = true, onSelect, onClose, onDragStart, onDragEnd }: ReaderTabsProps) {
  const refs = useRef(new Map<string, HTMLDivElement>());

  useEffect(() => {
    if (!active || !autoFocus) return;
    const frame = requestAnimationFrame(() => refs.current.get(active)?.focus({ preventScroll: true }));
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
      return <div key={paper.id} ref={element => {
        if (element) refs.current.set(paper.id, element);
        else refs.current.delete(paper.id);
      }} role="tab" aria-selected={selected} aria-label={title} tabIndex={selected ? 0 : -1}
        title={title}
        className={cn('reader-tab group', selected ? 'reader-tab-active' : 'reader-tab-inactive')}
        draggable={Boolean(onDragStart)}
        data-paper-id={paper.id}
        onDragStart={event => onDragStart?.(paper.id, event)}
        onDragEnd={() => onDragEnd?.()}
        onClick={() => onSelect(paper.id)}
        onAuxClick={event => {
          if (event.button !== 1) return;
          event.preventDefault();
          onClose(paper.id);
        }}
        onMouseDown={event => { if (event.button === 1) event.preventDefault(); }}
        onKeyDown={event => {
          if (event.key === 'ArrowLeft') { event.preventDefault(); move(paper.id, -1); }
          else if (event.key === 'ArrowRight') { event.preventDefault(); move(paper.id, 1); }
          else if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); onClose(paper.id); }
          else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(paper.id); }
        }}>
        <span className="min-w-0 flex-1 truncate">{title}</span>
        <button type="button" tabIndex={-1} aria-label={`Close ${title}`} title={`Close ${title}`}
          className="reader-tab-close" onClick={event => {
            event.stopPropagation();
            onClose(paper.id);
          }}>
          <X size={13} />
        </button>
      </div>;
    })}
  </div>;
}