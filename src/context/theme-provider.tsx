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
  const [theme, saveTheme] = usePref<Theme>('theme', 'dark')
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
    root.style.colorScheme = resolvedTheme

    // Native form controls, scrollbars and browser chrome must follow the
    // resolved theme, not just the user's stored preference.
    document.querySelector("meta[name='color-scheme']")?.setAttribute('content', resolvedTheme)
    document.querySelector("meta[name='theme-color']")?.setAttribute('content', resolvedTheme === 'dark' ? '#0f1011' : '#f6f6f7')
  }, [resolvedTheme])

  return <ThemeContext value={{ theme, resolvedTheme, setTheme }}>{children}</ThemeContext>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within a ThemeProvider')
  return context
}
