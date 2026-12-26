import { useEffect } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'

function Toast({ toast }) {
  const reduce = useReducedMotion()
  const { t } = useT()
  const dismissToast = useStore((s) => s.dismissToast)

  const title =
    toast.kind === 'milestone'
      ? t('toast.milestoneTitle', toast.streak)
      : toast.kind === 'best'
        ? t('toast.bestTitle')
        : toast.kind === 'adjust-down'
          ? t('toast.adjustDownTitle')
          : t('toast.adjustUpTitle')
  const body =
    toast.kind === 'milestone'
      ? toast.habitNome
      : toast.kind === 'best'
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
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      onClick={() => dismissToast(toast.id)}
      className="relative mx-4 w-[calc(100%-2rem)] cursor-pointer rounded-xl border border-edge bg-panel2 p-4"
    >
      <p className="text-sm font-semibold text-fg">{title}</p>
      <p className="mt-0.5 text-sm text-muted">{body}</p>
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
