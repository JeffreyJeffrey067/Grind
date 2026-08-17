import { useEffect } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'

const STYLE = {
  'adjust-up': { border: '#facc1555', accent: '#facc15', icon: '📈' },
  'adjust-down': { border: '#a78bfa55', accent: '#a78bfa', icon: '📉' },
  best: { border: '#facc1555', accent: '#facc15', icon: '🏆' },
}

function ConfettiBurst({ color }) {
  const reduce = useReducedMotion()
  const pieces = Array.from({ length: 24 })
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((_, i) => {
        const angle = (i / pieces.length) * Math.PI * 2
        const dist = 90 + (i % 5) * 25
        const x = Math.cos(angle) * dist
        const y = Math.sin(angle) * dist - 30
        const size = 5 + (i % 4) * 3
        return (
          <motion.span
            key={i}
            initial={reduce ? { opacity: 0 } : { x: 0, y: 0, opacity: 1, rotate: 0 }}
            animate={{ x, y, opacity: 0, rotate: 360 }}
            transition={{ duration: 1, ease: 'easeOut' }}
            className="absolute left-1/2 top-1/3 block rounded-[2px]"
            style={{ width: size, height: size, background: color, boxShadow: `0 0 6px ${color}` }}
          />
        )
      })}
    </div>
  )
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
      {toast.kind === 'best' && <ConfettiBurst color={style.accent} />}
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