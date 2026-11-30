import { CloudDownload, FileText, Loader2, UploadCloud } from 'lucide-react';
import { lazy, Suspense, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { messages, paperPatch, useWorkspace } from '../app/workspace';
import { digest } from '../services/github';
import { blankEditable, categorySchema, editableSchema, now, parseArxiv, statuses, tagSchema } from '../services/model';
import type { Editable, Paper, Tag } from '../services/model';
import { ErrorText, Modal, Rating, statusLabel } from './Controls';
import { Input } from './ui/input';

const PdfReader = lazy(() => import('./PdfReader'));
type Attachment = { data: Uint8Array; name: string; hash: string };
const lines = (value: string) => value.split(/[\r\n;]+/).map(v => v.trim()).filter(Boolean);
const newTagNames = (value: string) => value.split(/[,，\n]/).map(v => v.trim()).filter(Boolean);

export function PaperDialog({ paper, close }: { paper?: Paper; close: () => void }) {
  const w = useWorkspace();
  const [mode, setMode] = useState<'upload' | 'arxiv'>('upload');
  const [values, setValues] = useState<Editable>(() => paper ? editableSchema.parse(paper) : { ...blankEditable });
  const [authors, setAuthors] = useState(values.authors.join('\n'));
  const [source, setSource] = useState('');
  const [resolved, setResolved] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [preview, setPreview] = useState(false);
  const [newTags, setNewTags] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const operationId = useRef(crypto.randomUUID());
  const categoryId = useRef(crypto.randomUUID());
  const fileInput = useRef<HTMLInputElement>(null);
  const active = useRef(false);
  const set = <K extends keyof Editable>(key: K, value: Editable[K]) => setValues(previous => ({ ...previous, [key]: value }));

  async function pick(file?: File) {
    if (!file || busy || active.current) return;
    active.current = true;
    setError('');
    setBusy('Inspecting PDF…');
    try {
      const { inspectPDF } = await import('../services/pdfEngine');
      const result = await inspectPDF(file);
      const hash = await digest(result.data);
      if (w.library.papers.some(p => p.id !== paper?.id && p.pdf.sha256 === hash)) throw new Error('This PDF already exists in the library.');
      setAttachment({ data: result.data, name: file.name, hash });
      setValues(old => ({ ...old, title: old.title || result.title, abstract: old.abstract || result.abstract, year: old.year ?? result.year }));
      if (!authors && result.authors) setAuthors(result.authors.replace(/;\s*/g, '\n'));
    } catch (e) { setError(messages(e)); }
    finally { active.current = false; setBusy(''); }
  }

  async function fetchMetadata() {
    if (!w.client || active.current) return;
    active.current = true;
    setError('');
    setResolved('');
    setBusy('Dispatching preview…');
    try {
      const { id, version } = parseArxiv(source);
      const fresh = editableSchema.parse(await w.client.importJob<Editable>('preview', { arxiv_id: id + (version ? 'v' + version : '') }, setBusy, w.client.lifetime.signal));
      if (!fresh.arxiv_version) throw new Error('arXiv did not resolve the paper version.');
      setResolved(`${fresh.arxiv_id}v${fresh.arxiv_version}`);
      const previous = w.library.papers.find(p => p.arxiv_id?.toLowerCase() === fresh.arxiv_id?.toLowerCase());
      setValues(previous ? { ...fresh, category_ids: previous.category_ids, tag_ids: previous.tag_ids, importance: previous.importance, status: previous.status } : fresh);
      setAuthors(fresh.authors.join('\n'));
      if (previous && (previous.arxiv_version ?? 0) >= fresh.arxiv_version) setError('The library already contains this arXiv version or a newer one.');
    } catch (e) { setError(messages(e)); }
    finally { active.current = false; setBusy(''); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!w.client || active.current) return;
    active.current = true;
    setError('');
    setBusy('Saving to GitHub…');
    const repo = w.client.repository;
    try {
      const doi = values.doi?.trim() || null;
      const editable = editableSchema.parse({ ...values, authors: lines(authors), doi, links: {
        ...values.links, doi: doi ? `https://doi.org/${encodeURIComponent(doi).replaceAll('%2F','/')}` : '',
      } });
      if (mode === 'arxiv') {
        if (!resolved) throw new Error('Fetch and confirm arXiv metadata first.');
        const same = w.library.papers.find(p => p.arxiv_id?.toLowerCase() === editable.arxiv_id?.toLowerCase());
        if (same && (same.arxiv_version ?? 0) >= (editable.arxiv_version ?? 0)) throw new Error('This arXiv version is already in your library.');
        let newId = '';
        await w.transact('Imported paper', async api => {
          const result = await api.importJob<{ paper_id: string; commit: string }>('import', {
            arxiv_id: resolved, metadata: JSON.stringify(editable), new_tags: JSON.stringify(newTagNames(newTags)),
          }, setBusy, api.lifetime.signal);
          const { library } = await api.snapshot();
          const imported = library.papers.find(p => p.id === result.paper_id && p.arxiv_id?.toLowerCase() === editable.arxiv_id?.toLowerCase() &&
            (p.arxiv_version ?? 0) >= (editable.arxiv_version ?? 0) && p.pdf.size_bytes > 0);
          if (!imported || !/^[a-f0-9]{40}$/.test(result.commit)) throw new Error('GitHub Actions completed, but the imported version could not be verified in the index.');
          newId = imported.id;
          return library;
        });
        if (newId) w.open(newId);
      } else {
        if (!attachment && !paper) throw new Error('Attach a valid PDF before saving.');
        const id = paper?.id ?? operationId.current;
        const stamp = now();
        const attachmentPath = attachment && `pdfs/${editable.year ?? 'unknown'}/${id}-${attachment.hash.slice(0, 16)}.pdf`;
        await w.commit(paper ? 'Updated paper' : 'Added paper', library => {
          const duplicate = library.papers.find(p => p.id === id);
          if (duplicate && !paper) {
            if (duplicate.pdf.sha256 === attachment?.hash) return { library };
            throw new Error('This upload already exists with different data.');
          }
          const nextTags = [...editable.tag_ids];
          for (const name of newTagNames(newTags)) {
            const existing = library.tags.find(t => t.name.toLowerCase() === name.toLowerCase());
            const tag = existing ?? tagSchema.parse({ id: crypto.randomUUID(), name, color: '#6f9e91' }) as Tag;
            if (!existing) library.tags.push(tag);
            if (!nextTags.includes(tag.id)) nextTags.push(tag.id);
          }
          const nextCategories = [...editable.category_ids];
          if (newCategory.trim()) {
            const name = newCategory.trim();
            const roots = library.categories.filter(c => c.parent_id === null);
            const existing = roots.find(c => c.name.toLowerCase() === name.toLowerCase());
            const category = existing ?? categorySchema.parse({ id: categoryId.current, name, parent_id: null,
              order: Math.max(-1, ...roots.map(c => c.order)) + 1 });
            if (!existing) library.categories.push(category);
            if (!nextCategories.includes(category.id)) nextCategories.push(category.id);
          }
          const final = { ...editable, category_ids: nextCategories, tag_ids: nextTags };
          const patch = paper ? Object.fromEntries(Object.entries(final).filter(([key, value]) =>
            JSON.stringify(value) !== JSON.stringify(paper[key as keyof Editable]))) as Partial<Paper> : {};
          const files: { path: string; data: Uint8Array | null }[] = [];
          if (attachment && attachmentPath && attachment.hash !== paper?.pdf.sha256) {
            patch.pdf = { repository: repo, path: attachmentPath, size_bytes: attachment.data.length, sha256: attachment.hash };
            patch.reading_progress = { page: 1, zoom: 'page-width' };
            files.push({ path: attachmentPath, data: attachment.data });
            if (paper?.pdf.repository.toLowerCase() === repo.toLowerCase() && paper.pdf.path !== attachmentPath)
              files.push({ path: paper.pdf.path, data: null });
          }
          if (paper) paperPatch(library, paper.id, patch, paper);
          else library.papers.push({ ...final, id, pdf: patch.pdf!, reading_progress: { page: 1, zoom: 'page-width' },
            created_at: stamp, updated_at: stamp, last_read_at: null });
          return { library, files };
        });
        if (!paper) w.open(id);
      }
      close();
    } catch (e) { setError(messages(e)); }
    finally { active.current = false; setBusy(''); }
  }

  const formReady = Boolean(paper || mode === 'upload' || resolved);
  const arxivUpdate = resolved && w.library.papers.some(p => p.arxiv_id?.toLowerCase() === values.arxiv_id?.toLowerCase());
  return <Modal title={paper ? 'Edit paper' : 'Add paper'} onClose={close} wide busy={Boolean(busy)}>
    {!paper && <div className="dialog-tabs segmented"><button className={mode === 'upload' ? 'on' : ''} onClick={() => { setMode('upload'); setError(''); }} disabled={Boolean(busy)}><UploadCloud size={16} />Upload PDF</button>
      <button className={mode === 'arxiv' ? 'on' : ''} onClick={() => { setMode('arxiv'); setError(''); }} disabled={Boolean(busy)}><CloudDownload size={16} />Import arXiv</button></div>}
    <form onSubmit={submit} className="form-stack">
      <fieldset disabled={Boolean(busy)}>
        {mode === 'arxiv' ? <div className="import-input">
          <label>arXiv URL or identifier<Input placeholder="2301.00001v2" value={source} onChange={e => { setSource(e.target.value); setResolved(''); }} /></label>
          <button type="button" className="subtle" onClick={() => void fetchMetadata()} disabled={!source.trim()}>Fetch metadata</button>
        </div> : <div className="upload-block" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void pick(e.dataTransfer.files[0]); }}>
          <input type="file" accept="application/pdf,.pdf" ref={fileInput} onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} aria-label="Choose PDF file" />
          <FileText size={22} /><div><strong>{attachment?.name ?? (paper ? 'Replace PDF attachment' : 'Drop a PDF here')}</strong><small>{attachment ? (attachment.data.length / 1024).toFixed(1) + ' KiB' : 'PDF files up to 25 MiB'}</small></div>
          {attachment && <button className="subtle" type="button" onClick={() => setPreview(!preview)}>{preview ? 'Hide preview' : 'Preview'}</button>}
          <button className="subtle" type="button" onClick={() => fileInput.current?.click()}>{paper || attachment ? 'Choose file' : 'Browse files'}</button>
        </div>}
        {preview && attachment && mode === 'upload' && <div className="attachment-preview"><Suspense><PdfReader key={attachment.hash} load={async () => attachment.data} name={attachment.name} /></Suspense></div>}
        {arxivUpdate && <p className="muted">This version will replace the existing PDF. Its reading progress, classification, rating, status and notes will be retained.</p>}
        {formReady && <div className="form-grid">
          <label className="full">Full title<Input value={values.title} required maxLength={1000} onChange={e => set('title', e.target.value)} /></label>
          <label>Short title<Input value={values.short_title} onChange={e => set('short_title', e.target.value)} /></label>
          <label>Venue<Input value={values.venue} onChange={e => set('venue', e.target.value)} /></label>
          <label>Year<Input type="number" min={1000} max={9999} value={values.year ?? ''} onChange={e => set('year', Number(e.target.value) || null)} /></label>
          <label>Reading status<select value={values.status} disabled={Boolean(arxivUpdate)} onChange={e => set('status', e.target.value as Paper['status'])}>{statuses.map(s => <option key={s} value={s}>{statusLabel[s]}</option>)}</select></label>
          <label>Authors · one per line<textarea rows={3} value={authors} onChange={e => setAuthors(e.target.value)} /></label>
          <label>Abstract<textarea rows={3} value={values.abstract} onChange={e => set('abstract', e.target.value)} /></label>
          <label>arXiv ID<Input value={values.arxiv_id ?? ''} readOnly={mode === 'arxiv'} onChange={e => { set('arxiv_id', e.target.value || null); set('arxiv_version', null); }} /></label>
          <label>DOI<Input value={values.doi ?? ''} onChange={e => set('doi', e.target.value || null)} /></label>
          {(['paper','project','code'] as const).map(key => <label key={key}>{`${key[0].toUpperCase()}${key.slice(1)} URL`}<Input type="url" value={values.links[key]} onChange={e => set('links', { ...values.links, [key]: e.target.value })} /></label>)}
          <div className="field">Importance<Rating value={values.importance} onChange={arxivUpdate ? undefined : value => set('importance', value)} /></div>
          <label>Categories<select multiple size={4} disabled={Boolean(arxivUpdate)} value={values.category_ids} onChange={e => set('category_ids', Array.from(e.target.selectedOptions, o => o.value))}>
            {w.library.categories.map(c => <option key={c.id} value={c.id}>{c.parent_id ? '↳ ' : ''}{c.name}</option>)}</select></label>
          <label>Tags<select multiple size={4} disabled={Boolean(arxivUpdate)} value={values.tag_ids} onChange={e => set('tag_ids', Array.from(e.target.selectedOptions, o => o.value))}>
            {w.library.tags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          {mode === 'upload' && <label>New root category<Input value={newCategory} onChange={e => setNewCategory(e.target.value)} placeholder="Optional" maxLength={120} /></label>}
          {!arxivUpdate && <label className={mode === 'arxiv' ? 'full' : undefined}>New tags · comma-separated<Input value={newTags} onChange={e => setNewTags(e.target.value)} placeholder="e.g. Tactile, Benchmark" /></label>}
        </div>}
      </fieldset>
      <ErrorText error={error} />
      <div className="modal-actions"><span role="status">{busy && <><Loader2 size={15} className="spin" />{busy}</>}</span>
        <button className="subtle" type="button" disabled={Boolean(busy)} onClick={close}>Cancel</button>
        <button className="primary" disabled={Boolean(busy) || !formReady}>{paper ? 'Save changes' : mode === 'arxiv' ? 'Confirm import' : 'Save paper'}</button></div>
    </form>
  </Modal>;
}
