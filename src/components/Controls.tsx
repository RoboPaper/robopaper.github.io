import { Star, Search, CircleAlert, X } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogTitle } from './ui/dialog';
import { useWorkspace, paperPatch } from '../app/workspace';
import type { Paper, Status, Tag } from '../services/model';

export const statusLabel: Record<Status, string> = { unread: 'Unread', reading: 'Reading', completed: 'Completed' };

export function Rating({ value, onChange, label }: { value: number; onChange?: (stars: number) => void; label?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  return <div className="rating" role="group" aria-label={label ?? `Importance, ${value} of 5`} onMouseLeave={() => setHover(null)}>
    {[1, 2, 3, 4, 5].map(star => onChange
      ? <button type="button" className={star <= (hover ?? value) ? 'lit' : ''} key={star} aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`} aria-pressed={star === value}
        onMouseEnter={() => setHover(star)} onBlur={() => setHover(null)} onClick={() => onChange(value === star ? 0 : star)}><Star size={15} /></button>
      : <Star className={star <= value ? 'lit' : ''} size={15} key={star} />)}
  </div>;
}
export function PaperRating({ paper }: { paper: Paper }) {
  const w = useWorkspace();
  return <Rating value={paper.importance} onChange={w.client && !w.pending ? value => void w.quick('Updated importance', data => paperPatch(data, paper.id, { importance: value })) : undefined} />;
}
export function StatusPill({ status }: { status: Status }) {
  return <span className={`status ${status}`}><i />{statusLabel[status]}</span>;
}
export function TagPill({ tag, onClick }: { tag: Tag; onClick?: () => void }) {
  return onClick
    ? <button className="tag" onClick={onClick} title={`Filter by ${tag.name}`}><i style={{ background: tag.color }} />{tag.name}</button>
    : <span className="tag"><i style={{ background: tag.color }} />{tag.name}</span>;
}
export function SearchButton({ label = 'Search papers' }: { label?: string }) {
  const w = useWorkspace();
  return <button className="search-button" onClick={() => w.setDialog({ type: 'search' })}>
    <Search size={16} /><span>{label}</span><kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
  </button>;
}
export function ErrorText({ error }: { error: string }) {
  return error && <div className="error-text" role="alert"><CircleAlert size={16} />{error}</div>;
}
export function Modal({ title, children, onClose, wide, busy }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean; busy?: boolean }) {
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent className={wide ? 'modal wide' : 'modal'} showCloseButton={false} aria-describedby={undefined}
      onEscapeKeyDown={event => { if (busy) event.preventDefault(); }}
      onInteractOutside={event => { if (busy) event.preventDefault(); }}>
      <div className="modal-inner">
        <header><DialogTitle>{title}</DialogTitle><button className="icon-button" aria-label="Close dialog" disabled={busy} onClick={onClose}><X size={19} /></button></header>
        {children}
      </div>
    </DialogContent>
  </Dialog>;
}
