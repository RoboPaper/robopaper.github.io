import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { paperSearch } from '../services/search';
import { GitHub, GitHubError } from '../services/github';
import type { Change, Target } from '../services/github';
import { clearConnection, readSavedConnection, saveConnection } from '../services/connectionStore';
import { emptyLibrary, now } from '../services/model';
import { pdfIdentity } from '../services/pdfIdentity';
import type { Library, Paper } from '../services/model';
import { readPref } from './preferences';

export type ReaderView = { id: string; page: number; pages: number };

export type Dialog = { type: 'add' | 'edit' | 'delete' | 'category' | 'tags' | 'batch' | 'move' | 'paper-tags' | 'search'; paper?: Paper; category?: string; ids?: string[]; mode?: 'upload' | 'arxiv' };
type Scope = 'all' | 'important' | 'inbox' | 'added' | 'read' | `category:${string}`;

const messages = (error: unknown) => error instanceof Error ? error.message : 'Operation failed.';
const READER_TABS_KEY = 'rp:reader-tabs';
const MAX_READER_TABS = 8;

function readOpenTabs(): string[] {
  try {
    const value = JSON.parse(sessionStorage.getItem(READER_TABS_KEY) ?? '[]') as unknown;
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string'))].slice(0, MAX_READER_TABS) : [];
  } catch { return []; }
}
function storeOpenTabs(ids: string[]) {
  try { sessionStorage.setItem(READER_TABS_KEY, JSON.stringify(ids)); } catch { /* Optional session state. */ }
}
export function paperPatch(library: Library, id: string, patch: Partial<Paper>, expected?: Paper) {
  const paper = library.papers.find(p => p.id === id);
  if (!paper) throw new Error('This paper no longer exists.');
  if (expected && Object.entries(patch).some(([key, value]) => {
    const current = JSON.stringify(paper[key as keyof Paper]);
    return current !== JSON.stringify(expected[key as keyof Paper]) && current !== JSON.stringify(value);
  })) throw new Error('This paper changed on another device. Refresh and reopen the editor.');
  if (Object.entries(patch).some(([key, value]) => JSON.stringify(value) !== JSON.stringify(paper[key as keyof Paper]))) {
    Object.assign(paper, patch, { updated_at: now() });
  }
  return { library };
}

