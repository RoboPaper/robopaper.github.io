import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import { usePref } from '@/app/preferences'

export type Theme = 'dark' | 'light' | 'system'
type ResolvedTheme = Exclude<Theme, 'system'>
const media = '(prefers-color-scheme: dark)'
const ThemeContext = createContext<{
  theme: Theme
  resolvedTheme: ResolvedTheme
  setTheme: (theme: Theme) => void
} | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [savedTheme, saveTheme] = usePref<Theme>('theme', 'light')
  const theme: Theme = ['light','dark','system'].includes(savedTheme) ? savedTheme : 'light'
  const [, setPdfTheme] = usePref('pdf-theme', 'auto')
  const setTheme = useCallback((value: Theme) => { saveTheme(value); setPdfTheme('auto') }, [saveTheme, setPdfTheme])
  const [systemDark, setSystemDark] = useState(() => matchMedia(media).matches)
  const resolvedTheme = theme === 'system' ? systemDark ? 'dark' : 'light' : theme

  useEffect(() => {
    const query = matchMedia(media)
    const update = () => setSystemDark(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.remove('light', 'dark')
    root.classList.add(resolvedTheme)
    root.dataset.theme = resolvedTheme
  }, [resolvedTheme])

  return <ThemeContext value={{ theme, resolvedTheme, setTheme }}>{children}</ThemeContext>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within a ThemeProvider')
  return context
}
