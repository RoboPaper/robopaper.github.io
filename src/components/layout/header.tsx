import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { SidebarTrigger } from '@/components/ui/sidebar'

type HeaderProps = ComponentProps<'header'> & { libraryToggle?: boolean }

export function Header({ className, libraryToggle, children, ...props }: HeaderProps) {
  return (
    <header className={cn('topbar', className)} {...props}>
      {libraryToggle && <SidebarTrigger className="library-trigger" title="Toggle library" aria-label="Toggle library" />}
      {children}
    </header>
  )
}
