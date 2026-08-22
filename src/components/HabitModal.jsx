import { useEffect, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { HABIT_TYPES, PALETTE, ICONS, CATEGORIAS } from '../db/db.js'
import { useT } from '../i18n/index.js'
import { todayKey } from '../logic/dates.js'

export default function HabitModal({ open, onClose, onSubmit, initial, goals = [] }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const [form, setForm] = useState(() => blank(initial))
  const [submitting, setSubmitting] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const weekdays = tList('weekdays')

  useEffect(() => {
    if (open) {
      setForm(blank(initial))
      setSubmitting(false)
    }
  }, [open, initial])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const showMeta = form.tipo !== 'binario' && form.tipo !== 'onetime'
  const showFreq = form.tipo !== 'onetime'
  const showProg = form.tipo !== 'onetime'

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
            aria-labelledby="habit-modal-title"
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
                  <h2 id="habit-modal-title" className="text-lg font-extrabold">{initial ? t('modal.editTitle') : t('modal.newTitle')}</h2>
                  <p className="text-xs text-muted">{t('modal.subtitle')}</p>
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

            <div className="mt-5 min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-5 no-scrollbar">
              <Field label={t('modal.name')}>
                <input
                  className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-zinc-500"
                  placeholder={t('modal.namePh')}
                  value={form.nome}
                  onChange={(e) => set('nome', e.target.value)}
                  maxLength={40}
                />
              </Field>

              <Field label={t('modal.type')}>
                <div className="grid grid-cols-2 gap-2">
                  {HABIT_TYPES.map((tipo) => (
                    <button
                      key={tipo.value}
                      type="button"
                      onClick={() => set('tipo', tipo.value)}
                      className={`tap rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                        form.tipo === tipo.value
                          ? 'border-brand-400 bg-brand-400/15 text-brand-200'
                          : 'border-line bg-panel2 text-zinc-400'
                      }`}
                    >
                      {t(`modal.type${tipo.value[0].toUpperCase()}${tipo.value.slice(1)}`)}
                    </button>
                  ))}
                </div>
              </Field>

              {form.tipo === 'onetime' && (
                <Field label={t('modal.dueDate')}>
                  <input
                    type="date"
                    className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-zinc-500"
                    style={{ colorScheme: 'dark' }}
                    value={form.data_prazo}
                    onChange={(e) => set('data_prazo', e.target.value)}
                  />
                </Field>
              )}

              {showMeta && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t('modal.meta')}>
                    <input
                      type="number"
                      min={1}
                      className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-zinc-500"
                      value={form.meta_atual}
                      onChange={(e) => set('meta_atual', e.target.value)}
                    />
                  </Field>
                  <Field label={t('modal.unit')}>
                    <input
                      className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-zinc-500"
                      placeholder={form.tipo === 'duracao' ? 'min' : t('modal.unitPh')}
                      value={form.unidade}
                      onChange={(e) => set('unidade', e.target.value)}
                      maxLength={12}
                    />
                  </Field>
                </div>
              )}

              {showFreq && (
                <Field label={t('modal.freq')}>
                  <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => set('frequencia', 'diaria')}
                    className={`tap rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      form.frequencia === 'diaria'
                        ? 'border-brand-400 bg-brand-400/15 text-brand-200'
                        : 'border-line bg-panel2 text-zinc-400'
                    }`}
                  >
                    {t('modal.daysAll')}
                  </button>
                  {weekdays.map((w, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        const cur = form.frequencia === 'diaria' ? [] : form.frequencia
                        const next = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]
                        set('frequencia', next.length ? next : 'diaria')
                      }}
                      className={`tap rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        form.frequencia !== 'diaria' && form.frequencia.includes(i)
                          ? 'border-brand-400 bg-brand-400/15 text-brand-200'
                          : 'border-line bg-panel2 text-zinc-400'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                  </div>
                </Field>
              )}

              <Field label={t('modal.cat')}>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIAS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => set('categoria', c)}
                      className={`tap rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        form.categoria.trim().toUpperCase() === c
                          ? 'border-brand-400 bg-brand-400/15 text-brand-200'
                          : 'border-line bg-panel2 text-zinc-400'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <input
                  className="mt-2 w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-brand-400"
                  placeholder={t('modal.catOtherPh')}
                  value={CATEGORIAS.some((c) => form.categoria.trim().toUpperCase() === c) ? '' : form.categoria}
                  onChange={(e) => set('categoria', e.target.value)}
                  maxLength={16}
                />
              </Field>

              <Field label={t('modal.goal')}>
                <select
                  className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-zinc-500"
                  style={{ colorScheme: 'dark' }}
                  value={form.goal_id || ''}
                  onChange={(e) => set('goal_id', e.target.value || null)}
                >
                  <option value="">{t('modal.noGoal')}</option>
                  {goals
                    .filter((g) => g.ativo)
                    .map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.icone} {g.nome}
                      </option>
                    ))}
                </select>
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

              {showMeta && (
                <Field label={t('modal.step')}>
                  <input
                    type="number"
                    min={1}
                    className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-zinc-500"
                    value={form.passo}
                    onChange={(e) => set('passo', e.target.value)}
                  />
                </Field>
              )}

              {showProg && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t('modal.upDays')}>
                    <input
                      type="number"
                      min={1}
                      className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-zinc-500"
                      value={form.dias_sucesso_seguidos}
                      onChange={(e) => set('dias_sucesso_seguidos', e.target.value)}
                    />
                  </Field>
                  <Field label={t('modal.downFails')}>
                    <input
                      type="number"
                      min={1}
                      className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-zinc-500"
                      value={form.falhas_semana}
                      onChange={(e) => set('falhas_semana', e.target.value)}
                    />
                  </Field>
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-line bg-panel px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 shadow-[0_-10px_24px_-12px_rgba(0,0,0,0.9)]">
              <button
                type="button"
                disabled={!form.nome.trim() || submitting}
                className="btn-primary w-full disabled:opacity-40"
                onClick={async () => {
                  setSubmitting(true)
                  try {
                    await onSubmit(form)
                  } finally {
                    setSubmitting(false)
                  }
                }}
              >
                {initial ? t('modal.save') : t('modal.submit')}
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
      nome: initial.nome,
      icone: initial.icone,
      cor: initial.cor,
      tipo: initial.tipo,
      meta_atual: String(initial.meta_atual),
      unidade: initial.unidade || '',
      passo: String(initial.passo),
      frequencia:
        initial.tipo === 'onetime'
          ? null
          : Array.isArray(initial.frequencia) && initial.frequencia.length > 0
            ? initial.frequencia
            : 'diaria',
      categoria: String(initial.categoria || 'Geral'),
      dias_sucesso_seguidos: String(initial.dias_sucesso_seguidos),
      falhas_semana: String(initial.falhas_semana),
      goal_id: initial.goal_id || null,
      data_prazo: initial.data_prazo || todayKey(),
    }
  }
  return {
    nome: '',
    icone: '💪',
    cor: PALETTE[0],
    tipo: 'binario',
    meta_atual: '1',
    unidade: '',
    passo: '1',
    frequencia: 'diaria',
    categoria: 'Geral',
    dias_sucesso_seguidos: '7',
    falhas_semana: '2',
    goal_id: null,
    data_prazo: todayKey(),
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