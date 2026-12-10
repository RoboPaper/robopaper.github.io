import { useMemo, useRef, useState } from 'react';
import { Check, CircleAlert } from 'lucide-react';
import { messages, useWorkspace } from '../app/workspace';
import { confirmedArxivMetadata, importArxivPaper, parseArxivBatch } from '../services/arxivImport';
import type { ArxivSource } from '../services/arxivImport';
import type { Editable } from '../services/model';
import { Choice, ErrorText } from './Controls';
import { Button } from './ui/button';

type Row = ArxivSource & { phase: 'pending'|'fetching'|'ready'|'importing'|'imported'|'error'; metadata?: Editable; detail?: string; paperId?: string; collectionChanged?: boolean };

export function ArxivBatchImport({ source, onBusyChange, close }: {source:string; onBusyChange:(value:string)=>void; close:()=>void}) {
  const w = useWorkspace();
  const parsed = useMemo(() => {
    try { return {rows:parseArxivBatch(source),error:''}; }
    catch (error) { return {rows:[],error:messages(error)}; }
  }, [source]);
  const [rows,setRows] = useState<Row[]>(() => parsed.rows.map(row => ({...row,phase:row.error ? 'error' : 'pending'})));
  const [busy,setBusy] = useState(false);
  const [stopping,setStopping] = useState(false);
  const [notice,setNotice] = useState('');
  const running = useRef(false);
  const stop = useRef(false);
  function patch(line:number, change:Partial<Row>) { setRows(previous => previous.map(row => row.line===line ? {...row,...change} : row)); }
  function start() { running.current=true;stop.current=false;setBusy(true);setStopping(false);setNotice(''); }
  function finish() { running.current=false;setBusy(false);setStopping(false);onBusyChange(''); }
  const pending = rows.filter(row => row.canonical && !row.metadata);
  const ready = rows.filter(row => row.metadata && row.phase!=='imported');
  const completed = rows.filter(row => row.phase==='imported').length;

  async function fetchAll() {
    const api = w.client;
    if (!api || running.current || !pending.length) return;
    start();
    try {
      for (const [index,row] of pending.entries()) {
        if (stop.current || api.lifetime.signal.aborted) break;
        onBusyChange(`Fetching metadata ${index+1} / ${pending.length}…`);
        patch(row.line,{phase:'fetching',detail:'Fetching metadata…',error:undefined});
        try {
          const metadata = confirmedArxivMetadata(row,await api.importJob<Editable>('preview',{arxiv_id:row.canonical!},
            detail => patch(row.line,{detail}),api.lifetime.signal));
          const existing = w.library.papers.find(paper => paper.arxiv_id?.toLowerCase()===metadata.arxiv_id?.toLowerCase());
          patch(row.line,{metadata:{...metadata,category_ids:existing?.category_ids ?? metadata.category_ids},phase:'ready',detail:undefined});
        } catch (error) { patch(row.line,{phase:'error',error:messages(error),detail:undefined}); }
      }
      setNotice(stop.current ? 'Stopped after the current paper. You can continue fetching metadata.' : 'Choose collections for each paper, then confirm import.');
    } finally { finish(); }
  }

  async function importAll() {
    if (!w.client || running.current || w.pending || !ready.length) return;
    start();
    try {
      for (const [index,row] of ready.entries()) {
        if (stop.current || w.client.lifetime.signal.aborted) break;
        onBusyChange(`Importing paper ${index+1} / ${ready.length}…`);
        patch(row.line,{phase:'importing',detail:'Checking library…',error:undefined});
        try {
          let paperId='';
          let categoryIds=row.metadata!.category_ids;
          await w.transact('Imported '+row.metadata!.title,async api => {
            const result=await importArxivPaper(api,row.metadata!,detail => patch(row.line,{detail}),row.collectionChanged ?? false);
            paperId=result.paperId;
            categoryIds=result.library.papers.find(paper=>paper.id===paperId)!.category_ids;
            return result.library;
          },`Importing paper ${index+1} / ${ready.length}…`);
          patch(row.line,{phase:'imported',paperId,metadata:{...row.metadata!,category_ids:categoryIds},detail:undefined});
        } catch (error) { patch(row.line,{phase:'error',error:messages(error),detail:undefined}); }
      }
      // Also reconcile jobs whose import succeeded before a polling/assignment error.
      await w.refresh();
      setNotice(stop.current ? 'Stopped after the current paper. Confirm again to continue the remaining papers.' : 'Finished. Successful papers are kept; failed papers can be retried.');
    } finally { finish(); }
  }

  return <section aria-label="Batch arXiv import" className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">{rows.length} papers · {completed} imported</p>
      <Button type="button" variant="outline" disabled={busy || !w.client || !pending.length} onClick={() => void fetchAll()}>
        {rows.some(row=>row.metadata) ? 'Fetch remaining metadata' : 'Fetch metadata'}
      </Button>
    </div>
    <ErrorText error={parsed.error} />
    <ol className="max-h-[45vh] space-y-3 overflow-y-auto p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring" tabIndex={0} aria-label="Paper import queue">
      {rows.map(row => <li key={row.line} className="min-w-0 rounded-xl border bg-card p-3" aria-label={`Paper on line ${row.line}`}>
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="min-w-0"><p className="break-words text-sm font-medium">{row.metadata?.title || row.source}</p>
            <p className="break-all text-xs text-muted-foreground">Line {row.line}{row.metadata ? ` · ${row.metadata.arxiv_id}v${row.metadata.arxiv_version}` : ''}</p></div>
          {row.phase==='imported' && <Check className="size-4 shrink-0 text-primary" aria-label="Imported" />}
          {row.error && <CircleAlert className="size-4 shrink-0 text-destructive" aria-hidden="true" />}
        </div>
        {row.metadata && <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-1"><p className="text-xs font-medium">Authors</p>
            <p className="line-clamp-2 text-xs text-muted-foreground">{row.metadata.authors.join(', ') || 'No author metadata'}</p></div>
          <div className="min-w-0 space-y-1"><p className="text-xs font-medium">Collection · line {row.line}</p>
            <Choice label={`Collection for line ${row.line}`} value={row.metadata.category_ids[0] ?? ''} disabled={busy || row.phase==='imported'}
              options={[{value:'',label:'Unassigned (Inbox)'},...w.library.categories.map(category=>({value:category.id,label:(category.parent_id?'↳ ':'')+category.name}))]}
              onChange={id => patch(row.line,{metadata:{...row.metadata!,category_ids:id?[id]:[]},collectionChanged:true})} />
            {row.metadata.category_ids.length>1 && <p className="text-xs text-muted-foreground">Existing collections are kept until you choose a different collection.</p>}
          </div>
        </div>}
        <p role="status" className="mt-2 text-xs text-muted-foreground">{row.detail || (row.phase==='imported' ? 'Imported' : row.metadata ? 'Metadata ready' : row.canonical ? 'Waiting for metadata' : '')}</p>
        {row.error && <ErrorText error={row.error} />}
        {row.paperId && <Button type="button" variant="link" size="sm" className="h-auto px-0" onClick={()=>{w.open(row.paperId!);close();}} disabled={busy}>Open paper</Button>}
      </li>)}
    </ol>
    <p className="text-xs text-muted-foreground">Choose a collection for each paper, or use Unassigned (Inbox). Keep this window open while importing.</p>
    {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    <div className="flex flex-wrap justify-end gap-2">
      {busy ? <Button type="button" variant="outline" disabled={stopping} onClick={()=>{stop.current=true;setStopping(true);}}>{stopping?'Stopping after current paper…':'Stop after current paper'}</Button>
        : ready.length > 0 && <Button type="button" disabled={!w.client || w.pending || ready.some(row=>!row.metadata!.title.trim())} onClick={()=>void importAll()}>
          {rows.some(row=>row.metadata && row.phase==='error') ? 'Retry remaining imports' : `Import ${ready.length} ${ready.length===1?'paper':'papers'}`}
        </Button>}
    </div>
  </section>;
}
