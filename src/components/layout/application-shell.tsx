import type { CSSProperties, ReactNode } from 'react';
import { LiquidBackground } from '../background/LiquidBackground';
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

export type WorkspacePage = 'overview' | 'library' | 'reader' | 'settings';

export function ApplicationShell({ page, id, children }: { page: WorkspacePage; id?: string; children: ReactNode }) {
  const w = useWorkspace();
  const [open, setOpen] = usePref('library-open', true);
  const [sidebarWidth] = usePref('library-width', 256);
  const width = Math.min(420, Math.max(200, Number.isFinite(sidebarWidth) ? sidebarWidth : 256));
  return <LayoutProvider>
    <LiquidBackground />
    <SidebarProvider className="research-shell" open={open} onOpenChange={setOpen} style={{'--sidebar-width': `${width}px`} as CSSProperties}>
      <a className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-md focus:bg-background focus:p-2" href="#main"
        onClick={event => { event.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to main content</a>
      <AppSidebar page={page} selected={id} resizeHandle={<SidebarResizeHandle />} />
      <SidebarInset className="@container/content min-w-0 has-data-[layout=fixed]:h-svh peer-data-[variant=inset]:has-data-[layout=fixed]:h-[calc(100svh-(var(--spacing)*4))]">
        {page !== 'reader' && <Header fixed={page !== 'settings'}>
          <a href="#/" aria-label="RoboPaper home" className="flex shrink-0 items-center gap-2 md:hidden">
            <img src="/robopaper-icon.svg" alt="" aria-hidden="true" draggable={false} width={24} height={24} className="size-6 dark:hidden" />
            <img src="/robopaper-icon-dark.svg" alt="" aria-hidden="true" draggable={false} width={24} height={24} className="hidden size-6 dark:block" />
            <span className="text-sm font-semibold tracking-tight">RoboPaper</span>
          </a>
          <SearchButton className="me-auto" />
          {w.activity && <span role="status" className="flex min-w-0 max-w-24 items-center gap-1.5 truncate text-xs text-muted-foreground sm:max-w-none sm:gap-2 sm:text-sm">
            <span className="size-2 animate-pulse rounded-md bg-primary" />{w.activity}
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
