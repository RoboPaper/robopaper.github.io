import { FileText } from 'lucide-react';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { messages, paperPatch, useWorkspace } from '../app/workspace';
import type { Dialog } from '../app/workspace';
import { categorySchema, now, statuses, tagSchema } from '../services/model';
import type { Status } from '../services/model';
import { Choice, ErrorText, Modal, MultiChoice, statusLabel } from './Controls';
import { withinCategory } from './Explorer';
import { PaperDialog } from './PaperDialog';
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './ui/alert-dialog';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { DialogFooter } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';

export function LibraryDialog({ spec }: { spec: Dialog }) {
  const w = useWorkspace();
  const close = () => w.setDialog(null);
  if (spec.type === 'search') return <SearchDialog close={close} />;
  if (spec.type === 'add' || spec.type === 'edit') return <PaperDialog paper={spec.paper} close={close} initialMode={spec.mode ?? (spec.type === 'add' ? 'arxiv' : 'upload')} />;
  return <Maintenance spec={spec} close={close} />;
}
function SearchDialog({ close }: { close: () => void }) {
  const w = useWorkspace();
  const [query, setQuery] = useState('');
  const results = w.search(query).slice(0, 16);
  return <CommandDialog title="Search papers" description="Search the research library by title, author, tag or identifier."
    open onOpenChange={open => {if (!open) close();}} showCloseButton={false} shouldFilter={false}>
    <CommandInput autoFocus value={query} placeholder="Titles, authors, tags, arXiv ID or DOI…" onValueChange={setQuery} />
    <CommandList>
      <CommandEmpty>No matching papers.</CommandEmpty>
      <CommandGroup heading={query ? 'Papers' : 'Recent papers'}>
        {results.map(p => <CommandItem value={p.id} key={p.id} onSelect={() => {w.open(p.id); close();}}>
          <FileText /><span className="min-w-0"><span className="block truncate font-medium">{p.title}</span>
            <span className="block truncate text-xs text-muted-foreground">{p.authors.join(', ')}</span></span>
        </CommandItem>)}
      </CommandGroup>
    </CommandList>
  </CommandDialog>;
}

