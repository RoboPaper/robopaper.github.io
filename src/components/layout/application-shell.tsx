import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { WorkspaceBackground } from '../background/WorkspaceBackground';
import { GitFork } from 'lucide-react';
import { usePref } from '@/app/preferences';
import { useWorkspace } from '@/app/workspace';
import { LayoutProvider } from '@/context/layout-provider';
import { AppSidebar } from './app-sidebar';
import { Header } from './header';
import { SearchButton } from '../Controls';
import { ThemeSwitch } from '../theme-switch';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { SidebarInset, SidebarProvider } from '../ui/sidebar';
import { SidebarResizeHandle } from './sidebar-resize';
import { navigationWidth, NAVIGATION_DEFAULT, NAVIGATION_RAIL } from './navigation-size';

export type WorkspacePage = 'overview' | 'library' | 'reader' | 'settings';

export function ApplicationShell({ page, id, children }: { page: WorkspacePage; id?: string; children: ReactNode }) {
  const w = useWorkspace();
  const [savedOpen, setOpen] = usePref('library-open', true);
  const [sidebarWidth] = usePref('library-width', NAVIGATION_DEFAULT);
  const [compactWindow, setCompactWindow] = useState(() => matchMedia('(min-width: 768px) and (max-width: 1099px)').matches);
  const [compactOpen, setCompactOpen] = useState(false);
  useEffect(() => { const query=matchMedia('(min-width: 768px) and (max-width: 1099px)'); const update=()=>{setCompactWindow(query.matches);setCompactOpen(false);}; query.addEventListener('change',update);return()=>query.removeEventListener('change',update); },[]);
  const open = compactWindow ? compactOpen : savedOpen;
  const width = navigationWidth(sidebarWidth);
  return <LayoutProvider>
    <WorkspaceBackground />
    <SidebarProvider className="research-shell" open={open} onOpenChange={compactWindow ? setCompactOpen : setOpen} style={{'--navigation-panel-width': `${width}px`, '--sidebar-width': 'var(--navigation-panel-width)', '--sidebar-width-icon': `${NAVIGATION_RAIL}px`} as CSSProperties}>
      <a className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-md focus:bg-background focus:p-2" href="#main"
        onClick={event => { event.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to main content</a>
      <AppSidebar page={page} selected={id} resizeHandle={<SidebarResizeHandle />} />
      <SidebarInset className="@container/content min-w-0 has-data-[layout=fixed]:h-svh">
        {page !== 'reader' && <Header fixed={page !== 'settings'}>
          <a href="#/" aria-label="RoboPaper home" className="flex shrink-0 items-center gap-2 md:hidden">
            <img src="/robopaper-icon.svg" alt="" aria-hidden="true" draggable={false} width={24} height={24} className="size-6 dark:hidden" />
            <img src="/robopaper-icon-dark.svg" alt="" aria-hidden="true" draggable={false} width={24} height={24} className="hidden size-6 dark:block" />
            <span className="text-sm font-semibold tracking-tight">RoboPaper</span>
          </a>
          <SearchButton className="me-auto" />
          {w.activity && <span role="status" className="flex min-w-0 max-w-24 items-center gap-1.5 truncate text-xs text-muted-foreground sm:max-w-none sm:gap-2 sm:text-sm">
            <span className="size-1.5 animate-pulse rounded-full bg-primary" />{w.activity}
          </span>}
          {w.restoring && <Badge variant="secondary" className="max-[374px]:hidden">Connecting…</Badge>}
          <ThemeSwitch />
          <Button variant="ghost" size="icon" className="rounded-md" asChild>
            <a href="#/settings" aria-label={w.client ? 'GitHub connected' : 'Connect GitHub'} title={w.client ? 'GitHub connected' : 'Connect GitHub'}><GitFork /></a>
          </Button>
        </Header>}
        {children}
      </SidebarInset>
    </SidebarProvider>
  </LayoutProvider>;
}