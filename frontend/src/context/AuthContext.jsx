import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'

const Ctx = createContext(null)
const getToken = () => {
  try {
    return localStorage.getItem('hf_token')
  } catch {
    return null
  }
}
const setToken = (t) => {
  try {
    if (t) localStorage.setItem('hf_token', t)
    else localStorage.removeItem('hf_token')
  } catch {
    /* ignore */
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let alive = true
    if (!getToken()) {
      setReady(true)
      return
    }
    api.auth
      .me()
      .then((u) => alive && setUser(u))
      .catch(() => setToken(null))
      .finally(() => alive && setReady(true))
    return () => {
      alive = false
    }
  }, [])

  const accept = useCallback(({ token, user: u }) => {
    setToken(token)
    setUser(u)
    return u
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  // Any request that comes back 401 (expired token) signs the user out.
  useEffect(() => {
    const on = () => logout()
    window.addEventListener('hf:unauthorized', on)
    return () => window.removeEventListener('hf:unauthorized', on)
  }, [logout])

  const value = useMemo(
    () => ({
      user,
      ready,
      login: async (body) => accept(await api.auth.login(body)),
      register: async (body) => accept(await api.auth.register(body)),
      demo: async (lang) => accept(await api.auth.demo(lang)),
      updateProfile: async (body) => setUser(await api.auth.updateMe(body)),
      logout,
    }),
    [user, ready, accept, logout],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)
