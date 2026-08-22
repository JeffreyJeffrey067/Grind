import { useEffect, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useT } from '../i18n/index.js'
import { detectPlatform } from '../logic/pwa.js'

export default function InstallGuide({ open, onClose }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const [platform, setPlatform] = useState(() => {
    const detected = detectPlatform()
    return detected === 'ios' || detected === 'android' ? detected : 'desktop'
  })

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const steps = tList(
    platform === 'ios' ? 'install.iosSteps' : platform === 'android' ? 'install.androidSteps' : 'install.desktopSteps',
  )

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 px-0 sm:items-center sm:px-5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-guide-title"
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? { y: 0 } : { y: '100%' }}
            animate={{ y: 0 }}
            exit={reduce ? { y: 0 } : { y: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border-t border-line bg-panel px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 no-scrollbar sm:max-h-[85dvh] sm:rounded-3xl sm:border"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-600">Grind</p>
                <h2 id="install-guide-title" className="mt-2 font-display text-2xl font-extrabold tracking-tight text-zinc-50">
                  {t('install.title')}
                </h2>
                <p className="mt-1 text-sm text-muted">{t('install.subtitle')}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('common.close')}
                className="tap -mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-zinc-500 hover:text-zinc-200"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 flex rounded-full border border-line bg-panel2 p-0.5">
              {[
                { id: 'ios', label: t('install.ios') },
                { id: 'android', label: t('install.android') },
                { id: 'desktop', label: t('install.desktop') },
              ].map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => setPlatform(p.id)}
                  aria-pressed={platform === p.id}
                  className={`tap flex min-h-11 flex-1 items-center justify-center rounded-full px-2 py-1.5 text-xs font-bold transition ${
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

            <button type="button" className="btn-primary mt-6 w-full" onClick={onClose}>
              {t('install.done')}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
