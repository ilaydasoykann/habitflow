import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { parseISO } from 'date-fns'
import en from '../i18n/en'
import tr from '../i18n/tr'

const dict = { en, tr }
const Ctx = createContext(null)

const initialLang = () => {
  try {
    const saved = localStorage.getItem('hf_lang')
    if (saved === 'tr' || saved === 'en') return saved
  } catch {
    /* ignore */
  }
  return (navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en'
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initialLang)

  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem('hf_lang', lang)
    } catch {
      /* ignore */
    }
  }, [lang])

  const t = useCallback(
    (key, params) => {
      let s = dict[lang][key] ?? dict.en[key] ?? key
      if (params) s = s.replace(/\{(\w+)\}/g, (_, k) => (params[k] ?? ''))
      return s
    },
    [lang],
  )

  const value = useMemo(() => {
    const locale = lang === 'tr' ? 'tr-TR' : 'en-GB'
    return {
      lang,
      locale,
      setLang: setLangState,
      t,
      /** weekday name for a JS weekday number (0 = Sunday) */
      weekday: (d, style = 'short') => new Intl.DateTimeFormat(locale, { weekday: style }).format(new Date(2024, 0, 7 + d)),
      /** format a yyyy-MM-dd string */
      date: (ds, opts = { day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat(locale, opts).format(parseISO(ds)),
    }
  }, [lang, t])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useI18n = () => useContext(Ctx)
