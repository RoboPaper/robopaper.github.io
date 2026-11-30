import type { ReactNode } from 'react';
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

export type WorkspacePage = 'overview' | 'reader' | 'settings';

export function ApplicationShell({ page, id, children }: { page: WorkspacePage; id?: string; children: ReactNode }) {
  const w = useWorkspace();
  const [open, setOpen] = usePref('library-open', true);
  const [readerOpen, setReaderOpen] = usePref('reader-left-open', true);
  const reading = page === 'reader';
  return <LayoutProvider>
    <SidebarProvider open={reading ? readerOpen : open} onOpenChange={reading ? setReaderOpen : setOpen}>
      <a className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-md focus:bg-background focus:p-2" href="#main"
        onClick={event => { event.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to main content</a>
      <AppSidebar page={page} selected={id} className={reading ? 'md:hidden' : undefined} />
      <SidebarInset className="@container/content min-w-0 has-data-[layout=fixed]:h-svh peer-data-[variant=inset]:has-data-[layout=fixed]:h-[calc(100svh-(var(--spacing)*4))]">
        <Header fixed={page !== 'settings'} className={reading ? 'shrink-0 border-b bg-background' : undefined}>
          <SearchButton className="me-auto" />
          {w.isDemo && <Badge variant="secondary" className="max-[374px]:hidden">Demo</Badge>}
          <ThemeSwitch />
          <Button variant="ghost" size="icon" className="rounded-full" asChild>
            <a href="#/settings" aria-label={w.client ? 'GitHub connected' : 'Connect GitHub'} title={w.client ? 'GitHub connected' : 'Connect GitHub'}><GitFork /></a>
          </Button>
        </Header>
        {children}
      </SidebarInset>
    </SidebarProvider>
  </LayoutProvider>;
}
