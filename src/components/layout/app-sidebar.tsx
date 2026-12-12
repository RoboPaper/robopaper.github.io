import { BookOpen, ChevronRight, LayoutDashboard, LibraryBig, Menu, PanelLeftClose, PanelLeftOpen, Settings } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { usePref } from '@/app/preferences';
import { useWorkspace } from '@/app/workspace';
import { Explorer } from '../Explorer';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../ui/sheet';
import { SidebarProvider, useSidebar } from '../ui/sidebar';
import { ThemeSwitch } from '../theme-switch';
import { NowReadingCard } from '../v1/NowReading';
import type { WorkspacePage } from './application-shell';

function Brand({ compact = false }: { compact?: boolean }) {
  return <a href="#/" className="v1-brand-link" aria-label="RoboPaper home">
    <span className="v1-brand-mark" aria-hidden="true">R</span>
    {!compact && <span className="v1-brand-copy">
      <span className="v1-brand-name">RoboPaper</span>
      <span className="v1-brand-workspace">Research workspace</span>
    </span>}
  </a>;
}

function NavItem({ href, label, active, icon, onClick, badge }: { href: string; label: string; active: boolean; icon: ReactNode; onClick?: () => void; badge?: string }) {
  return <a className="v1-nav-item" href={href} aria-label={label} aria-current={active ? 'page' : undefined} data-active={active ? 'true' : undefined} onClick={onClick} title={label}>
    {icon}<span className="v1-nav-label">{label}</span>{badge && <span className="v1-nav-badge">{badge}</span>}
  </a>;
}

function SidebarContents({ page, selected, collapsed, onNavigate, onToggle }: { page: WorkspacePage; selected?: string; collapsed: boolean; onNavigate?: () => void; onToggle?: () => void }) {
  const w = useWorkspace();
  const readerId = selected ?? w.openTabs[0] ?? w.lastPaper;
  const readerLink = w.library.papers.some(p => p.id === readerId) ? '#/reader/' + encodeURIComponent(readerId) : '#/reader';
  const openOverview = () => { w.setScope('all'); w.setTag(''); onNavigate?.(); };
  return <div className="v1-sidebar-inner">
    <div className="v1-brand">
      <Brand compact={collapsed} />
      {!collapsed && <button type="button" className="v1-sidebar-collapse" aria-label="Collapse sidebar" title="Collapse sidebar · ⌘B" onClick={onToggle}><PanelLeftClose /></button>}
    </div>
    <div className="v1-sidebar-scroll">
      <p className="v1-side-label">Workspace</p>
      <nav className="v1-nav" aria-label="Main workspace">
        <NavItem href="#/" label="Overview" icon={<LayoutDashboard />} active={page === 'overview'} onClick={openOverview} />
        <NavItem href="#/library" label="Library" icon={<LibraryBig />} active={page === 'library'} onClick={() => { w.setScope('all'); w.setTag(''); onNavigate?.(); }} badge={String(w.library.papers.length)} />
        <NavItem href={readerLink} label="Reader" icon={<BookOpen />} active={page === 'reader'} onClick={() => { if (readerId) w.open(readerId); onNavigate?.(); }} />
      </nav>
      {page === 'reader' && <NowReadingCard paperId={readerId} />}
      <p className="v1-side-label">Collections</p>
      <div className="v1-collections">
        <Explorer selected={page === 'reader' ? selected : undefined} onActivate={() => onNavigate?.()} />
      </div>
    </div>
    <div className="v1-sidebar-footer">
      <div className="v1-sidebar-footer-row">
        <div className="v1-theme"><ThemeSwitch /></div>
        <a className="v1-nav-item" href="#/settings" aria-current={page === 'settings' ? 'page' : undefined} data-active={page === 'settings' ? 'true' : undefined} title="Settings" onClick={() => onNavigate?.()}><Settings /><span className="v1-nav-label">Settings</span></a>
      </div>
      <a className="v1-profile" href="#/settings" aria-label={w.account ? `Workspace profile: ${w.account}` : 'Workspace profile'} onClick={() => onNavigate?.()}>
        <span className="v1-avatar" aria-hidden="true">{(w.account ?? 'RP').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'RP'}</span>
        <span className="v1-profile-copy"><span className="v1-profile-name">{w.account ?? 'Workspace profile'}</span><span className="v1-profile-status">{w.client ? 'Private library connected' : 'GitHub disconnected'}</span></span>
        <ChevronRight className="v1-profile-chevron" aria-hidden="true" />
      </a>
    </div>
  </div>;
}

