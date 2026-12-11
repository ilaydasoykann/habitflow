import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Info, Sparkles, X } from 'lucide-react'
import { ICONS } from '../data/meta'

const Ctx = createContext(null)
const STYLES = {
  success: { icon: CheckCircle2, color: 'text-brand' },
  error: { icon: AlertTriangle, color: 'text-danger' },
  info: { icon: Info, color: 'text-muted' },
  reward: { icon: Sparkles, color: 'text-accent' },
}

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const idRef = useRef(0)

  const dismiss = useCallback((id) => setItems((xs) => xs.filter((x) => x.id !== id)), [])
  const toast = useCallback(
    ({ type = 'success', title, text, icon, duration = 3400 }) => {
      const id = ++idRef.current
      setItems((xs) => [...xs.slice(-3), { id, type, title, text, icon }])
      setTimeout(() => dismiss(id), duration)
    },
    [dismiss],
  )
  const value = useMemo(() => ({ toast }), [toast])

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-4 lg:inset-auto lg:bottom-6 lg:right-6 lg:items-end" aria-live="polite">
        <AnimatePresence initial={false}>
          {items.map((it) => {
            const s = STYLES[it.type] || STYLES.info
            const Icon = (it.icon && ICONS[it.icon]) || s.icon
            return (
              <motion.div
                key={it.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-pop"
                role="status"
              >
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${s.color}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{it.title}</p>
                  {it.text && <p className="text-xs text-muted">{it.text}</p>}
                </div>
                <button onClick={() => dismiss(it.id)} className="text-muted hover:text-ink" aria-label="Close">
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
