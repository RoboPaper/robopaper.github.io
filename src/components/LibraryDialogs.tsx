import { FileText, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { messages, paperPatch, useWorkspace } from '../app/workspace';
import type { Dialog } from '../app/workspace';
import { categorySchema, now, statuses, tagSchema } from '../services/model';
import type { Status } from '../services/model';
import { ErrorText, Modal, statusLabel } from './Controls';
import { withinCategory } from './Explorer';
import { PaperDialog } from './PaperDialog';

export function LibraryDialog({ spec }: { spec: Dialog }) {
  const w = useWorkspace();
  const close = () => w.setDialog(null);
  if (spec.type === 'search') return <SearchDialog close={close} />;
  if (spec.type === 'add' || spec.type === 'edit') return <PaperDialog paper={spec.paper} close={close} />;
  return <Maintenance spec={spec} close={close} />;
}
function SearchDialog({ close }: { close: () => void }) {
  const w = useWorkspace();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const results = w.search(query).slice(0, 12);
  const jump = (id: string) => { w.open(id); close(); };
  return <Modal title="Search papers" onClose={close}>
    <label className="inline-search search-dialog-input"><Search size={17} /><input autoFocus type="search" value={query} placeholder="Search titles, authors, tags…" aria-label="Global search input"
      onChange={event => { setQuery(event.target.value); setActive(0); }} onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          setActive(i => Math.min(Math.max(0, i + (event.key === 'ArrowDown' ? 1 : -1)), Math.max(0, results.length - 1)));
        }
        if (event.key === 'Enter' && results[active]) jump(results[active].id);
      }} /></label>
    <div className="search-results" aria-label="Search results">{results.map((p, i) => <button className={active === i ? 'on' : ''} key={p.id} onClick={() => jump(p.id)} onMouseEnter={() => setActive(i)}>
      <FileText size={17} /><span><strong>{p.title}</strong><small>{p.authors.join(', ')}</small></span></button>)}
      {!results.length && <p className="muted">No matching papers.</p>}</div>
  </Modal>;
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
        });
        if (location.hash.startsWith('#/reader/')) location.hash = '/reader';
      } else if (spec.type === 'category') {
        await w.commit(action === 'remove' ? 'Deleted category' : 'Saved category', library => {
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
            if (category && JSON.stringify(current) !== JSON.stringify(category) && JSON.stringify(current) !== JSON.stringify(next)) throw new Error('This category changed. Refresh and retry.');
            library.categories = [...library.categories.filter(c => c.id !== next.id), next];
          }
          return { library };
        });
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
        });
        if (action !== 'save' && w.tag === tag?.id) w.setTag(action === 'merge' ? merge : '');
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
        });
      }
      close();
    } catch (e) { setError(messages(e)); }
  }

  const title = spec.type === 'delete' ? 'Delete paper' : spec.type === 'tags' ? 'Manage tags' :
    spec.type === 'batch' ? 'Batch edit' : category ? 'Edit category' : 'New category';
  const handle = (e: FormEvent) => {
    e.preventDefault();
    void perform(spec.type === 'delete' ? 'remove' : 'save');
  };
  const disabledParents = category ? withinCategory(categories, category.id) : new Set<string>();
  return <Modal title={title} onClose={close} busy={w.pending}>
    <form onSubmit={handle} className="form-stack">
      {spec.type === 'delete' && <><p>Remove <strong>{spec.paper?.title}</strong> from your library?</p>
        {spec.paper?.pdf.repository.toLowerCase() === w.client?.repository.toLowerCase() && <label className="check"><input type="checkbox" checked={deleteFiles} onChange={e => setDeleteFiles(e.target.checked)} /> Remove the PDF from the current branch</label>}</>}
      {spec.type === 'category' && <>
        <label>Name<input autoFocus value={name} onChange={e => setName(e.target.value)} required /></label>
        <label>Parent category<select value={parent} onChange={e => setParent(e.target.value)}><option value="">Library root</option>{categories.filter(c => !disabledParents.has(c.id)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Sort position<input type="number" min={0} value={order} onChange={e => setOrder(Number(e.target.value))} required /></label>
        {category && confirm && <><p>Remove this category? Assigned papers and their PDF files will be retained.</p>
          <label className="check"><input type="checkbox" checked={includeChildren} onChange={e => setIncludeChildren(e.target.checked)} /> Also remove child categories</label>
          {!includeChildren && <p className="muted">Child categories move to the parent folder.</p>}</>}
        {category && <button className="danger-text" type="button" disabled={w.pending} onClick={() => confirm ? void perform('remove') : setConfirm(true)}>{confirm ? 'Confirm category deletion' : 'Delete category'}</button>}
      </>}
      {spec.type === 'tags' && <>
        <label>Tag<select value={tagId} onChange={e => {
          const found = tags.find(t => t.id === e.target.value);
          setTagId(e.target.value); setName(found?.name ?? ''); setColor(found?.color ?? '#6f9e91'); setMerge(''); setConfirm(false);
        }}><option value="">Create a tag</option>{tags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <div className="form-grid"><label>Name<input value={name} onChange={e => setName(e.target.value)} required /></label><label>Color<input type="color" value={color} onChange={e => setColor(e.target.value)} /></label></div>
        {tag && <><label>Merge into<select value={merge} onChange={e => setMerge(e.target.value)}><option value="">Choose a destination</option>{tags.filter(t => t.id !== tagId).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <div className="row-actions"><button className="subtle" type="button" disabled={!merge || w.pending} onClick={() => {
            if (window.confirm('Merge this tag into the selected destination across all papers?')) void perform('merge');
          }}>Merge tags</button><button className="danger-text" type="button" disabled={w.pending} onClick={() => confirm ? void perform('remove') : setConfirm(true)}>{confirm ? 'Confirm tag deletion' : 'Delete tag'}</button></div></>}
      </>}
      {spec.type === 'batch' && <>
        <p>Apply changes to {spec.ids?.length} selected papers.</p>
        <label>Add category<select value={categoryId} onChange={e => setCategoryId(e.target.value)}><option value="">Keep current categories</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Add tag<select value={tagId} onChange={e => setTagId(e.target.value)}><option value="">Keep current tags</option>{tags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label>Reading status<select value={status} onChange={e => setStatus(e.target.value as Status)}><option value="">Keep current status</option>{statuses.map(s => <option key={s} value={s}>{statusLabel[s]}</option>)}</select></label>
      </>}
      <ErrorText error={error} />
      <div className="modal-actions"><span role="status">{w.pending && 'Saving to GitHub…'}</span><button type="button" className="subtle" disabled={w.pending} onClick={close}>Cancel</button><button className={spec.type === 'delete' ? 'danger' : 'primary'} disabled={w.pending}>{spec.type === 'delete' ? 'Delete paper' : 'Save changes'}</button></div>
    </form>
  </Modal>;
}
