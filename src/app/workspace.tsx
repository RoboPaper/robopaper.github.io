import { createContext, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Fuse from 'fuse.js';
import { demoLibrary, makePdf } from '../services/demo';
import { GitHub } from '../services/github';
import type { Change, Target } from '../services/github';
import { emptyLibrary, now } from '../services/model';
import type { Library, Paper } from '../services/model';
import { readPref, usePref } from './preferences';

export type Dialog = { type: 'add' | 'edit' | 'delete' | 'category' | 'tags' | 'batch' | 'search'; paper?: Paper; category?: string; ids?: string[] };
type Toast = { text: string; error: boolean };
type Scope = 'all' | 'important' | 'inbox' | 'added' | 'read' | `category:${string}`;

const messages = (error: unknown) => error instanceof Error ? error.message : 'Operation failed.';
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
  const [demo, setDemo] = usePref('demo', true);
  const [toast, setToast] = useState<Toast | null>(null);
  const [pending, setPending] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [scope, setScope] = useState<Scope>('all');
  const [tag, setTag] = useState('');
  const [lastPaper, setLastPaper] = useState<string>(() => readPref('last-paper', ''));
  const active = useRef<GitHub | null>(null);
  const op = useRef(false);
  const recent = useRef<Map<string, Uint8Array>>(new Map());
  const readPositions = useRef(new Map<string, Paper['reading_progress']>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const current = client ? library : demo ? demoLibrary : emptyLibrary;
  const isDemo = !client && demo;
  const lookup = useMemo(() => new Fuse(current.papers.map(p => ({
    p, title: p.title, short: p.short_title, authors: p.authors.join(' '),
    tags: current.tags.filter(t => p.tag_ids.includes(t.id)).map(t => t.name).join(' '),
    categories: current.categories.filter(c => p.category_ids.includes(c.id)).map(c => c.name).join(' '),
  })), { keys: [{ name: 'title', weight: 5 }, { name: 'short', weight: 3 }, 'authors', 'tags', 'categories'],
    threshold: .32, ignoreLocation: true }), [current]);

  function search(value: string) {
    const terms = value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return current.papers;
    const sets = terms.map(term => new Map(lookup.search(term).map(item => [item.item.p.id, item.item.p])));
    return [...sets[0].values()].filter(p => sets.every(set => set.has(p.id)));
  }
  function notify(text: string, error = false) {
    clearTimeout(timer.current);
    setToast(text ? { text, error } : null);
    if (!text) return;
    timer.current = setTimeout(() => setToast(null), error ? 7000 : 3800);
  }
  function add() {
    if (client) setDialog({ type: 'add' });
    else location.hash = '/settings';
  }
  function open(id: string) {
    setLastPaper(id);
    try { localStorage.setItem('rp:last-paper', JSON.stringify(id)); } catch { /* Optional preference. */ }
    location.hash = '/reader/' + encodeURIComponent(id);
  }
  function disconnect() {
    active.current?.close();
    active.current = null;
    recent.current.clear();
    readPositions.current.clear();
    setLibrary(emptyLibrary);
    setAccount(null);
    setClient(null);
    setDialog(null);
    setScope('all');
    setTag('');
  }
  async function connect(target: Target, token: string, testOnly: boolean) {
    const candidate = new GitHub(target, token);
    try {
      const result = await candidate.connect();
      if (!testOnly) {
        disconnect();
        active.current = candidate;
        setLibrary(result.library);
        setAccount(result.account);
        setClient(candidate);
        try { localStorage.setItem('rp:target', JSON.stringify(target)); } catch { /* Optional preference. */ }
      }
      return result;
    } finally {
      if (active.current !== candidate) candidate.close();
    }
  }
  async function transact(message: string, task: (client: GitHub) => Promise<Library>, success = true) {
    const api = active.current;
    if (!api) throw new Error('Connect your private GitHub library in Settings.');
    if (op.current) throw new Error('A library update is already in progress.');
    op.current = true;
    setPending(true);
    try {
      const fresh = await task(api);
      if (active.current !== api) return;
      setLibrary(fresh);
      if (success) notify(message);
    } finally {
      op.current = false;
      setPending(false);
    }
  }
  function commit(message: string, change: Change, quiet = false) {
    return transact(message, api => api.commit(message, change), !quiet);
  }
  function quick(message: string, change: Change) {
    return commit(message, change).catch(error => notify(messages(error), true));
  }
  const refresh = () => transact('Library refreshed', api => api.snapshot().then(result => result.library)).catch(error => notify(messages(error), true));
  async function pdf(paper: Paper, signal?: AbortSignal, progress?: (bytes: number) => void) {
    if (isDemo) return makePdf(paper.title);
    const api = active.current;
    if (!api) throw new Error('Connect to GitHub to load this PDF.');
    const key = paper.pdf.sha256;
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

  return { library: current, client, account, isDemo, demo, setDemo, toast, notify, pending, dialog, setDialog,
    scope, setScope, tag, setTag, search, open, lastPaper, add, connect, disconnect, transact, commit, quick, refresh, pdf, readPositions: readPositions.current };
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
