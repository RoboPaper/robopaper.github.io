import type { ComponentProps, ReactNode } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ActionButton({ className, active, icon = false, size, children, ...props }: ComponentProps<'button'> & { active?: boolean; icon?: boolean; size?: 'sm' }) {
  return <button type="button" className={cn('action-button', icon && 'action-button--icon', size === 'sm' && 'action-button--sm', className)} data-active={active ? 'true' : undefined} {...props}>{children}</button>;
}

export function SearchButton({ onClick, className, compact = false }: { onClick: () => void; className?: string; compact?: boolean }) {
  return <button type="button" className={cn('action-button v1-search', className)} onClick={onClick} aria-label="Search papers" title="Search papers · ⌘K / Ctrl+K">
    <Search aria-hidden="true" />
    <span>Search papers</span>
    {!compact && <kbd>⌘K</kbd>}
  </button>;
}

export function PrimaryAction({ className, children, ...props }: ComponentProps<'button'>) {
  return <button type="button" className={cn('primary-action', className)} {...props}>{children}</button>;
}

export function CardLink({ className, children, ...props }: ComponentProps<'a'>) {
  return <a className={cn('v1-card-link', className)} {...props}>{children}</a>;
}

export function CardHead({ label, icon, aside }: { label: string; icon?: ReactNode; aside?: ReactNode }) {
  return <div className="v1-card-head"><h2 className="v1-card-label">{icon}{label}</h2>{aside}</div>;
}
