import { useEffect } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'

const STYLE = {
  'adjust-up': { border: '#facc1555', accent: '#facc15', icon: '📈' },
  'adjust-down': { border: '#a78bfa55', accent: '#a78bfa', icon: '📉' },
  best: { border: '#facc1555', accent: '#facc15', icon: '🏆' },
}

function Toast({ toast }) {
  const reduce = useReducedMotion()
  const { t } = useT()
  const dismissToast = useStore((s) => s.dismissToast)
  const style = STYLE[toast.kind]

  const title = toast.kind === 'best' ? t('toast.bestTitle') : t('toast.adjustUpTitle')
  const body =
    toast.kind === 'best'
      ? t('toast.best', toast.habitNome, toast.streak)
      : toast.kind === 'adjust-down'
        ? t('toast.adjustDown', toast.habitNome, toast.metaAnterior, toast.metaNova)
        : t('toast.adjustUp', toast.habitNome, toast.metaAnterior, toast.metaNova)

  useEffect(() => {
    const tmr = setTimeout(() => dismissToast(toast.id), 4000)
    return () => clearTimeout(tmr)
  }, [toast.id])

  return (
    <motion.div
      layout
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      onClick={() => dismissToast(toast.id)}
      className="relative mx-4 w-[calc(100%-2rem)] cursor-pointer rounded-2xl border bg-panel2/95 p-4 backdrop-blur"
      style={{ borderColor: style.border }}
    >
      <div className="flex items-start gap-3">
        <span className="text-2xl">{style.icon}</span>
        <div>
          <p className="text-sm font-bold" style={{ color: style.accent }}>
            {title}
          </p>
          <p className="mt-0.5 text-sm text-zinc-300">{body}</p>
        </div>
      </div>
    </motion.div>
  )
}

export default function ToastContainer() {
  const toasts = useStore((s) => s.toasts)
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2">
      <AnimatePresence>
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} />
        ))}
      </AnimatePresence>
    </div>
  )
}