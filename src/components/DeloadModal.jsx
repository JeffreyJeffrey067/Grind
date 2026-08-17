import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'

export default function DeloadModal({ pending, onAccept, onDecline }) {
  const reduce = useReducedMotion()
  const { t } = useT()
  const habit = useStore((s) => s.habits.find((h) => h.id === pending?.habitId))

  return (
    <AnimatePresence>
      {pending && (
        <motion.div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 px-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background: 'radial-gradient(closest-side, rgba(167,139,250,0.28), transparent 70%)',
              filter: 'blur(30px)',
            }}
          />

          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
            className="relative w-full max-w-sm text-center"
          >
            <span className="text-4xl">😮‍💨</span>
            <h2 className="mt-4 font-display text-2xl font-extrabold leading-snug">
              {t('deload.title')}
            </h2>
            <p className="mt-2 text-sm text-muted">{t('deload.sub')}</p>

            {habit && (
              <div className="mt-5 rounded-2xl border border-line bg-panel p-3 text-left">
                <p className="text-xs font-semibold text-zinc-300">
                  {habit.icone} {habit.nome}
                </p>
                <p className="mt-1 text-sm font-extrabold tabular-nums text-brand-300">
                  {t('deload.avg', pending.metrics.avg7, pending.metrics.delta)}
                </p>
                <p className="mt-1 text-xs text-muted">{t('deload.metaLine', pending.metaAnterior, pending.metaNova)}</p>
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2.5">
              <button className="btn-brand w-full" onClick={onAccept}>
                {t('deload.accept')}
              </button>
              <button className="btn-outline-brand w-full" onClick={onDecline}>
                {t('deload.decline')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}