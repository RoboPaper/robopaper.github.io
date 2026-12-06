import './styles/index.css';
import './styles/reader.css';
import './styles/glass.css';
import { createRoot } from 'react-dom/client';
import { lazy, Suspense, useEffect, useState } from 'react';
import { WorkspaceProvider, useWorkspace } from './app/workspace';
import Overview from './pages/Overview';
import { ThemeProvider } from './context/theme-provider';
import { ApplicationShell } from './components/layout/application-shell';
import type { WorkspacePage } from './components/layout/application-shell';
import { Toaster } from './components/ui/sonner';

const Reader = lazy(() => import('./pages/Reader'));
const Settings = lazy(() => import('./pages/Settings'));
const LibraryDialog = lazy(() => import('./components/LibraryDialogs').then(module => ({ default: module.LibraryDialog })));

function route(): { page: WorkspacePage; id?: string } {
  const [section, part] = location.hash.replace(/^#\/?/, '').split('/');
  let id = part || undefined;
  try { if (id) id = decodeURIComponent(id); } catch { /* Keep the raw route for unavailable documents. */ }
  return { page: section === 'settings' || section === 'reader' ? section : 'overview', id };
}

function App() {
  const w = useWorkspace();
  const [current, setRoute] = useState(route);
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
  return <>
    <ApplicationShell page={current.page} id={current.id}>
      <Suspense fallback={<main id="main" tabIndex={-1} className="p-4 text-sm text-muted-foreground">Loading workspace…</main>}>
        {current.page === 'settings' ? <Settings section={current.id} /> : current.page === 'reader' ? <Reader id={current.id} /> : <Overview />}
      </Suspense>
    </ApplicationShell>
    <Suspense fallback={null}>
      {w.dialog && <LibraryDialog key={w.dialog.type + (w.dialog.paper?.id ?? '') + (w.dialog.category ?? '')} spec={w.dialog} />}
    </Suspense>
    <Toaster position="bottom-right" />
  </>;
}

createRoot(document.getElementById('root')!).render(<ThemeProvider><WorkspaceProvider><App /></WorkspaceProvider></ThemeProvider>);
