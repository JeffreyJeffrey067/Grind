import { useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useT } from '../i18n/index.js'
import { detectPlatform } from '../logic/pwa.js'

export default function InstallGuide({ open, onClose }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const [platform, setPlatform] = useState(() => {
    const p = detectPlatform()
    return p === 'android' ? 'android' : 'ios'
  })

  const steps = tList(platform === 'ios' ? 'install.iosSteps' : 'install.androidSteps')

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? { y: 0 } : { y: '100%' }}
            animate={{ y: 0 }}
            exit={reduce ? { y: 0 } : { y: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="w-full max-w-md rounded-t-3xl border-t border-line bg-panel px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 no-scrollbar sm:rounded-3xl sm:border"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-zinc-700 sm:hidden" />

            <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-600">Grind</p>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-zinc-50">
              {t('install.title')}
            </h2>
            <p className="mt-1 text-sm text-muted">{t('install.subtitle')}</p>

            <div className="mt-5 flex rounded-full border border-line bg-panel2 p-0.5">
              {[
                { id: 'ios', label: t('install.ios') },
                { id: 'android', label: t('install.android') },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPlatform(p.id)}
                  className={`tap flex-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    platform === p.id ? 'bg-zinc-100 text-zinc-900' : 'text-zinc-500'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <ol className="mt-5 space-y-0">
              {steps.map((step, i) => (
                <li key={i} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < steps.length - 1 && <span className="absolute left-[13px] top-8 h-full w-px bg-line" aria-hidden />}
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-panel2 font-display text-[11px] font-bold text-zinc-300">
                    {i + 1}
                  </span>
                  <p className="pt-1 text-sm font-medium leading-relaxed text-zinc-200">{step}</p>
                </li>
              ))}
            </ol>

            <button className="btn-primary mt-6 w-full" onClick={onClose}>
              {t('install.done')}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
