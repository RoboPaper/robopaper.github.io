import type { ReactNode } from 'react';
import { LiquidBackground } from '../background/LiquidBackground';
import { LayoutProvider } from '@/context/layout-provider';
import { FloatingSidebar } from './app-sidebar';

export type WorkspacePage = 'overview' | 'library' | 'reader' | 'settings';

export function ApplicationShell({ page, id, children }: { page: WorkspacePage; id?: string; children: ReactNode }) {
  return <LayoutProvider>
    <LiquidBackground />
    <a className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-md focus:bg-background focus:p-2" href="#main"
      onClick={event => { event.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to main content</a>
    <FloatingSidebar page={page} selected={id}>{children}</FloatingSidebar>
  </LayoutProvider>;
}
