import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import CountUp from './CountUp.jsx'
import { useT } from '../i18n/index.js'

export default function CelebrationModal({ celebration, onClose }) {
  const reduce = useReducedMotion()
  const { t } = useT()

  return (
    <AnimatePresence>
      {celebration && (
        <motion.div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 px-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
            transition={{ duration: 0.2 }}
            className="relative flex w-full max-w-[300px] flex-col items-center text-center"
          >
            <div className="flex items-baseline gap-1.5 font-display font-bold">
              <CountUp value={celebration.streak} className="text-5xl leading-none tabular-nums text-brand-300" />
              <span className="text-lg text-muted">{t('celebration.streakLabel', celebration.streak)}</span>
            </div>

            {celebration.newBest && (
              <p className="mt-3 rounded-full border border-line px-3 py-1 text-xs font-semibold text-zinc-300">
                {t('celebration.newBest')}
              </p>
            )}

            <p className="mt-4 text-sm text-muted">{t('celebration.sub')}</p>

            <button className="btn-brand mt-8 w-full" onClick={onClose}>
              {t('celebration.go')}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
