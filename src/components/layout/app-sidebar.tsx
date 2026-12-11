import { BookOpen, LibraryBig, LayoutDashboard, Settings } from 'lucide-react';
import type { ReactNode } from 'react';
import { useWorkspace } from '@/app/workspace';
import { useLayout } from '@/context/layout-provider';
import { cn } from '@/lib/utils';
import { Explorer } from '../Explorer';
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarRail, useSidebar,
} from '../ui/sidebar';
import type { WorkspacePage } from './application-shell';
import { SidebarNavigation } from './sidebar-navigation';

export function AppSidebar({ page, selected, embedded = false, className, resizeHandle }: {
  page: WorkspacePage; selected?: string; embedded?: boolean; className?: string; resizeHandle?: ReactNode;
}) {
  const w = useWorkspace();
  const { variant, collapsible } = useLayout();
  const { setOpenMobile } = useSidebar();
  const readerLink = w.library.papers.some(p => p.id === w.lastPaper) ? '#/reader/' + encodeURIComponent(w.lastPaper) : '#/reader';
  function openOverview() { w.setScope('all'); w.setTag(''); setOpenMobile(false); }
  return (
    <Sidebar variant={variant} collapsible={embedded ? 'none' : collapsible}
      className={embedded ? 'relative w-full min-w-0' : undefined} wrapperClassName={className} resizeHandle={resizeHandle}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="RoboPaper" className="ps-0">
              <a href="#/" onClick={openOverview} aria-label="RoboPaper home">
                <span className="flex min-w-0 items-center group-data-[collapsible=icon]:hidden">
                  <img src="/robopaper-horizontal-editable.svg" alt="" aria-hidden="true" draggable={false} width={410} height={96}
                    className="h-8 w-auto max-w-full shrink-0 object-contain dark:hidden" />
                  <img src="/robopaper-horizontal-dark.svg" alt="" aria-hidden="true" draggable={false} width={410} height={96}
                    className="hidden h-8 w-auto max-w-full shrink-0 object-contain dark:block" />
                </span>
                <span className="hidden items-center group-data-[collapsible=icon]:flex">
                  <img src="/robopaper-icon.svg" alt="" aria-hidden="true" draggable={false}
                    width={32} height={32} className="size-8 shrink-0 object-contain dark:hidden" />
                  <img src="/robopaper-icon-dark.svg" alt="" aria-hidden="true" draggable={false}
                    width={32} height={32} className="hidden size-8 shrink-0 object-contain dark:block" />
                </span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="min-h-0">
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarNavigation active={page}>
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={page === 'overview'} tooltip="Overview">
                <a href="#/" aria-current={page === 'overview' ? 'page' : undefined} onClick={openOverview}>
                  <LayoutDashboard /><span>Overview</span>
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={page === 'library'} tooltip="Library">
                <a href="#/library" aria-current={page === 'library' ? 'page' : undefined} onClick={openOverview}><LibraryBig /><span>Library</span></a>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={page === 'reader'} tooltip="Reader">
                <a href={readerLink} aria-current={page === 'reader' ? 'page' : undefined} onClick={() => setOpenMobile(false)}><BookOpen /><span>Reader</span></a>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarNavigation>
        </SidebarGroup>
        <Explorer selected={selected} className="group-data-[collapsible=icon]:hidden" onActivate={() => {
          setOpenMobile(false);
        }} />
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={page === 'settings'} tooltip="Settings">
              <a href="#/settings" aria-current={page === 'settings' ? 'page' : undefined} onClick={() => setOpenMobile(false)}><Settings /><span>Settings</span></a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <p className={cn('truncate px-2 py-1 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden', embedded && 'border-t pt-3')}>
          {w.client ? 'Private library connected' : 'GitHub disconnected'}
        </p>
      </SidebarFooter>
      {!embedded && <SidebarRail />}
    </Sidebar>
  );
}
