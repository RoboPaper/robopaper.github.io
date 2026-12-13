import { BookOpen, LayoutDashboard, LibraryBig, Menu, Settings } from 'lucide-react';
import { useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { usePref } from '@/app/preferences';
import { useWorkspace } from '@/app/workspace';
import { Explorer } from '../Explorer';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../ui/sheet';
import { SidebarProvider, useSidebar } from '../ui/sidebar';
import { ThemeSwitch } from '../theme-switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';
import type { WorkspacePage } from './application-shell';

function Brand() {
  const base = import.meta.env.BASE_URL;
  return <a href="#/" className="app-brand-link" aria-label="RoboPaper home">
    <span className="app-brand-mark" aria-hidden="true">
      <img className="app-brand-icon app-brand-icon-light" src={`${base}robopaper-icon.svg`} alt="" width="38" height="38" />
      <img className="app-brand-icon app-brand-icon-dark" src={`${base}robopaper-icon-dark.svg`} alt="" width="38" height="38" />
    </span>
    <span className="app-brand-copy">
      <span className="app-brand-name">RoboPaper</span>
      <span className="app-brand-workspace">Research workspace</span>
    </span>
  </a>;
}

function NavItem({ href, label, active, icon, onClick, badge }: { href: string; label: string; active: boolean; icon: ReactNode; onClick?: () => void; badge?: string }) {
  return <a className="app-nav-item" href={href} aria-label={label} aria-current={active ? 'page' : undefined} data-active={active ? 'true' : undefined} onClick={onClick} title={label}>
    {icon}<span className="app-nav-label">{label}</span>{badge && <span className="app-nav-badge">{badge}</span>}
  </a>;
}

function SidebarContents({ page, selected, onNavigate }: { page: WorkspacePage; selected?: string; onNavigate?: () => void }) {
  const w = useWorkspace();
  const readerId = selected ?? w.openTabs[0] ?? w.lastPaper;
  const readerPaper = w.library.papers.find(p => p.id === readerId);
  const readerLink = readerPaper ? '#/reader/' + encodeURIComponent(readerPaper.id) : '#/reader';
  const openOverview = () => { w.setScope('all'); w.setTag(''); onNavigate?.(); };
  return <div className="app-sidebar-inner">
    <div className="app-brand">
      <Brand />
    </div>
    <div className="app-sidebar-scroll">
      <p className="app-side-label">Workspace</p>
      <nav className="app-nav" aria-label="Main workspace">
        <NavItem href="#/" label="Overview" icon={<LayoutDashboard />} active={page === 'overview'} onClick={openOverview} />
        <NavItem href="#/library" label="Library" icon={<LibraryBig />} active={page === 'library'} onClick={() => { w.setScope('all'); w.setTag(''); onNavigate?.(); }} badge={String(w.library.papers.length)} />
        <NavItem href={readerLink} label="Reader" icon={<BookOpen />} active={page === 'reader'} onClick={() => { if (readerId) w.open(readerId); onNavigate?.(); }} />
      </nav>
      <div className="app-collections">
        <Explorer selected={page === 'reader' ? selected : undefined} onActivate={() => onNavigate?.()} />
      </div>
    </div>
    <div className="app-sidebar-footer">
      <div className="app-account-footer">
        <a className="app-profile" href="#/settings" aria-label={w.account ? `Workspace profile: ${w.account}` : 'Workspace profile'} title={w.account ?? 'Workspace profile'} onClick={() => onNavigate?.()}>
          <span className="app-avatar" aria-hidden="true">{(w.account ?? 'RP').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'RP'}</span>
          <span className="app-profile-copy"><span className="app-profile-name">{w.account ?? 'Workspace profile'}</span><span className="app-profile-status">{w.client ? 'Private library connected' : 'GitHub disconnected'}</span></span>
        </a>
        <div className="app-account-actions" role="group" aria-label="Account actions">
          <ThemeSwitch />
          <Tooltip>
            <TooltipTrigger asChild>
              <a className="app-account-action" href="#/settings" aria-label="Settings" aria-current={page === 'settings' ? 'page' : undefined} onClick={() => onNavigate?.()}>
                <Settings aria-hidden="true" />
              </a>
            </TooltipTrigger>
            <TooltipContent side='top' sideOffset={8}>Settings</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  </div>;
}

function MobileBar() {
  const { setOpenMobile } = useSidebar();
  return <div className="app-mobile-bar surface-panel">
    <Brand />
    <button type="button" className="app-mobile-menu" aria-label="Open workspace navigation" onClick={() => setOpenMobile(true)}><Menu /></button>
  </div>;
}

function MobileSidebar({ page, selected }: { page: WorkspacePage; selected?: string }) {
  const { openMobile, setOpenMobile } = useSidebar();
  return <Sheet open={openMobile} onOpenChange={setOpenMobile}>
    <SheetContent side="left" className="app-mobile-sidebar" data-slot="sidebar">
      <SheetHeader className="sr-only"><SheetTitle>Workspace navigation</SheetTitle><SheetDescription>Overview, Library, Reader and collections.</SheetDescription></SheetHeader>
      <SidebarContents page={page} selected={selected} onNavigate={() => setOpenMobile(false)} />
    </SheetContent>
  </Sheet>;
}

const SIDEBAR_MIN = 248;
const SIDEBAR_MAX = 380;
const clampSidebar = (value: number) => Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, value));

export function FloatingSidebar({ page, selected, children }: { page: WorkspacePage; selected?: string; children: ReactNode }) {
  const [storedWidth, setStoredWidth] = usePref('app-sidebar-width', 292);
  const [resizing, setResizing] = useState(false);
  const dragStart = useRef<{ x: number; width: number } | null>(null);
  const width = clampSidebar(Number.isFinite(storedWidth) ? storedWidth : 292);
  const startResize = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = { x: event.clientX, width };
    setResizing(true);
  };
  const moveResize = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    setStoredWidth(clampSidebar(dragStart.current.width + event.clientX - dragStart.current.x));
  };
  const endResize = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    dragStart.current = null;
    setResizing(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  const resizeWithKeyboard = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    setStoredWidth(clampSidebar(width + (event.key === 'ArrowRight' ? 8 : -8)));
  };
  return <SidebarProvider className="app-provider" defaultOpen>
    <div className="app-shell" data-resizing={resizing ? 'true' : undefined} style={{ '--app-sidebar-width': `${width}px` } as CSSProperties}>
      <aside className="app-sidebar surface-panel" aria-label="Workspace navigation" data-slot="sidebar" data-state="expanded">
        <SidebarContents page={page} selected={selected} />
        <div className="app-sidebar-resize" role="separator" aria-label="Resize navigation" aria-orientation="vertical" aria-valuemin={SIDEBAR_MIN} aria-valuemax={SIDEBAR_MAX} aria-valuenow={width} tabIndex={0} title="Drag to resize · double-click to reset"
          onPointerDown={startResize} onPointerMove={moveResize} onPointerUp={endResize} onPointerCancel={endResize} onDoubleClick={() => setStoredWidth(292)} onKeyDown={resizeWithKeyboard} />
      </aside>
      <MobileSidebar page={page} selected={selected} />
      <MobileBar />
      <div className="app-workspace">{children}</div>
    </div>
  </SidebarProvider>;
}
