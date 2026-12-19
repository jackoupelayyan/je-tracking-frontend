import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export const THEMES = [
  { id: 'violet', label: 'Violet', swatch: ['#8B7CFF', '#4DE8E0', '#F0559F'] },
  { id: 'ocean', label: 'Ocean', swatch: ['#4C9DFF', '#40E0F0', '#9B8CFF'] },
  { id: 'emerald', label: 'Emerald', swatch: ['#34D399', '#5EEAD4', '#A3E635'] },
  { id: 'sunset', label: 'Sunset', swatch: ['#FF7A59', '#FFB547', '#F0559F'] },
  { id: 'mono', label: 'Mono', swatch: ['#8F97B3', '#C3C9DB', '#A7ADC2'] },
] as const
export type ThemeId = (typeof THEMES)[number]['id']

const ThemeContext = createContext<{ theme: ThemeId; setTheme: (t: ThemeId) => void } | null>(null)
const KEY = 'je-theme'

function initialTheme(): ThemeId {
  const saved = localStorage.getItem(KEY)
  return THEMES.some((t) => t.id === saved) ? (saved as ThemeId) : 'violet'
}

/** Applies the theme to <html data-theme> and remembers it. Also flags slow devices so glass uses less blur. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeId>(initialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(KEY, theme)
  }, [theme])

  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number }
    const slow = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4
    document.documentElement.classList.toggle('low-power', slow)
  }, [])

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider')
  return ctx
}
