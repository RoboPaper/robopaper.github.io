import './styles/index.css';
import './styles/reader.css';
import './styles/glass.css';
import './styles/motion.css';
import './styles/background.css';
import './styles/materials.css';
import './styles/v1.css';
import './styles/overview.css';
import './styles/liquid-glass-v5.css';
import './styles/controls-v6.css';
import './styles/radius.css';
import { createRoot } from 'react-dom/client';
import { lazy, Suspense, useEffect, useState } from 'react';
import { WorkspaceProvider, useWorkspace } from './app/workspace';
import Overview from './pages/Overview';
import { ThemeProvider } from './context/theme-provider';
import { ApplicationShell } from './components/layout/application-shell';
import type { WorkspacePage } from './components/layout/application-shell';
import { Toaster } from './components/ui/sonner';
import { Skeleton } from './components/ui/skeleton';
import { useVisualReveal } from './hooks/use-visual-reveal';
import { useGlassLighting } from './hooks/use-glass-lighting';

const Library = lazy(() => import('./pages/Library'));
const Reader = lazy(() => import('./pages/Reader'));
const Settings = lazy(() => import('./pages/Settings'));
const LibraryDialog = lazy(() => import('./components/LibraryDialogs').then(module => ({ default: module.LibraryDialog })));

function route(): { page: WorkspacePage; id?: string } {
  const [section, part] = location.hash.replace(/^#\/?/, '').split('/');
  let id = part || undefined;
  try { if (id) id = decodeURIComponent(id); } catch { /* Keep the raw route for unavailable documents. */ }
  return { page: section === 'settings' || section === 'reader' || section === 'library' ? section : 'overview', id };
}

function App() {
  useGlassLighting();
  useVisualReveal();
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
      <Suspense fallback={<main id="main" tabIndex={-1} className="page-content space-y-4" aria-busy="true" aria-label="Loading workspace">
        <span className="sr-only" role="status">Loading workspace…</span><Skeleton className="h-8 w-40" /><Skeleton className="h-24 w-full" />
      </main>}>
        {current.page === 'settings' ? <Settings section={current.id} /> : current.page === 'reader' ? <Reader id={current.id} /> : current.page === 'library' ? <Library /> : <Overview />}
      </Suspense>
    </ApplicationShell>
    <Suspense fallback={null}>
      {w.dialog && <LibraryDialog key={w.dialog.type + (w.dialog.paper?.id ?? '') + (w.dialog.category ?? '') + (w.dialog.mode ?? '')} spec={w.dialog} />}
    </Suspense>
    <Toaster position="bottom-right" />
  </>;
}

createRoot(document.getElementById('root')!).render(<ThemeProvider><WorkspaceProvider><App /></WorkspaceProvider></ThemeProvider>);
