import './shadcn.css';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { BookOpen, GitFork, LibraryBig, Monitor, Moon, Plus, Settings as SettingsIcon, Sun } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { WorkspaceProvider, useWorkspace } from './app/workspace';
import { usePref } from './app/preferences';
import Overview from './pages/Overview';
import { ThemeProvider, useTheme } from './context/theme-provider';
import { Header } from './components/layout/header';
import { SidebarProvider } from './components/ui/sidebar';
import { Toaster } from './components/ui/sonner';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem } from './components/ui/dropdown-menu';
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
  const { theme: appearance, setTheme: setAppearance } = useTheme();
  const [libraryOpen, setLibraryOpen] = usePref('library-open', true);
  const ThemeIcon = appearance === 'dark' ? Moon : appearance === 'light' ? Sun : Monitor;
  useEffect(() => {
    const listener = () => setRoute(route());
    addEventListener('hashchange', listener);
    return () => removeEventListener('hashchange', listener);
  }, []);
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
  return <SidebarProvider className="app" style={{ '--sidebar-width': 'clamp(192px, 16vw, 228px)' } as CSSProperties} open={libraryOpen} onOpenChange={setLibraryOpen}>
    <a className="skip-link" href="#main" onClick={e => { e.preventDefault(); const main = document.querySelector('main'); if (main) { main.tabIndex = -1; main.focus(); } }}>Skip to content</a>
    <Header libraryToggle={current.page === 'overview'}>
      <a className="brand" href="#/" aria-label="RoboPaper Overview"><img src="/mark.svg" alt="" width="34" height="34" /><strong>RoboPaper</strong></a>
      <span className="top-divider" />
      <nav aria-label="Main navigation">
        <a href="#/" className={current.page === 'overview' ? 'active' : ''} aria-current={current.page === 'overview' ? 'page' : undefined}><LibraryBig size={16} />Overview</a>
        <a href={w.library.papers.some(p => p.id === w.lastPaper) ? '#/reader/' + encodeURIComponent(w.lastPaper) : '#/reader'} className={current.page === 'reader' ? 'active' : ''} aria-current={current.page === 'reader' ? 'page' : undefined}><BookOpen size={16} />Reader</a>
      </nav>
      <div className="top-actions">
        {current.page !== 'reader' && <SearchButton label="Quick search" />}
        <DropdownMenu><DropdownMenuTrigger className="icon-button" aria-label="Theme"><ThemeIcon size={18} /></DropdownMenuTrigger>
          <DropdownMenuContent align="end"><DropdownMenuRadioGroup value={appearance} onValueChange={value => {
            if (value === 'light' || value === 'dark' || value === 'system') setAppearance(value);
          }}>
            <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup></DropdownMenuContent>
        </DropdownMenu>
        <button className="header-add subtle" onClick={w.add}><Plus size={16} />Add paper</button>
        <a href="#/settings" className={`icon-button settings-link ${current.page === 'settings' ? 'on' : ''}`} aria-label="Settings" title="Settings"><SettingsIcon size={18} /></a>
      </div>
    </Header>
    {w.isDemo && current.page !== 'settings' && <div className="demo-banner"><div><GitFork size={15} /><span>You’re viewing the read-only example library.</span></div><a href="#/settings">Connect GitHub</a></div>}
    <Suspense fallback={<main className="empty"><p>Loading workspace…</p></main>}>
      {current.page === 'settings' ? <Settings theme={appearance} setTheme={setAppearance} /> : current.page === 'reader' ? <Reader id={current.id} /> : <Overview />}
    </Suspense>
    <Suspense fallback={null}>
      {w.dialog && <LibraryDialog key={w.dialog.type + (w.dialog.paper?.id ?? '') + (w.dialog.category ?? '')} spec={w.dialog} />}
    </Suspense>
    <Toaster position="bottom-right" />
  </SidebarProvider>;
}

createRoot(document.getElementById('root')!).render(<ThemeProvider><WorkspaceProvider><App /></WorkspaceProvider></ThemeProvider>);