function Maintenance({ spec, close }: { spec: Dialog; close: () => void }) {
  const w = useWorkspace();
  const { categories, tags } = w.library;
  const category = categories.find(c => c.id === spec.category);
  const [parent, setParent] = useState(category?.parent_id ?? (spec.category?.startsWith('parent:') ? spec.category.slice(7) : ''));
  const [tagId, setTagId] = useState('');
  const tag = tags.find(t => t.id === tagId);
  const [name, setName] = useState(category?.name ?? '');
  const [order, setOrder] = useState(category?.order ?? categories.filter(c => c.parent_id === (parent || null)).length);
  const [color, setColor] = useState('#6f9e91');
  const [merge, setMerge] = useState('');
  const [status, setStatus] = useState<Status | ''>('');
  const [categoryId, setCategoryId] = useState('');
  const [assignments, setAssignments] = useState(spec.type === 'move' ? spec.paper?.category_ids ?? [] : spec.paper?.tag_ids ?? []);
  const [deleteFiles, setDeleteFiles] = useState(true);
  const [includeChildren, setIncludeChildren] = useState(false);
  const [error, setError] = useState('');
  const savedId = useRef(crypto.randomUUID());
  const [confirm, setConfirm] = useState(false);

  async function perform(action: 'save' | 'remove' | 'merge') {
    if (!w.client || w.pending) return;
    setError('');
    try {
      if (spec.type === 'delete' && spec.paper) {
        const p = spec.paper;
        const repo = w.client.repository;
        await w.commit('Deleted paper', library => {
          const current = library.papers.find(item => item.id === p.id);
          if (!current) return { library };
          if (current.pdf.sha256 !== p.pdf.sha256) throw new Error('The PDF changed on another device. Review the latest record before deleting.');
          library.papers = library.papers.filter(item => item.id !== p.id);
          return { library, files: deleteFiles && current.pdf.repository.toLowerCase() === repo.toLowerCase() ? [{ path: current.pdf.path, data: null }] : [] };
        }, 'Deleting paper and PDF…');
        if (location.hash.startsWith('#/reader/')) location.hash = '/reader';
      } else if (spec.type === 'category') {
        await w.commit(action === 'remove' ? 'Deleted collection' : 'Saved collection', library => {
          if (action === 'remove' && category) {
            const current = library.categories.find(c => c.id === category.id);
            if (!current) return { library };
            const gone = includeChildren ? withinCategory(library.categories, current.id) : new Set([current.id]);
            library.categories = library.categories.filter(c => !gone.has(c.id)).map(c => c.parent_id === current.id ? { ...c, parent_id: current.parent_id } : c);
            for (const p of library.papers) if (p.category_ids.some(id => gone.has(id))) {
              p.category_ids = p.category_ids.filter(id => !gone.has(id));
              p.updated_at = now();
            }
          } else {
            const next = categorySchema.parse({ id: category?.id ?? savedId.current, name, order, parent_id: parent || null });
            const current = library.categories.find(c => c.id === next.id);
            if (category && JSON.stringify(current) !== JSON.stringify(category) && JSON.stringify(current) !== JSON.stringify(next)) throw new Error('This collection changed. Refresh and retry.');
            library.categories = [...library.categories.filter(c => c.id !== next.id), next];
          }
          return { library };
        }, action === 'remove' ? 'Deleting collection and syncing PDF folders…' : 'Saving collection and syncing PDF folders…');
        if (action === 'remove' && w.scope.startsWith('category:')) w.setScope('all');
      } else if (spec.type === 'tags') {
        await w.commit(action === 'merge' ? 'Merged tags' : action === 'remove' ? 'Deleted tag' : 'Saved tag', library => {
          if (tag && action !== 'save') {
            if (action === 'merge' && (!merge || !library.tags.some(t => t.id === merge))) throw new Error('Select a valid destination tag.');
            for (const p of library.papers) if (p.tag_ids.includes(tag.id)) {
              p.tag_ids = [...new Set(p.tag_ids.flatMap(id => id === tag.id ? action === 'merge' ? [merge] : [] : [id]))];
              p.updated_at = now();
            }
            library.tags = library.tags.filter(t => t.id !== tag.id);
          } else {
            const next = tagSchema.parse({ id: tag?.id ?? savedId.current, name, color });
            const current = library.tags.find(t => t.id === next.id);
            if (tag && JSON.stringify(current) !== JSON.stringify(tag) && JSON.stringify(current) !== JSON.stringify(next)) throw new Error('This tag changed. Refresh and retry.');
            library.tags = [...library.tags.filter(t => t.id !== next.id), next];
          }
          return { library };
        }, 'Updating tags…');
        if (action !== 'save' && w.tag === tag?.id) w.setTag(action === 'merge' ? merge : '');
      } else if ((spec.type === 'move' || spec.type === 'paper-tags') && spec.paper) {
        const paper = spec.paper;
        await w.commit(spec.type === 'move' ? 'Moved paper' : 'Updated paper tags', library =>
          paperPatch(library,paper.id,spec.type === 'move' ? {category_ids:assignments} : {tag_ids:assignments},paper), spec.type === 'move' ? 'Moving paper and syncing PDF folder…' : 'Updating paper tags…');
      } else if (spec.type === 'batch') {
        await w.commit('Updated selected papers', library => {
          for (const p of library.papers) if (spec.ids?.includes(p.id)) {
            paperPatch(library, p.id, {
              category_ids: categoryId ? [...new Set([...p.category_ids, categoryId])] : p.category_ids,
              tag_ids: tagId ? [...new Set([...p.tag_ids, tagId])] : p.tag_ids,
              status: status || p.status,
            });
          }
          return { library };
        }, 'Updating selected papers…');
      }
      close();
    } catch (e) { setError(messages(e)); }
  }

  const title = spec.type === 'tags' ? 'Manage tags' : spec.type === 'batch' ? 'Batch edit' :
    spec.type === 'move' ? 'Move to collection' : spec.type === 'paper-tags' ? 'Manage paper tags' : category ? 'Edit collection' : 'New collection';
  const handle = (event: FormEvent) => {
    event.preventDefault();
    void perform(spec.type === 'delete' ? 'remove' : 'save');
  };
  const disabledParents = category ? withinCategory(categories,category.id) : new Set<string>();
  const categoryOptions = categories.map(c => ({value:c.id,label:(c.parent_id ? '↳ ' : '')+c.name}));
  const tagOptions = tags.map(t => ({value:t.id,label:t.name}));
  if (spec.type === 'delete') return <AlertDialog open onOpenChange={open => {if (!open && !w.pending) close();}}>
    <AlertDialogContent onEscapeKeyDown={event => {if (w.pending) event.preventDefault();}}>
      <AlertDialogHeader>
        <AlertDialogTitle>Delete paper</AlertDialogTitle>
        <AlertDialogDescription>Remove {spec.paper?.title} from your library?</AlertDialogDescription>
      </AlertDialogHeader>
      <form onSubmit={handle} className="space-y-4">
        {spec.paper?.pdf.repository.toLowerCase() === w.client?.repository.toLowerCase() && <Label>
          <Checkbox checked={deleteFiles} disabled={w.pending} onCheckedChange={checked => setDeleteFiles(checked === true)} /> Remove the PDF from the current branch
        </Label>}
        <ErrorText error={error} />
        <AlertDialogFooter>
          <Button type="button" variant="outline" disabled={w.pending} onClick={close}>Cancel</Button>
          <Button type="submit" variant="destructive" disabled={w.pending}>{w.pending ? 'Deleting…' : 'Delete paper'}</Button>
        </AlertDialogFooter>
      </form>
    </AlertDialogContent>
  </AlertDialog>;
  return <Modal title={title} onClose={close} busy={w.pending}>
    <form onSubmit={handle} className="space-y-4">
      {spec.type === 'category' && <>
        <Label className="grid gap-2">Name<Input autoFocus value={name} onChange={e => setName(e.target.value)} required /></Label>
        <Label className="grid gap-2">Parent collection<Choice label="Parent collection" value={parent} onChange={setParent}
          options={[{value:'',label:'Library root'},...categoryOptions.filter(c => !disabledParents.has(c.value))]} /></Label>
        <Label className="grid gap-2">Sort position<Input type="number" min={0} value={order} onChange={e => setOrder(Number(e.target.value))} required /></Label>
        {category && confirm && <><p className="text-sm">Remove this collection? Assigned papers and their PDF files will be retained.</p>
          <Label><Checkbox checked={includeChildren} onCheckedChange={checked => setIncludeChildren(checked === true)} /> Also remove child collections</Label>
          {!includeChildren && <p className="text-sm text-muted-foreground">Child collections move to the parent folder.</p>}</>}
        {category && <Button variant={confirm ? 'destructive' : 'ghost'} className={confirm ? undefined : 'text-destructive'} type="button" disabled={w.pending}
          onClick={() => confirm ? void perform('remove') : setConfirm(true)}>{confirm ? 'Confirm collection deletion' : 'Delete collection'}</Button>}
      </>}
      {spec.type === 'tags' && <>
        <Label className="grid gap-2">Tag<Choice label="Tag" value={tagId} options={[{value:'',label:'Create a tag'},...tagOptions]} onChange={value => {
          const found = tags.find(t => t.id === value);
          setTagId(value); setName(found?.name ?? ''); setColor(found?.color ?? '#6f9e91'); setMerge(''); setConfirm(false);
        }} /></Label>
        <div className="grid grid-cols-2 gap-4">
          <Label className="grid gap-2">Name<Input value={name} onChange={e => setName(e.target.value)} required /></Label>
          <Label className="grid gap-2">Color<Input type="color" className="w-20 p-1" value={color} onChange={e => setColor(e.target.value)} /></Label>
        </div>
        {tag && <>
          <Label className="grid gap-2">Merge into<Choice label="Merge into" value={merge} onChange={setMerge}
            options={[{value:'',label:'Choose a destination'},...tagOptions.filter(t => t.value !== tagId)]} /></Label>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" type="button" disabled={!merge || w.pending} onClick={() => {
              if (window.confirm('Merge this tag into the selected destination across all papers?')) void perform('merge');
            }}>Merge tags</Button>
            <Button variant={confirm ? 'destructive' : 'ghost'} className={confirm ? undefined : 'text-destructive'} type="button" disabled={w.pending}
              onClick={() => confirm ? void perform('remove') : setConfirm(true)}>{confirm ? 'Confirm tag deletion' : 'Delete tag'}</Button>
          </div>
        </>}
      </>}
      {(spec.type === 'move' || spec.type === 'paper-tags') && <div className="space-y-2">
        <p className="text-sm text-muted-foreground">{spec.paper?.title}</p>
        <MultiChoice label={spec.type === 'move' ? 'Collections' : 'Tags'} values={assignments}
          options={spec.type === 'move' ? categoryOptions : tagOptions} onChange={setAssignments} />
      </div>}
      {spec.type === 'batch' && <>
        <p className="text-sm text-muted-foreground">Apply changes to {spec.ids?.length} selected papers.</p>
        <Label className="grid gap-2">Add collection<Choice label="Add collection" value={categoryId} onChange={setCategoryId}
          options={[{value:'',label:'Keep current collections'},...categoryOptions]} /></Label>
        <Label className="grid gap-2">Add tag<Choice label="Add tag" value={tagId} onChange={setTagId}
          options={[{value:'',label:'Keep current tags'},...tagOptions]} /></Label>
        <Label className="grid gap-2">Reading status<Choice label="Reading status" value={status} onChange={value => setStatus(value as Status|'')}
          options={[{value:'',label:'Keep current status'},...statuses.map(value => ({value,label:statusLabel[value]}))]} /></Label>
      </>}
      <ErrorText error={error} />
      <DialogFooter>
        <span className="me-auto text-sm text-muted-foreground" role="status">{w.pending && 'Saving to GitHub…'}</span>
        <Button type="button" variant="outline" disabled={w.pending} onClick={close}>Cancel</Button>
        <Button type="submit" disabled={w.pending}>Save changes</Button>
      </DialogFooter>
    </form>
  </Modal>;
}
