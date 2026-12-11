import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const Ctx = createContext(null)

/** A tiny cache-invalidation counter: after any write, call refresh() and every useQuery re-fetches. */
export function DataProvider({ children }) {
  const [version, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((v) => v + 1), [])
  const value = useMemo(() => ({ version, refresh }), [version, refresh])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useData = () => useContext(Ctx)

/**
 * useQuery(fn, deps): runs fn() on mount, when deps change, and after every refresh().
 * Keeps the previous data on screen while reloading so the UI never flickers back to a skeleton.
 */
export function useQuery(fn, deps = []) {
  const { version } = useData()
  const [state, setState] = useState({ data: null, error: null, loading: true })
  useEffect(() => {
    let alive = true
    fn()
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => {
        if (error?.status === 401) window.dispatchEvent(new Event('hf:unauthorized'))
        if (alive) setState((s) => ({ data: s.data, error, loading: false }))
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ...deps])
  return state
}
