import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { SidebarMenu } from '../ui/sidebar';

/** A single selection surface moves between existing navigation links. */
export function SidebarNavigation({ active, children }: { active: string; children: ReactNode }) {
  const menu = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const root = menu.current;
    if (!root) return;
    const measure = () => {
      const selected = root.querySelector<HTMLElement>('[data-active="true"]');
      if (!selected) { root.style.setProperty('--nav-opacity', '0'); return; }
      const rect = selected.getBoundingClientRect();
      root.style.setProperty('--nav-y', `${rect.top - root.getBoundingClientRect().top}px`);
      root.style.setProperty('--nav-height', `${rect.height}px`);
      root.style.setProperty('--nav-opacity', '1');
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [active]);
  return <SidebarMenu ref={menu} className="workspace-navigation">
    <li className="navigation-selection" aria-hidden="true" />
    {children}
  </SidebarMenu>;
}
