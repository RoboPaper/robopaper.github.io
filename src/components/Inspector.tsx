import { BookOpen, ChevronRight, Clipboard, Download, ExternalLink, FileText, FolderInput, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { messages, paperPatch, useWorkspace } from '../app/workspace';
import { bibtex, download, statuses, tagSchema } from '../services/model';
import type { Paper } from '../services/model';
import { Choice, ErrorText, MultiChoice, PaperRating, SearchButton, StatusPill, TagPill, statusLabel } from './Controls';

import { Button } from './ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { ScrollArea } from './ui/scroll-area';
import { Separator } from './ui/separator';
import { Textarea } from './ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

function InspectorSection({ title, children }: { title:string; children:React.ReactNode }) {
  return <Collapsible className="group grid gap-2">
    <CollapsibleTrigger asChild><Button variant="ghost" size="sm" className="-mx-1 w-[calc(100%+.5rem)] justify-between px-1">{title}<ChevronRight className="transition-transform group-data-[state=open]:rotate-90" /></Button></CollapsibleTrigger>
    <CollapsibleContent className="grid gap-2">{children}</CollapsibleContent>
  </Collapsible>;
}

function date(value: string | null) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value)) : '—';
}

export type NoteDraft = { text: string; expected: Paper };

export default function Inspector({ paper, compact = false, onDetails, draft, onDraft }: { paper: Paper; compact?: boolean; onDetails?: () => void; draft?: NoteDraft; onDraft?: (draft: NoteDraft | null) => void }) {
  const w = useWorkspace();
  const [notes, setNotes] = useState(draft?.text ?? paper.notes ?? '');
  const expectedNotes = useRef(draft?.expected ?? paper);
  const [notesError, setNotesError] = useState('');
  const [tagName, setTagName] = useState('');
  const [moveOpen, setMoveOpen] = useState(false);
  const [moving, setMoving] = useState(paper.category_ids);
  const [tagOpen, setTagOpen] = useState(false);
  const [fetching, setFetching] = useState(false);
  const activeTags = w.library.tags.filter(t => paper.tag_ids.includes(t.id));
  const links = { paper: 'Paper page', arxiv: 'arXiv', project: 'Project', code: 'GitHub', doi: 'DOI' } as const;
  const tagOptions = w.library.tags.filter(t => !paper.tag_ids.includes(t.id));
  const disabled = !w.client || w.pending;
  const edit = () => w.setDialog({ type: 'edit', paper });
  const noteValue = notes === (expectedNotes.current.notes ?? '') ? paper.notes ?? '' : notes;

  return <aside className={compact ? "inspector-compact" : "flex h-full min-h-0 min-w-0 flex-col bg-background"} aria-label="Paper inspector">
    {!compact && <div className="border-b p-3"><SearchButton className="w-full sm:pe-10" /></div>}
    <ScrollArea className="min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]>div]:!block">
      <div className={compact ? "inspector-fields" : "grid gap-3 p-3 lg:p-4"}>
        {compact && <div className="inspector-heading"><h2 title={paper.title}>{paper.short_title || paper.title}</h2><Button variant="ghost" size="sm" onClick={onDetails}>Details</Button></div>}
        {!compact && <>
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">Paper information</p>
          {w.client && <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" className="size-7" aria-label="Edit paper" disabled={disabled} onClick={edit}><Pencil /></Button></TooltipTrigger><TooltipContent>Edit paper</TooltipContent></Tooltip>}
        </div>
        <div className="space-y-2 break-words">
          <h1 className="text-lg leading-tight font-semibold tracking-tight">{paper.short_title || paper.title}</h1>
          {paper.short_title && paper.short_title !== paper.title && <p className="text-sm text-muted-foreground">{paper.title}</p>}
          {paper.authors.length > 0 && <p className="text-sm text-muted-foreground">{paper.authors.join(', ')}</p>}
          <p className="flex items-start gap-2 text-xs text-muted-foreground"><BookOpen className="size-4 shrink-0" />{[paper.year,paper.venue].filter(Boolean).join(' · ') || 'Publication details unavailable'}</p>
        </div>
        <Separator />
        </>}
        <dl className="grid gap-2 text-sm [&>div]:grid [&>div]:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] [&>div]:items-center [&>div]:gap-1 [&_dt]:text-muted-foreground [&_dd]:break-words">
          <div><dt>Importance</dt><dd><PaperRating paper={paper} /></dd></div>
          <div><dt>Status</dt><dd>{w.client ? <Choice label="Change reading status" className="h-8 text-xs" value={paper.status} disabled={disabled}
            options={statuses.map(value => ({value,label:statusLabel[value]}))} onChange={value => {
              void w.quick('Updated reading status',library => paperPatch(library,paper.id,{status:value as Paper['status']}));
            }} /> : <StatusPill status={paper.status} />}</dd></div>
          <div><dt>Collection</dt><dd><Button variant="ghost" size="sm" className="inspector-collection" aria-label="Edit collections" aria-expanded={moveOpen} disabled={disabled}
            onClick={() => { setMoving(paper.category_ids); setMoveOpen(!moveOpen); }}>{paper.category_ids.map(id => w.library.categories.find(c => c.id === id)?.name).filter(Boolean).join(', ') || 'Unassigned'}</Button></dd></div>
          {moveOpen && <div className="inspector-collection-form"><form className="grid gap-2" onSubmit={event => {
            event.preventDefault();
            void w.commit('Updated collections',data => paperPatch(data,paper.id,{category_ids:moving},paper)).then(() => setMoveOpen(false)).catch(error => w.notify(messages(error),true));
          }}><MultiChoice label="Collections" values={moving} options={w.library.categories.map(c => ({value:c.id,label:(c.parent_id ? '↳ ' : '')+c.name}))} onChange={setMoving} /><Button variant="outline" size="sm" disabled={disabled}>Save collections</Button></form></div>}
          {!compact && paper.arxiv_id && <div><dt>arXiv ID</dt><dd>{paper.arxiv_id}{paper.arxiv_version ? 'v'+paper.arxiv_version : ''}</dd></div>}
          {!compact && paper.doi && <div><dt>DOI</dt><dd>{paper.doi}</dd></div>}
          <div><dt>Date added</dt><dd>{date(paper.created_at)}</dd></div>
          <div><dt>Last read</dt><dd>{date(paper.last_read_at)}</dd></div>
        </dl>
        {!compact && Object.values(paper.links).some(Boolean) && <><Separator /><section className="space-y-1">
          <h2 className="text-sm font-medium">Links</h2>
          <div className="flex flex-wrap">{Object.entries(paper.links).filter(([,value]) => value).map(([key,url]) =>
            <Button asChild variant="link" size="sm" className="h-7 px-1" key={key}>
              <a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink />{links[key as keyof typeof links]}</a>
            </Button>)}</div>
        </section></>}
        <Separator />
        <section className="space-y-2">
          <div className="flex items-center justify-between"><h2 className="text-sm font-medium">Tags</h2>
            {w.client && <Button variant="ghost" size="icon" className="size-7" aria-label="Add tag" aria-expanded={tagOpen} disabled={disabled} onClick={() => setTagOpen(!tagOpen)}><Plus /></Button>}</div>
          <div className="flex flex-wrap gap-1">{activeTags.map(tag => <div className="flex min-w-0 items-center" key={tag.id}>
            <TagPill tag={tag} onClick={() => {w.setScope('all'); w.setTag(tag.id); location.hash='/';}} />
            {w.client && <Button variant="ghost" size="icon" className="size-5" aria-label={`Remove tag ${tag.name}`} onClick={() => void w.quick('Removed tag',library => {
              const current = library.papers.find(p => p.id === paper.id);
              return paperPatch(library,paper.id,{tag_ids:current?.tag_ids.filter(id => id !== tag.id)});
            })} disabled={disabled}><X className="size-3" /></Button>}
          </div>)}</div>
          {!activeTags.length && <p className="text-xs text-muted-foreground">No tags assigned.</p>}
          {tagOpen && <form className="flex min-w-0 gap-1" onSubmit={event => {
            event.preventDefault();
            const name = tagName.trim();
            if (!name) return;
            void w.commit('Assigned tag',library => {
              const current = library.papers.find(p => p.id === paper.id);
              if (!current) throw new Error('Paper no longer exists.');
              const found = library.tags.find(t => t.name.toLowerCase() === name.toLowerCase());
              const tag = found ?? tagSchema.parse({id:crypto.randomUUID(),name,color:'#6f9e91'});
              if (!found) library.tags.push(tag);
              return paperPatch(library,paper.id,{tag_ids:[...new Set([...current.tag_ids,tag.id])]});
            }).then(() => {setTagName(''); setTagOpen(false);}).catch(error => w.notify(messages(error),true));
          }}>
            <Input className="min-w-0" aria-label="Tag name" placeholder="Find or create tag…" list="available-tags" value={tagName} onChange={event => setTagName(event.target.value)} />
            <datalist id="available-tags">{tagOptions.map(tag => <option key={tag.id} value={tag.name} />)}</datalist>
            <Button variant="outline" disabled={disabled || !tagName.trim()}>Add</Button>
          </form>}
        </section>
        <Separator />
        {!compact && <>
        {paper.abstract && <InspectorSection title="Abstract"><p className="text-sm break-words text-muted-foreground">{paper.abstract}</p></InspectorSection>}
        <InspectorSection title="Notes">
          <Label className="grid gap-2">Markdown source<Textarea placeholder="Write a reading note…" value={noteValue} readOnly={!w.client}
            onChange={event => {if (notes === (expectedNotes.current.notes ?? '')) expectedNotes.current=paper; setNotes(event.target.value); onDraft?.({text:event.target.value, expected:expectedNotes.current});}} rows={6} maxLength={100000} /></Label>
          <ErrorText error={notesError} />
          {w.client && <Button variant="outline" size="sm" className="w-fit" disabled={disabled || noteValue === (paper.notes ?? '')} onClick={() => {
            setNotesError('');
            void w.commit('Saved notes',data => paperPatch(data,paper.id,{notes:noteValue},expectedNotes.current)).then(() => {
              expectedNotes.current={...paper,notes:noteValue}; setNotes(noteValue); onDraft?.(null);
            }).catch(error => setNotesError(messages(error)));
          }}>Save notes</Button>}
        </InspectorSection>
        <Separator />
        <section className="grid">
          <h2 className="pb-1 text-sm font-medium">Actions</h2>
          {w.client && <><Button variant="ghost" size="sm" className="justify-start" disabled={disabled} onClick={edit}><Pencil />Edit paper</Button>
            <Button variant="ghost" size="sm" className="justify-start" disabled={disabled}
              onClick={() => w.setDialog({type:'move',paper})}><FolderInput />Move paper</Button></>}
          <Button variant="ghost" size="sm" className="justify-start" onClick={() => void navigator.clipboard.writeText(bibtex(paper)).then(() => w.notify('BibTeX copied')).catch(error => w.notify(messages(error),true))}><Clipboard />Copy BibTeX</Button>
          <Button variant="ghost" size="sm" className="justify-start" disabled={fetching} onClick={() => {
            setFetching(true);
            void w.pdf(paper).then(bytes => download(new Blob([bytes.slice().buffer],{type:'application/pdf'}),(paper.short_title || paper.title)+'.pdf')).catch(error => w.notify(messages(error),true)).finally(() => setFetching(false));
          }}><Download />{fetching ? 'Loading PDF…' : 'Download PDF'}</Button>
          {w.client && <Button variant="ghost" size="sm" className="justify-start text-destructive" disabled={disabled} onClick={() => w.setDialog({type:'delete',paper})}><Trash2 />Delete paper</Button>}
        </section>
        <p className="flex items-start gap-2 text-xs break-all text-muted-foreground"><FileText className="size-4 shrink-0" />{paper.pdf.path}</p>
        </>}
      </div>
    </ScrollArea>
  </aside>;
}