function MobileBar() {
  const { setOpenMobile } = useSidebar();
  return <div className="v1-mobile-bar glass-v1" data-flat="true">
    <Brand />
    <button type="button" className="v1-mobile-menu" aria-label="Open workspace navigation" onClick={() => setOpenMobile(true)}><Menu /></button>
  </div>;
}

function MobileSidebar({ page, selected }: { page: WorkspacePage; selected?: string }) {
  const { openMobile, setOpenMobile } = useSidebar();
  return <Sheet open={openMobile} onOpenChange={setOpenMobile}>
    <SheetContent side="left" className="v1-mobile-sidebar" data-slot="sidebar">
      <SheetHeader className="sr-only"><SheetTitle>Workspace navigation</SheetTitle><SheetDescription>Overview, Library, Reader and collections.</SheetDescription></SheetHeader>
      <SidebarContents page={page} selected={selected} collapsed={false} onNavigate={() => setOpenMobile(false)} />
    </SheetContent>
  </Sheet>;
}

const SIDEBAR_MIN = 248;
const SIDEBAR_MAX = 380;
const clampSidebar = (value: number) => Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, value));

export function FloatingSidebar({ page, selected, children }: { page: WorkspacePage; selected?: string; children: ReactNode }) {
  const [collapsed, setCollapsed] = usePref('v1-sidebar-collapsed', false);
  const [storedWidth, setStoredWidth] = usePref('v1-sidebar-width', 292);
  const [resizing, setResizing] = useState(false);
  const dragStart = useRef<{ x: number; width: number } | null>(null);
  const width = clampSidebar(Number.isFinite(storedWidth) ? storedWidth : 292);
  const startResize = (event: React.PointerEvent<HTMLDivElement>) => {
    if (collapsed || event.button !== 0) return;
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
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        setCollapsed(!collapsed);
      }
    };
    addEventListener('keydown', listener);
    return () => removeEventListener('keydown', listener);
  }, [collapsed, setCollapsed]);
  return <SidebarProvider className="v1-provider" defaultOpen>
    <div className="v1-shell" data-collapsed={collapsed ? 'true' : undefined} data-resizing={resizing ? 'true' : undefined} style={{ '--v1-sidebar-width': `${width}px` } as CSSProperties}>
      <aside className="v1-sidebar glass-v1" aria-label="Workspace navigation" data-collapsed={collapsed ? 'true' : undefined} data-slot="sidebar" data-state={collapsed ? 'collapsed' : 'expanded'}>
        <SidebarContents page={page} selected={selected} collapsed={Boolean(collapsed)} onToggle={() => setCollapsed(!collapsed)} />
        <button type="button" className="v1-sidebar-expand" aria-label="Expand sidebar" title="Expand sidebar · ⌘B" onClick={() => setCollapsed(false)}><PanelLeftOpen /></button>
        <div className="v1-sidebar-resize" role="separator" aria-label="Resize navigation" aria-orientation="vertical" aria-valuemin={SIDEBAR_MIN} aria-valuemax={SIDEBAR_MAX} aria-valuenow={width} tabIndex={collapsed ? -1 : 0} title="Drag to resize · double-click to reset"
          onPointerDown={startResize} onPointerMove={moveResize} onPointerUp={endResize} onPointerCancel={endResize} onDoubleClick={() => setStoredWidth(292)} onKeyDown={resizeWithKeyboard} />
      </aside>
      <MobileSidebar page={page} selected={selected} />
      <MobileBar />
      <div className="v1-workspace">{children}</div>
    </div>
  </SidebarProvider>;
}
