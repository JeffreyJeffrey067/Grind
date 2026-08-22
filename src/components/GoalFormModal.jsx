import { useEffect, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { PALETTE, ICONS } from '../db/db.js'
import { useT } from '../i18n/index.js'
import { todayKey } from '../logic/dates.js'

export default function GoalFormModal({ open, onClose, onSubmit, initial }) {
  const reduce = useReducedMotion()
  const { t } = useT()
  const [form, setForm] = useState(() => blank(initial))
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  useEffect(() => {
    if (open) setForm(blank(initial))
  }, [open, initial])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const valid = String(form.nome || '').trim() && form.data_prazo

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/70"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="goal-modal-title"
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? { y: 0 } : { y: '100%' }}
            animate={{ y: 0 }}
            exit={reduce ? { y: 0 } : { y: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-3xl border-t border-line bg-panel no-scrollbar"
          >
            <div className="shrink-0 px-5 pt-5">
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-zinc-700" />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 id="goal-modal-title" className="text-lg font-extrabold">{initial ? t('goals.editTitle') : t('goals.newTitle')}</h2>
                  <p className="text-xs text-muted">{t('goals.formSub')}</p>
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
            </div>

            <div className="mt-5 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-5 no-scrollbar">
              <Field label={t('goals.name')}>
                <input
                  className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-zinc-500"
                  placeholder={t('goals.namePh')}
                  value={form.nome}
                  onChange={(e) => set('nome', e.target.value)}
                  maxLength={60}
                />
              </Field>

              <Field label={t('goals.deadline')}>
                <input
                  type="date"
                  className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-zinc-500"
                  style={{ colorScheme: 'dark' }}
                  value={form.data_prazo}
                  onChange={(e) => set('data_prazo', e.target.value)}
                />
              </Field>

              <Field label={t('goals.volumeTarget')}>
                <input
                  type="number"
                  min={1}
                  className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-zinc-500"
                  style={{ colorScheme: 'dark' }}
                  placeholder={t('goals.volumePh')}
                  value={form.meta_volume}
                  onChange={(e) => set('meta_volume', e.target.value)}
                />
                <p className="mt-1 text-[11px] text-muted">{t('goals.volumeHint')}</p>
              </Field>

              <Field label={t('goals.description')}>
                <textarea
                  className="w-full resize-none rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-zinc-500"
                  placeholder={t('goals.descPh')}
                  rows={2}
                  maxLength={200}
                  value={form.descricao}
                  onChange={(e) => set('descricao', e.target.value)}
                />
              </Field>

              <Field label={t('modal.icon')}>
                <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
                  {ICONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => set('icone', ic)}
                      aria-label={`${t('modal.icon')}: ${ic}`}
                      aria-pressed={form.icone === ic}
                      className={`flex aspect-square items-center justify-center rounded-lg text-lg transition ${
                        form.icone === ic ? 'bg-brand-400/20 ring-2 ring-brand-300' : 'bg-panel2 hover:bg-zinc-800'
                      }`}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </Field>

              <Field label={t('goals.color')}>
                <div className="flex flex-wrap gap-2">
                  {PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => set('cor', c)}
                      aria-label={`${t('goals.color')}: ${c}`}
                      aria-pressed={form.cor === c}
                      className="h-11 w-11 rounded-full transition"
                      style={{
                        background: c,
                        boxShadow: form.cor === c ? `0 0 0 2px #080808, 0 0 0 3px ${c}` : 'none',
                        opacity: form.cor === c ? 1 : 0.55,
                      }}
                    />
                  ))}
                </div>
              </Field>
            </div>

            <div className="shrink-0 border-t border-line bg-panel px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 shadow-[0_-10px_24px_-12px_rgba(0,0,0,0.9)]">
              <button
                type="button"
                disabled={!valid}
                className="btn-primary w-full disabled:opacity-40"
                onClick={() => {
                  onSubmit(form)
                  onClose()
                }}
              >
                {initial ? t('goals.save') : t('goals.create')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function blank(initial) {
  if (initial) {
    return {
      nome: typeof initial.nome === 'string' ? initial.nome : '',
      descricao: typeof initial.descricao === 'string' ? initial.descricao : '',
      icone: initial.icone || '🎯',
      cor: initial.cor || '#a78bfa',
      data_prazo: typeof initial.data_prazo === 'string' ? initial.data_prazo : '',
      meta_volume: initial.meta_volume ?? '',
    }
  }
  return {
    nome: '',
    descricao: '',
    icone: '🎯',
    cor: PALETTE[3],
    data_prazo: todayKey(),
    meta_volume: '',
  }
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </label>
      {children}
    </div>
  )
}