import { useEffect } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'

const COPY = {
  'adjust-up': (t) => `Meta de "${t.habitNome}" subiu de ${t.metaAnterior} para ${t.metaNova}. A zona de conforto acabou.`,
  'adjust-down': (t) => `Meta de "${t.habitNome}" desceu de ${t.metaAnterior} para ${t.metaNova}. Não dramatizes — volta ao trabalho.`,
  best: (t) => `Novo recorde em "${t.habitNome}": ${t.streak} dias. Isto é Grind.`,
}

const STYLE = {
  'adjust-up': { border: '#fb923c55', accent: '#fb923c', icon: '📈' },
  'adjust-down': { border: '#38bdf855', accent: '#38bdf8', icon: '📉' },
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
  const dismissToast = useStore((s) => s.dismissToast)
  const style = STYLE[toast.kind]

  useEffect(() => {
    const t = setTimeout(() => dismissToast(toast.id), 4000)
    return () => clearTimeout(t)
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
            {toast.kind === 'adjust-up' && 'Ajuste de meta'}
            {toast.kind === 'adjust-down' && 'Ajuste de meta'}
            {toast.kind === 'best' && 'Recorde batido'}
          </p>
          <p className="mt-0.5 text-sm text-zinc-300">{COPY[toast.kind](toast)}</p>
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