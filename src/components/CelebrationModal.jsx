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
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background: 'radial-gradient(closest-side, rgba(167,139,250,0.5), rgba(139,92,246,0.12) 55%, transparent 75%)',
              filter: 'blur(20px)',
            }}
          />

          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 240, damping: 22 }}
            className="relative flex flex-col items-center text-center"
          >
            <motion.span
              className="text-6xl"
              animate={reduce ? {} : { scale: [1, 1.12, 1] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            >
              ⚡
            </motion.span>

            <div className="mt-4 flex items-baseline gap-1 font-display font-extrabold">
              <CountUp value={celebration.streak} className="text-6xl leading-none tabular-nums text-glow-brand" />
              <span className="text-2xl text-brand-300"> {t('celebration.streakLabel', celebration.streak)}</span>
            </div>

            {celebration.newBest && (
              <p className="mt-2 rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-xs font-bold text-gold">
                {t('celebration.newBest')}
              </p>
            )}

            <p className="mt-4 max-w-[280px] text-sm text-muted">{t('celebration.sub')}</p>

            <button className="btn-brand mt-8 w-full max-w-[280px]" onClick={onClose}>
              {t('celebration.go')}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}