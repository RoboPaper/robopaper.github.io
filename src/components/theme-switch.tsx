import { Check, Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTheme } from '@/context/theme-provider'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export function ThemeSwitch({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme()
  const mode = theme === 'system' ? 'System' : theme === 'dark' ? 'Dark' : 'Light'

  return (
    <Tooltip>
      <DropdownMenu modal={false}>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <button type="button" className={cn('app-account-action', className)} aria-label="Toggle theme">
              <span className="app-theme-icon" aria-hidden="true">
                <Sun className="app-theme-sun" />
                <Moon className="app-theme-moon" />
              </span>
            </button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <DropdownMenuContent align='end' side='top' sideOffset={8}>
          <DropdownMenuItem onClick={() => setTheme('light')}>
            Light{' '}
            <Check
              size={14}
              className={cn('ms-auto', theme !== 'light' && 'hidden')}
            />
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme('dark')}>
            Dark
            <Check
              size={14}
              className={cn('ms-auto', theme !== 'dark' && 'hidden')}
            />
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTheme('system')}>
            System
            <Check
              size={14}
              className={cn('ms-auto', theme !== 'system' && 'hidden')}
            />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <TooltipContent side='top' sideOffset={8}>Theme: {mode} · Change theme</TooltipContent>
    </Tooltip>
  )
}
