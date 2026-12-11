import { BookOpen, LibraryBig, LayoutDashboard, PanelLeftClose, Settings } from 'lucide-react';
import type { ReactNode } from 'react';
import { useWorkspace } from '@/app/workspace';
import { cn } from '@/lib/utils';
import { Explorer } from '../Explorer';
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from '../ui/sidebar';
import type { WorkspacePage } from './application-shell';
import { SidebarNavigation } from './sidebar-navigation';
import { IconRail } from './icon-rail';

export function AppSidebar({ page, selected, embedded = false, className, resizeHandle }: {
  page: WorkspacePage; selected?: string; embedded?: boolean; className?: string; resizeHandle?: ReactNode;
}) {
  const w = useWorkspace();
  const { setOpenMobile, isMobile, state, toggleSidebar } = useSidebar();
  const readerLink = w.library.papers.some(p => p.id === w.lastPaper) ? '#/reader/' + encodeURIComponent(w.lastPaper) : '#/reader';
  function openOverview() { w.setScope('all'); w.setTag(''); setOpenMobile(false); }
  // Expanded and collapsed are exclusive: a rail is never rendered beside the menu.
  const collapsed = !embedded && !isMobile && state === 'collapsed';
  return (
    <Sidebar variant="inset" collapsible={embedded ? 'none' : 'icon'}
      className={embedded ? 'relative w-full min-w-0' : undefined} wrapperClassName={className} resizeHandle={resizeHandle}>
      {collapsed ? (
        <IconRail page={page} readerLink={readerLink} onLibrary={openOverview} />
      ) : (
      <div className="navigation-panel" id="navigation-panel">
      <SidebarHeader>
        <div className="nav-brand-row">
          <a href="#/" onClick={openOverview} aria-label="RoboPaper home" className="nav-brand">
            <img src="/robopaper-horizontal-editable.svg" alt="" aria-hidden="true" draggable={false} width={410} height={96}
              className="navigation-brand-full h-6 w-auto max-w-full object-contain object-left dark:hidden" />
            <img src="/robopaper-horizontal-dark.svg" alt="" aria-hidden="true" draggable={false} width={410} height={96}
              className="navigation-brand-full hidden h-6 w-auto max-w-full object-contain object-left dark:block" />
            <img src="/robopaper-icon.svg" alt="" aria-hidden="true" draggable={false} width={32} height={32}
              className="navigation-brand-icon hidden size-6 object-contain dark:hidden" />
            <img src="/robopaper-icon-dark.svg" alt="" aria-hidden="true" draggable={false} width={32} height={32}
              className="navigation-brand-icon hidden size-6 object-contain dark:block" />
          </a>
          {!embedded && (
            <button type="button" className="nav-collapse" onClick={toggleSidebar}
              aria-label="Collapse navigation" aria-controls="navigation-panel" aria-expanded="true">
              <PanelLeftClose />
            </button>
          )}
        </div>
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
        <p className={cn('truncate px-2 py-1 text-xs text-muted-foreground', embedded && 'border-t pt-3')}>
          {w.client ? 'Private library connected' : 'GitHub disconnected'}
        </p>
      </SidebarFooter>
      </div>
      )}
    </Sidebar>
  );
}