import './styles.css';
import { createRoot } from 'react-dom/client';
import { BookOpen, CircleAlert, CircleCheck, GitFork, LibraryBig, Monitor, Moon, Plus, Settings as SettingsIcon, Sun, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { WorkspaceProvider, useWorkspace } from './app/workspace';
import { usePref } from './app/preferences';
import Overview from './pages/Overview';
import type { Theme } from './pages/Settings';
import { SearchButton } from './components/Controls';

const Reader = lazy(() => import('./pages/Reader'));
const Settings = lazy(() => import('./pages/Settings'));
const LibraryDialog = lazy(() => import('./components/LibraryDialogs').then(module => ({ default: module.LibraryDialog })));

function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  let id: string | undefined;
  try { id = parts[1] ? decodeURIComponent(parts[1]) : undefined; } catch { id = parts[1]; }
  return { page: ['reader', 'settings'].includes(parts[0]) ? parts[0] : 'overview', id };
}

function App() {
  const w = useWorkspace();
  const [current, setRoute] = useState(route);
  const [appearance, setAppearance] = usePref<Theme>('theme', 'system');
  const ThemeIcon = appearance === 'dark' ? Moon : appearance === 'light' ? Sun : Monitor;
  useEffect(() => {
    const listener = () => setRoute(route());
    addEventListener('hashchange', listener);
    return () => removeEventListener('hashchange', listener);
  }, []);
  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { document.documentElement.dataset.theme = appearance === 'system' ? system.matches ? 'dark' : 'light' : appearance; };
    apply();
    system.addEventListener('change', apply);
    return () => system.removeEventListener('change', apply);
  }, [appearance]);
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !w.dialog) {
        event.preventDefault();
        w.setDialog({ type: 'search' });
      }
    };
    addEventListener('keydown', listener);
    return () => removeEventListener('keydown', listener);
  }, [w]);
  return <div className="app">
    <a className="skip-link" href="#main" onClick={e => { e.preventDefault(); const main = document.querySelector('main'); if (main) { main.tabIndex = -1; main.focus(); } }}>Skip to content</a>
    <header className="topbar">
      <a className="brand" href="#/" aria-label="RoboPaper Overview"><img src="/mark.svg" alt="" width="34" height="34" /><strong>RoboPaper</strong></a>
      <span className="top-divider" />
      <nav aria-label="Main navigation">
        <a href="#/" className={current.page === 'overview' ? 'active' : ''} aria-current={current.page === 'overview' ? 'page' : undefined}><LibraryBig size={16} />Overview</a>
        <a href={w.library.papers.some(p => p.id === w.lastPaper) ? '#/reader/' + encodeURIComponent(w.lastPaper) : '#/reader'} className={current.page === 'reader' ? 'active' : ''} aria-current={current.page === 'reader' ? 'page' : undefined}><BookOpen size={16} />Reader</a>
      </nav>
      <div className="top-actions">
        {current.page !== 'reader' && <SearchButton label="Quick search" />}
        <details className="dropdown theme-select"><summary aria-label="Theme"><ThemeIcon size={18} /></summary><div className="dropdown-panel">
          {(['light', 'dark', 'system'] as const).map(t => <button key={t} className={t === appearance ? 'on' : ''} onClick={e => {
            setAppearance(t); e.currentTarget.closest('details')?.removeAttribute('open');
          }}>{t[0].toUpperCase() + t.slice(1)}</button>)}
        </div></details>
        <button className="header-add subtle" onClick={w.add}><Plus size={16} />Add paper</button>
        <a href="#/settings" className={`icon-button settings-link ${current.page === 'settings' ? 'on' : ''}`} aria-label="Settings" title="Settings"><SettingsIcon size={18} /></a>
      </div>
    </header>
    {w.isDemo && current.page !== 'settings' && <div className="demo-banner"><div><GitFork size={15} /><span>You’re viewing the read-only example library.</span></div><a href="#/settings">Connect GitHub</a></div>}
    <Suspense fallback={<main className="empty"><p>Loading workspace…</p></main>}>
      {current.page === 'settings' ? <Settings theme={appearance} setTheme={setAppearance} /> : current.page === 'reader' ? <Reader id={current.id} /> : <Overview />}
      {w.dialog && <LibraryDialog key={w.dialog.type + (w.dialog.paper?.id ?? '') + (w.dialog.category ?? '')} spec={w.dialog} />}
    </Suspense>
    {w.toast && <div role={w.toast.error ? 'alert' : 'status'} className={`toast ${w.toast.error ? 'failed' : ''}`}>{w.toast.error ? <CircleAlert size={18} /> : <CircleCheck size={18} />}<span>{w.toast.text}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => w.notify('')}><X size={16} /></button></div>}
  </div>;
}

createRoot(document.getElementById('root')!).render(<WorkspaceProvider><App /></WorkspaceProvider>);
