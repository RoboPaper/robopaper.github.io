import { CloudDownload, FileText, Loader2, UploadCloud } from 'lucide-react';
import { lazy, Suspense, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { messages, paperPatch, useWorkspace } from '../app/workspace';
import { legacyPdfSha256 } from '../services/legacyPdfChecksum';
import { blankEditable, categorySchema, editableSchema, now, parseArxiv, statuses, tagSchema } from '../services/model';
import { pdfPathFor, uniquePdfPath } from '../services/pdfPaths';
import type { Editable, Paper, Tag } from '../services/model';
import { Choice, ErrorText, Modal, MultiChoice, Rating, statusLabel } from './Controls';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { DialogFooter } from './ui/dialog';
import { Label } from './ui/label';
import { Tabs, TabsList, TabsTrigger } from './ui/tabs';
import { Textarea } from './ui/textarea';
import { ArxivBatchImport } from './ArxivBatchImport';
import { MAX_ARXIV_BATCH } from '../services/arxivImport';

const PdfReader = lazy(() => import('./PdfReader'));
type Attachment = { data: Uint8Array; name: string; revision: string };
const lines = (value: string) => value.split(/[\r\n;]+/).map(v => v.trim()).filter(Boolean);
const newTagNames = (value: string) => value.split(/[,，\n]/).map(v => v.trim()).filter(Boolean);

export function PaperDialog({ paper, close, initialMode = 'upload' }: { paper?: Paper; close: () => void; initialMode?: 'upload'|'arxiv' }) {
  const w = useWorkspace();
  const [mode, setMode] = useState<'upload' | 'arxiv'>(initialMode);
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
  const batch = mode === 'arxiv' && source.split(/\r?\n/).filter(line=>line.trim()).length > 1;
  const set = <K extends keyof Editable>(key: K, value: Editable[K]) => setValues(previous => ({ ...previous, [key]: value }));

  async function pick(file?: File) {
    if (!file || busy || active.current) return;
    active.current = true;
    setError('');
    setBusy('Inspecting PDF…');
    try {
      const { inspectPDF } = await import('../services/pdfEngine');
      const result = await inspectPDF(file);
      setAttachment({ data: result.data, name: file.name, revision: crypto.randomUUID() });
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
      // The private index still requires sha256. Keep this compatibility value
      // out of reader identity, cache keys and duplicate/replacement decisions.
      const attachmentSha256 = attachment ? await legacyPdfSha256(attachment.data) : null;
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
        }, 'Importing from arXiv…');
        if (newId) w.open(newId);
      } else {
        if (!attachment && !paper) throw new Error('Attach a valid PDF before saving.');
        const id = paper?.id ?? operationId.current;
        const stamp = now();
        await w.commit(paper ? 'Updated paper' : 'Added paper', library => {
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
          const used = new Set(library.papers.filter(p => p.id !== id).map(p => p.pdf.path.toLowerCase()));
          const desiredPath = uniquePdfPath(pdfPathFor(final, library.categories), used);
          const duplicate = library.papers.find(p => p.id === id);
          if (duplicate && !paper) {
            if (duplicate.pdf.path === desiredPath && duplicate.pdf.size_bytes === attachment?.data.length) return { library };
            throw new Error('This upload conflicts with an existing paper.');
          }
          const patch = paper ? Object.fromEntries(Object.entries(final).filter(([key, value]) =>
            JSON.stringify(value) !== JSON.stringify(paper[key as keyof Editable]))) as Partial<Paper> : {};
          const files: { path: string; data: Uint8Array | null; from?: string }[] = [];
          if (attachment) {
            patch.pdf = { repository: repo, path: desiredPath, size_bytes: attachment.data.length, sha256: attachmentSha256! };
            patch.reading_progress = { page: 1, zoom: 'page-width' };
            files.push({ path: desiredPath, data: attachment.data });
            if (paper?.pdf.repository.toLowerCase() === repo.toLowerCase() && paper.pdf.path !== desiredPath)
              files.push({ path: paper.pdf.path, data: null });
          } else if (paper?.pdf.repository.toLowerCase() === repo.toLowerCase() && paper.pdf.path !== desiredPath) {
            patch.pdf = { ...paper.pdf, path: desiredPath };
            files.push({ path: desiredPath, data: null, from: paper.pdf.path });
            files.push({ path: paper.pdf.path, data: null });
          }
          if (paper) paperPatch(library, paper.id, patch, paper);
          else library.papers.push({ ...final, id, pdf: patch.pdf!, reading_progress: { page: 1, zoom: 'page-width' },
            created_at: stamp, updated_at: stamp, last_read_at: null });
          return { library, files };
        }, paper ? 'Syncing paper and PDF…' : 'Saving paper and PDF…');
        if (!paper) w.open(id);
      }
      close();
    } catch (e) { setError(messages(e)); }
    finally { active.current = false; setBusy(''); }
  }

  const formReady = !batch && Boolean(paper || mode === 'upload' || resolved);
  const arxivUpdate = resolved && w.library.papers.some(p => p.arxiv_id?.toLowerCase() === values.arxiv_id?.toLowerCase());
  return <Modal title={paper ? 'Edit paper' : 'Add paper'}
    description={paper ? 'Update the record or replace its PDF attachment.' : 'Upload a PDF or import a paper from arXiv.'}
    onClose={close} wide busy={Boolean(busy)}>
    {!paper && <Tabs value={mode} onValueChange={value => {setMode(value as typeof mode); setError('');}}>
      <TabsList>
        <TabsTrigger value="arxiv" disabled={Boolean(busy)}><CloudDownload />Import arXiv</TabsTrigger>
        <TabsTrigger value="upload" disabled={Boolean(busy)}><UploadCloud />Upload PDF</TabsTrigger>
      </TabsList>
    </Tabs>}
    <form onSubmit={event => { if (batch) event.preventDefault(); else void submit(event); }} className="space-y-4">
      <fieldset disabled={Boolean(busy)} className="min-w-0 space-y-4">
        {mode === 'arxiv' ? <div className="flex flex-wrap items-end gap-2">
          <Label className="grid min-w-40 flex-1 gap-2">arXiv URL or identifier<Textarea rows={3} className="max-h-40" aria-label="arXiv URL or identifier" aria-describedby="arxiv-source-help" placeholder={'https://arxiv.org/abs/2301.00001\nhttps://arxiv.org/abs/2301.00002v2'} value={source} onChange={e => { setSource(e.target.value); setResolved(''); }} />
            <span id="arxiv-source-help" className="text-xs font-normal text-muted-foreground">One link or ID per line · up to {MAX_ARXIV_BATCH} papers. Choose collections separately after fetching metadata.</span></Label>
          {!batch && <Button type="button" variant="outline" onClick={() => void fetchMetadata()} disabled={!source.trim() || !w.client}>Fetch metadata</Button>}
        </div> : <div className="flex flex-wrap items-center gap-3 rounded-md border border-dashed bg-muted/25 p-3"
          onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void pick(e.dataTransfer.files[0]); }}>
          <input type="file" className="sr-only" tabIndex={-1} accept="application/pdf,.pdf" ref={fileInput} onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} aria-label="Choose PDF file" />
          <FileText className="size-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{attachment?.name ?? (paper ? 'Replace PDF attachment' : 'Drop a PDF here')}</p>
            <p className="text-xs text-muted-foreground">{attachment ? (attachment.data.length / 1024).toFixed(1) + ' KiB' : 'PDF files up to 25 MiB'}</p></div>
          {attachment && <Button variant="ghost" size="sm" type="button" onClick={() => setPreview(!preview)}>{preview ? 'Hide preview' : 'Preview'}</Button>}
          <Button variant="outline" size="sm" type="button" onClick={() => fileInput.current?.click()}>{paper || attachment ? 'Choose file' : 'Browse files'}</Button>
        </div>}
        {preview && attachment && mode === 'upload' && <div className="flex h-80 overflow-hidden rounded-md border"><Suspense><PdfReader key={attachment.revision} load={async () => attachment.data} name={attachment.name} /></Suspense></div>}
        {!batch && arxivUpdate && <p className="text-sm text-muted-foreground">This version replaces the PDF and preserves your reading progress, classification, rating, status and notes.</p>}
        {formReady && <div className="grid gap-4 sm:grid-cols-2">
          <Label className="grid gap-2 sm:col-span-2">Full title<Input value={values.title} required maxLength={1000} onChange={e => set('title',e.target.value)} /></Label>
          <Label className="grid gap-2">Short title<Input value={values.short_title} onChange={e => set('short_title',e.target.value)} /></Label>
          <Label className="grid gap-2">Venue<Input value={values.venue} onChange={e => set('venue',e.target.value)} /></Label>
          <Label className="grid gap-2">Year<Input type="number" min={1000} max={9999} value={values.year ?? ''} onChange={e => set('year',Number(e.target.value) || null)} /></Label>
          <Label className="grid gap-2">Reading status<Choice label="Reading status" value={values.status} disabled={Boolean(arxivUpdate || busy)}
            options={statuses.map(value => ({value,label:statusLabel[value]}))} onChange={value => set('status',value as Editable['status'])} /></Label>
          <Label className="grid gap-2">Authors · one per line<Textarea rows={3} value={authors} onChange={e => setAuthors(e.target.value)} /></Label>
          <Label className="grid gap-2">Abstract<Textarea rows={3} value={values.abstract} onChange={e => set('abstract',e.target.value)} /></Label>
          <Label className="grid gap-2">arXiv ID<Input value={values.arxiv_id ?? ''} readOnly={mode === 'arxiv'} onChange={e => {set('arxiv_id',e.target.value || null); set('arxiv_version',null);}} /></Label>
          <Label className="grid gap-2">DOI<Input value={values.doi ?? ''} onChange={e => set('doi',e.target.value || null)} /></Label>
          {(['paper','project','code'] as const).map(key => <Label className="grid gap-2" key={key}>{`${key[0].toUpperCase()}${key.slice(1)} URL`}<Input type="url" value={values.links[key]} onChange={e => set('links',{...values.links,[key]:e.target.value})} /></Label>)}
          <div className="space-y-2 text-sm font-medium">Importance<Rating value={values.importance} onChange={arxivUpdate ? undefined : value => set('importance',value)} /></div>
          <div className="min-w-0 space-y-2 text-sm font-medium">Collections<MultiChoice label="Collections" values={values.category_ids}
            disabled={Boolean(arxivUpdate || busy)} options={w.library.categories.map(c => ({value:c.id,label:(c.parent_id ? '↳ ' : '')+c.name}))}
            onChange={ids => set('category_ids',ids)} /></div>
          <div className="min-w-0 space-y-2 text-sm font-medium">Tags<MultiChoice label="Tags" values={values.tag_ids}
            disabled={Boolean(arxivUpdate || busy)} options={w.library.tags.map(t => ({value:t.id,label:t.name}))} onChange={ids => set('tag_ids',ids)} /></div>
          {mode === 'upload' && <Label className="grid gap-2">New root collection<Input value={newCategory} onChange={e => setNewCategory(e.target.value)} placeholder="Optional" maxLength={120} /></Label>}
          {!arxivUpdate && <Label className="grid gap-2">New tags · comma-separated<Input value={newTags} onChange={e => setNewTags(e.target.value)} placeholder="e.g. Tactile, Benchmark" /></Label>}
        </div>}
      </fieldset>
      {batch && <ArxivBatchImport key={source} source={source} onBusyChange={setBusy} close={close} />}
      <ErrorText error={error} />
      <DialogFooter>
        <span role="status" className="me-auto flex items-center gap-2 text-sm text-muted-foreground">{busy && <><Loader2 className="size-4 animate-spin" />{busy}</>}</span>
        {!w.client ? <Button variant="outline" asChild><a href="#/settings" onClick={close}>Connect GitHub to save</a></Button> :
          <><Button type="button" variant="outline" disabled={Boolean(busy)} onClick={close}>{batch?'Close':'Cancel'}</Button>
            {!batch && <Button type="submit" disabled={Boolean(busy) || !formReady}>{paper ? 'Save changes' : mode === 'arxiv' ? 'Confirm import' : 'Save paper'}</Button>}</>}
      </DialogFooter>
    </form>
  </Modal>;
}
