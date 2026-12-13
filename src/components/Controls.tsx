import { Star, Search, CircleAlert, Check, ChevronsUpDown, X } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { useWorkspace, paperPatch } from '../app/workspace';
import type { Paper, Status, Tag } from '../services/model';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';

export const statusLabel: Record<Status, string> = { unread: 'Unread', reading: 'Reading', completed: 'Completed' };

export function Rating({ value, onChange, label }: { value: number; onChange?: (stars: number) => void; label?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  return <div className="flex w-fit items-center gap-0.5" role="group" aria-label={label ?? `Importance, ${value} of 5`} onMouseLeave={() => setHover(null)}>
    {[1, 2, 3, 4, 5].map(star => {
      const icon = <Star className={cn('size-3.5 text-muted-foreground/65', star <= (hover ?? value) && 'fill-amber-400/75 text-amber-600/90 dark:fill-amber-400/60 dark:text-amber-300/80')} />;
      return onChange
        ? <button type="button" className="rounded-sm p-0.5 focus-visible:outline-2 focus-visible:outline-ring" key={star} aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`} aria-pressed={star === value}
          onMouseEnter={() => setHover(star)} onBlur={() => setHover(null)} onClick={() => onChange(value === star ? 0 : star)}>{icon}</button>
        : <span className="p-0.5" key={star}>{icon}</span>;
    })}
  </div>;
}

export function PaperRating({ paper }: { paper: Paper }) {
  const w = useWorkspace();
  return <Rating value={paper.importance} onChange={w.client && !w.pending ? value => void w.quick('Updated importance', data => paperPatch(data, paper.id, { importance: value })) : undefined} />;
}

export function StatusPill({ status }: { status: Status }) {
  return <Badge variant={status === 'unread' ? 'outline' : 'secondary'}>{statusLabel[status]}</Badge>;
}

export function TagPill({ tag, onClick }: { tag: Tag; onClick?: () => void }) {
  const content = <><span className="size-1.5 shrink-0 rounded-full" style={{background:tag.color}} />{tag.name}</>;
  const style = 'max-w-full whitespace-normal break-normal [overflow-wrap:anywhere]';
  return onClick ? <Badge asChild variant="outline" className={cn(style,'hover:bg-muted')}>
    <button type="button" title={`Filter by ${tag.name}`} onClick={onClick}>{content}</button>
  </Badge> : <Badge variant="outline" className={style}>{content}</Badge>;
}

export function SearchButton({ label = 'Search papers', className }: { label?: string; className?: string }) {
  const w = useWorkspace();
  return <Button variant="outline" aria-label={label} aria-keyshortcuts="Meta+K Control+K"
    className={cn('global-search group relative h-8 min-w-0 w-full flex-1 justify-start bg-muted/25 text-sm font-normal text-muted-foreground shadow-none hover:bg-muted sm:w-40 sm:pe-12 md:flex-none lg:w-52 xl:w-64',className)}
    onClick={() => w.setDialog({type:'search'})}>
    <Search className="size-4" /><span className="truncate">{label}</span>
    <kbd aria-hidden="true" className="pointer-events-none absolute end-1 top-1 hidden h-5 items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[0.625rem] font-medium select-none group-hover:bg-muted sm:flex">
      {/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}
    </kbd>
  </Button>;
}

export function ErrorText({ error }: { error: string }) {
  return error && <div className="flex items-start gap-2 break-words rounded-md border border-destructive/30 px-3 py-2 text-sm text-destructive" role="alert">
    <CircleAlert className="mt-0.5 size-4 shrink-0" />{error}
  </div>;
}

export function Modal({ title, description, children, onClose, wide, busy }: {
  title: string; description?: string; children: ReactNode; onClose: () => void; wide?: boolean; busy?: boolean;
}) {
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent className={cn('max-h-[90dvh] overflow-y-auto',wide && 'sm:max-w-3xl')}
      showCloseButton={false} {...(!description ? {'aria-describedby':undefined} : {})}
      onEscapeKeyDown={event => { if (busy) event.preventDefault(); }}
      onInteractOutside={event => { if (busy) event.preventDefault(); }}>
      <DialogHeader className="pe-6"><DialogTitle>{title}</DialogTitle>{description && <DialogDescription>{description}</DialogDescription>}</DialogHeader>
      <Button variant="ghost" size="icon" className="absolute end-3 top-3 size-7" aria-label="Close dialog" disabled={busy} onClick={onClose}><X /></Button>
      {children}
    </DialogContent>
  </Dialog>;
}

type Option = { value: string; label: string; disabled?: boolean };
const emptyOption = '__rp_empty__';
export function Choice({ label, value, options, onChange, disabled, className }: {
  label: string; value: string; options: Option[]; onChange: (value: string) => void; disabled?: boolean; className?: string;
}) {
  return <Select value={value || emptyOption} onValueChange={value => onChange(value === emptyOption ? '' : value)} disabled={disabled}>
    <SelectTrigger aria-label={label} className={cn('w-full min-w-0',className)}><SelectValue /></SelectTrigger>
    <SelectContent className="pointer-events-auto z-[60]">{options.map(item => <SelectItem key={item.value} value={item.value || emptyOption} disabled={item.disabled}>{item.label}</SelectItem>)}</SelectContent>
  </Select>;
}

export function MultiChoice({ label, values, options, onChange, disabled }: {
  label: string; values: string[]; options: Option[]; onChange: (value: string[]) => void; disabled?: boolean;
}) {
  return <Popover>
    <PopoverTrigger asChild>
      <Button type="button" variant="outline" aria-label={label} className="w-full min-w-0 justify-between font-normal" disabled={disabled}>
        <span className="truncate">{values.length ? options.filter(option => values.includes(option.value)).map(option => option.label).join(', ') : `Select ${label.toLowerCase()}`}</span>
        <ChevronsUpDown className="opacity-50" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="start" className="pointer-events-auto z-[60] w-[max(12rem,var(--radix-popover-trigger-width))] p-0">
      <Command label={`Search ${label.toLowerCase()}`}>
        <CommandInput placeholder={`Search ${label.toLowerCase()}…`} />
        <CommandList><CommandEmpty>No matching options.</CommandEmpty>
          <CommandGroup>{options.map(option => {
            const selected = values.includes(option.value);
            return <CommandItem key={option.value} value={option.value} keywords={[option.label]} disabled={option.disabled}
              onSelect={() => onChange(selected ? values.filter(value => value !== option.value) : [...values,option.value])}>
              <Check className={selected ? 'opacity-100' : 'opacity-0'} />{option.label}
            </CommandItem>;
          })}</CommandGroup>
        </CommandList>
      </Command>
    </PopoverContent>
  </Popover>;
}
