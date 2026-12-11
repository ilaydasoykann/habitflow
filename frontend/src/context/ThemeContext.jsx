import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const Ctx = createContext(null)
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    try {
      return localStorage.getItem('hf_theme') || 'system'
    } catch {
      return 'system'
    }
  })
  const [systemDark, setSystemDark] = useState(() => media().matches)

  useEffect(() => {
    const m = media()
    const on = (e) => setSystemDark(e.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])

  const resolved = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolved === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#0d1210' : '#f7f5ef')
  }, [resolved])

  const setTheme = useCallback((v) => {
    setThemeState(v)
    try {
      localStorage.setItem('hf_theme', v)
    } catch {
      /* ignore */
    }
  }, [])

  const value = useMemo(() => ({ theme, resolved, setTheme, toggle: () => setTheme(resolved === 'dark' ? 'light' : 'dark') }), [theme, resolved, setTheme])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useTheme = () => useContext(Ctx)

/** Chart libraries need real colour strings, so read the CSS variables for the active theme. */
export function useChartColors() {
  const { resolved } = useTheme()
  return useMemo(() => {
    const get = (name) => `rgb(${getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/).join(',')})`
    return { brand: get('--brand'), accent: get('--accent'), muted: get('--muted'), line: get('--line'), ink: get('--ink'), surface: get('--surface'), danger: get('--danger') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolved])
}
