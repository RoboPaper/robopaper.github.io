import { BookOpen, Clipboard, Download, ExternalLink, FileText, FolderInput, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { messages, paperPatch, useWorkspace } from '../app/workspace';
import { bibtex, download, statuses, tagSchema } from '../services/model';
import type { Paper } from '../services/model';
import { ErrorText, PaperRating, SearchButton, StatusPill, TagPill, statusLabel } from './Controls';

function date(value: string | null) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value)) : '—';
}

export default function Inspector({ paper }: { paper: Paper }) {
  const w = useWorkspace();
  const [notes, setNotes] = useState(paper.notes ?? '');
  const expectedNotes = useRef(paper);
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

  return <aside className="inspector" aria-label="Paper inspector">
    <div className="inspector-search"><SearchButton /></div>
    <div className="inspector-scroll">
      <div className="inspector-top"><span className="eyebrow">Paper information</span><button className="icon-button" aria-label="Edit paper" disabled={disabled} onClick={edit}><Pencil size={16} /></button></div>
      <h1>{paper.short_title || paper.title}</h1>
      {paper.short_title && paper.short_title !== paper.title && <p className="full-title">{paper.title}</p>}
      {paper.authors.length > 0 && <p className="authors">{paper.authors.join(', ')}</p>}
      <div className="inspector-meta"><span><BookOpen size={14} />{[paper.year, paper.venue].filter(Boolean).join(' · ') || 'Publication details unavailable'}</span></div>
      <dl className="paper-details">
        <div><dt>Importance</dt><dd><PaperRating paper={paper} /></dd></div>
        <div><dt>Reading status</dt><dd>{w.client ? <select value={paper.status} disabled={disabled} aria-label="Change reading status" onChange={e => {
          const value = e.target.value as Paper['status'];
          void w.quick('Updated reading status', library => paperPatch(library, paper.id, { status: value }));
        }}>{statuses.map(s => <option key={s} value={s}>{statusLabel[s]}</option>)}</select> : <StatusPill status={paper.status} />}</dd></div>
        <div><dt>Categories</dt><dd>{paper.category_ids.map(id => w.library.categories.find(c => c.id === id)?.name).filter(Boolean).join(', ') || 'Inbox'}</dd></div>
        {paper.arxiv_id && <div><dt>arXiv ID</dt><dd>{paper.arxiv_id}{paper.arxiv_version ? 'v' + paper.arxiv_version : ''}</dd></div>}
        {paper.doi && <div><dt>DOI</dt><dd>{paper.doi}</dd></div>}
        <div><dt>Added</dt><dd>{date(paper.created_at)}</dd></div>
        <div><dt>Last read</dt><dd>{date(paper.last_read_at)}</dd></div>
      </dl>
      {paper.abstract && <details className="inspect-section"><summary>Abstract</summary><p>{paper.abstract}</p></details>}
      {Object.values(paper.links).some(Boolean) && <section className="inspect-section"><h2>Links</h2><div className="link-list">
        {Object.entries(paper.links).filter(([,value]) => value).map(([key, url]) => <a href={url} target="_blank" rel="noopener noreferrer" key={key}><ExternalLink size={13} />{links[key as keyof typeof links]}</a>)}
      </div></section>}
      <section className="inspect-section"><div className="inspect-heading"><h2>Tags</h2>{w.client && <button className="icon-button" aria-label="Add tag" disabled={disabled} onClick={() => setTagOpen(!tagOpen)}><Plus size={16} /></button>}</div>
        <div className="tag-list">{activeTags.map(tag => <div className="editable-tag" key={tag.id}>
          <TagPill tag={tag} onClick={() => { w.setScope('all'); w.setTag(tag.id); location.hash = '/'; }} />
          {w.client && <button aria-label={`Remove tag ${tag.name}`} onClick={() => void w.quick('Removed tag', library => {
            const p = library.papers.find(item => item.id === paper.id);
            return paperPatch(library, paper.id, { tag_ids: p?.tag_ids.filter(id => id !== tag.id) });
          })} disabled={disabled}><X size={12} /></button>}
        </div>)}</div>
        {!activeTags.length && <p className="muted">No tags assigned.</p>}
        {tagOpen && <form className="inline-entry" onSubmit={event => {
          event.preventDefault();
          const name = tagName.trim();
          if (!name) return;
          void w.commit('Assigned tag', library => {
            const current = library.papers.find(p => p.id === paper.id);
            if (!current) throw new Error('Paper no longer exists.');
            const found = library.tags.find(t => t.name.toLowerCase() === name.toLowerCase());
            const tag = found ?? tagSchema.parse({ id: crypto.randomUUID(), name, color: '#6f9e91' });
            if (!found) library.tags.push(tag);
            return paperPatch(library, paper.id, { tag_ids: [...new Set([...current.tag_ids, tag.id])] });
          }).then(() => { setTagName(''); setTagOpen(false); }).catch(error => w.notify(messages(error), true));
        }}><input aria-label="Tag name" placeholder="Find or create tag…" list="available-tags" value={tagName} onChange={event => setTagName(event.target.value)} /><datalist id="available-tags">{tagOptions.map(t => <option key={t.id} value={t.name} />)}</datalist><button className="subtle" disabled={disabled || !tagName.trim()}>Add</button></form>}
      </section>
      <details className="inspect-section"><summary>Notes</summary>
        <label className="notes"><span className="muted">Markdown source</span><textarea placeholder="Write a reading note…" value={noteValue} readOnly={!w.client}
          onChange={event => { if (notes === (expectedNotes.current.notes ?? '')) expectedNotes.current = paper; setNotes(event.target.value); }} rows={6} maxLength={100000} /></label>
        <ErrorText error={notesError} />
        {w.client && <button className="subtle" disabled={disabled || noteValue === (paper.notes ?? '')} onClick={() => {
          setNotesError('');
          void w.commit('Saved notes', data => paperPatch(data, paper.id, { notes: noteValue }, expectedNotes.current)).then(() => {
            expectedNotes.current = { ...paper, notes: noteValue };
            setNotes(noteValue);
          }).catch(error => setNotesError(messages(error)));
        }}>Save notes</button>}
      </details>
      <section className="inspect-section inspect-actions"><h2>Actions</h2>
        {w.client && <><button className="plain-action" disabled={disabled} onClick={edit}><Pencil size={15} />Edit paper</button>
          <button className="plain-action" disabled={disabled} onClick={() => { setMoving(paper.category_ids); setMoveOpen(!moveOpen); }}><FolderInput size={15} />Move paper</button></>}
        {moveOpen && <form className="form-stack" onSubmit={event => {
          event.preventDefault();
          void w.commit('Moved paper', data => paperPatch(data, paper.id, { category_ids: moving }, paper)).then(() => setMoveOpen(false)).catch(error => w.notify(messages(error), true));
        }}><label>Categories<select multiple size={4} value={moving} onChange={event => setMoving(Array.from(event.target.selectedOptions, o => o.value))}>
          {w.library.categories.map(c => <option key={c.id} value={c.id}>{c.parent_id ? '↳ ' : ''}{c.name}</option>)}</select></label>
          <button className="subtle" disabled={disabled}>Save categories</button></form>}
        <button className="plain-action" onClick={() => void navigator.clipboard.writeText(bibtex(paper)).then(() => w.notify('BibTeX copied')).catch(error => w.notify(messages(error), true))}><Clipboard size={15} />Copy BibTeX</button>
        <button className="plain-action" disabled={fetching} onClick={() => {
          setFetching(true);
          void w.pdf(paper).then(bytes => download(new Blob([bytes.slice().buffer], { type: 'application/pdf' }), (paper.short_title || paper.title) + '.pdf'))
            .catch(error => w.notify(messages(error), true)).finally(() => setFetching(false));
        }}><Download size={15} />{fetching ? 'Loading PDF…' : 'Download PDF'}</button>
        {w.client && <button className="plain-action danger-text" disabled={disabled} onClick={() => w.setDialog({ type: 'delete', paper })}><Trash2 size={15} />Delete paper</button>}
      </section>
      <div className="inspector-bottom"><FileText size={14} />{w.isDemo ? 'Original example PDF' : paper.pdf.path}</div>
    </div>
  </aside>;
}