function useWorkspaceState() {
  const [library, setLibrary] = useState<Library>(emptyLibrary);
  const [client, setClient] = useState<GitHub | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [activity, setActivity] = useState('');
  const [restoring, setRestoring] = useState(true);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [scope, setScope] = useState<Scope>('all');
  const [tag, setTag] = useState('');
  const [lastPaper, setLastPaper] = useState<string>(() => readPref('last-paper', ''));
  const [openTabs, setOpenTabs] = useState<string[]>(readOpenTabs);
  const [readerView, setReaderView] = useState<ReaderView | null>(null);
  const active = useRef<GitHub | null>(null);
  const op = useRef(false);
  const boot = useRef(false);
  const recent = useRef<Map<string, Uint8Array>>(new Map());
  const readPositions = useRef(new Map<string, Paper['reading_progress']>());
  const current = client ? library : emptyLibrary;
  const search = useMemo(() => paperSearch(current), [current]);
  function notify(text: string, error = false) {
    toast.custom(id => <div role={error ? 'alert' : 'status'} className={`notification flex items-center gap-2 rounded-lg border bg-popover p-3 text-sm shadow-lg ${error ? 'text-destructive' : 'text-popover-foreground'}`}>
      {error ? <CircleAlert size={17} /> : <CircleCheck size={17} />}
      <span>{text}</span><button className="ms-auto px-2 text-muted-foreground" aria-label="Dismiss notification" onClick={() => toast.dismiss(id)}>×</button>
    </div>, { duration: error ? 7000 : 3800 });
  }
  useEffect(() => {
    if (boot.current) return;
    boot.current = true;
    const saved = readSavedConnection();
    if (!saved) { setRestoring(false); return; }
    void connect(saved.value.target, saved.value.token, false, saved.persistent)
      .catch(error => {
        if (error instanceof GitHubError && error.status === 401) clearConnection();
        notify(messages(error), true);
      })
      .finally(() => setRestoring(false));
  }, []);
  function add(mode: 'upload' | 'arxiv' = 'arxiv') {
    if (client) setDialog({ type: 'add', mode });
    else location.hash = '/settings';
  }
  function ensureTab(id: string): boolean {
    if (openTabs.includes(id)) return true;
    if (openTabs.length >= MAX_READER_TABS) {
      notify('Reading tab limit reached. Close a tab to open another.');
      return false;
    }
    const next = [...openTabs, id];
    setOpenTabs(next);
    storeOpenTabs(next);
    return true;
  }
  function open(id: string) {
    if (!ensureTab(id)) return;
    setLastPaper(id);
    try { localStorage.setItem('rp:last-paper', JSON.stringify(id)); } catch { /* Optional preference. */ }
    location.hash = '/reader/' + encodeURIComponent(id);
  }
  function closeTab(id: string) {
    const next = openTabs.filter(tab => tab !== id);
    setOpenTabs(next);
    storeOpenTabs(next);
  }
  function disconnect(forget = true) {
    active.current?.close();
    active.current = null;
    recent.current.clear();
    readPositions.current.clear();
    if (forget) { clearConnection(); setOpenTabs([]); storeOpenTabs([]); }
    setLibrary(emptyLibrary);
    setAccount(null);
    setClient(null);
    setReaderView(null);
    setDialog(null);
    setScope('all');
    setTag('');
  }
  async function connect(target: Target, token: string, testOnly: boolean, remember = false) {
    const candidate = new GitHub(target, token);
    try {
      const result = await candidate.connect();
      if (!testOnly) {
        disconnect(false);
        active.current = candidate;
        setLibrary(result.library);
        const valid = new Set(result.library.papers.map(paper => paper.id));
        setOpenTabs(current => {
          const next = current.filter(id => valid.has(id)).slice(0, MAX_READER_TABS);
          storeOpenTabs(next);
          return next;
        });
        setAccount(result.account);
        setClient(candidate);
        saveConnection({ target, token }, remember);
        try { localStorage.setItem('rp:target', JSON.stringify(target)); } catch { /* Optional preference. */ }
      }
      return result;
    } finally {
      if (active.current !== candidate) candidate.close();
    }
  }
  async function transact(message: string, task: (client: GitHub) => Promise<Library>, status = 'Syncing library…') {
    const api = active.current;
    if (!api) throw new Error('Connect your private GitHub library in Settings.');
    if (op.current) throw new Error('A library update is already in progress.');
    op.current = true;
    setPending(true);
    setActivity(status);
    try {
      const fresh = await task(api);
      if (active.current !== api) return;
      setLibrary(fresh);
      notify(message);
    } finally {
      op.current = false;
      setPending(false);
      setActivity('');
    }
  }
  function commit(message: string, change: Change, status?: string) {
    return transact(message, api => api.commit(message, change), status);
  }
  async function syncReading(id: string, attachmentIdentity: string, progress: Paper['reading_progress']) {
    const api = active.current;
    if (!api) throw new Error('Connect your private GitHub library in Settings.');
    const stamp = now();
    const reading = await api.commit('Sync reading position', fresh => {
      const paper = fresh.papers.find(item => item.id === id);
      if (!paper || pdfIdentity(paper.pdf) !== attachmentIdentity) throw new Error('The PDF changed. Reopen the document.');
      if (paper.last_read_at && paper.last_read_at > stamp) return { library: fresh };
      return paperPatch(fresh, id, { reading_progress: progress, last_read_at: stamp });
    });
    const saved = reading.papers.find(item => item.id === id);
    if (active.current !== api || !saved?.last_read_at || pdfIdentity(saved.pdf) !== attachmentIdentity) return;
    setLibrary(current => {
      const paper = current.papers.find(item => item.id === id);
      if (!paper || pdfIdentity(paper.pdf) !== attachmentIdentity || (paper.last_read_at && paper.last_read_at >= saved.last_read_at!)) return current;
      return { ...current, papers: current.papers.map(item => item.id === id
        ? { ...item, last_read_at: saved.last_read_at, reading_progress: saved.reading_progress,
          updated_at: item.updated_at > saved.updated_at ? item.updated_at : saved.updated_at }
        : item) };
    });
  }
  function quick(message: string, change: Change, status?: string) {
    return commit(message, change, status).catch(error => notify(messages(error), true));
  }
  const refresh = () => transact('Library refreshed', api => api.snapshot().then(result => result.library), 'Refreshing library…').catch(error => notify(messages(error), true));
  async function pdf(paper: Paper, signal?: AbortSignal, progress?: (bytes: number) => void) {
    const api = active.current;
    if (!api) throw new Error('Connect to GitHub to load this PDF.');
    const key = pdfIdentity(paper.pdf);
    const cached = recent.current.get(key);
    if (cached) {
      recent.current.delete(key);
      recent.current.set(key, cached);
      return cached;
    }
    const bytes = await api.pdf(paper.pdf, signal, progress);
    if (active.current === api && !signal?.aborted && bytes.length <= 32 * 1024 * 1024) {
      recent.current.set(key, bytes);
      while (recent.current.size > 4 || [...recent.current.values()].reduce((sum, file) => sum + file.length, 0) > 48 * 1024 * 1024) {
        const oldest = recent.current.keys().next().value;
        if (oldest) recent.current.delete(oldest);
      }
    }
    return bytes;
  }

  return { library: current, client, account, restoring, notify, pending, activity, dialog, setDialog,
    scope, setScope, tag, setTag, search, open, ensureTab, closeTab, openTabs, lastPaper, readerView, setReaderView, add, connect, disconnect, transact, commit, syncReading, quick, refresh, pdf, readPositions: readPositions.current };
}

const Workspace = createContext<ReturnType<typeof useWorkspaceState> | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const state = useWorkspaceState();
  return <Workspace.Provider value={state}>{children}</Workspace.Provider>;
}
export function useWorkspace() {
  const state = useContext(Workspace);
  if (!state) throw new Error('Missing workspace context');
  return state;
}

export { messages };
