import { useEffect, useState } from 'react'
import { HABIT_TYPES, PALETTE, ICONS } from '../db/db.js'
import { useT } from '../i18n/index.js'
import { todayKey } from '../logic/dates.js'
import { MINIMUM_VERSION_MAX } from '../logic/minimum.js'
import { useNativeTabBarHold } from '../services/nativeTabBarOverlay.js'

export default function HabitModal({ open, onClose, onSubmit, initial }) {
  const { t, tList } = useT()
  useNativeTabBarHold(open, 'habit-modal')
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

  const showMeta = form.tipo === 'quantidade' || form.tipo === 'duracao'
  const showFreq = form.tipo !== 'onetime'

  return (
    open && (
      <div
        className="fixed inset-0 z-40 flex items-end justify-center bg-overlay/70"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="habit-modal-title"
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-2xl border-t border-line bg-panel no-scrollbar"
        >
            <div className="shrink-0 px-5 pt-5">
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-edge" />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 id="habit-modal-title" className="text-lg font-bold text-fg">
                    {initial ? t('modal.editTitle') : t('modal.newTitle')}
                  </h2>
                  <p className="text-xs text-muted">{t('modal.subtitle')}</p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t('common.close')}
                  className="tap -mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-muted"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="mt-5 min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-5 no-scrollbar">
              <Field label={t('modal.name')}>
                <input
                  className="w-full rounded-xl border border-edge bg-panel2 px-3 py-2.5 text-base outline-none focus:border-accent"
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
                      aria-pressed={form.tipo === tipo.value}
                      className={`tap rounded-xl border px-2 py-2 text-xs font-semibold ${
                        form.tipo === tipo.value
                          ? 'border-accent bg-accent/15 text-fg'
                          : 'border-edge bg-panel2 text-muted'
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
                    className="w-full rounded-xl border border-edge bg-panel2 px-3 py-2.5 text-base outline-none focus:border-accent"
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
                      className="w-full rounded-xl border border-edge bg-panel2 px-3 py-2.5 text-base outline-none focus:border-accent"
                      value={form.meta_atual}
                      onChange={(e) => set('meta_atual', e.target.value)}
                    />
                  </Field>
                  <Field label={t('modal.unit')}>
                    <input
                      className="w-full rounded-xl border border-edge bg-panel2 px-3 py-2.5 text-base outline-none focus:border-accent"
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
                      aria-pressed={form.frequencia === 'diaria'}
                      className={`tap rounded-full border px-3 py-1.5 text-xs font-semibold ${
                        form.frequencia === 'diaria'
                          ? 'border-accent bg-accent/15 text-fg'
                          : 'border-edge bg-panel2 text-muted'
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
                        aria-pressed={form.frequencia !== 'diaria' && form.frequencia.includes(i)}
                        className={`tap rounded-full border px-3 py-1.5 text-xs font-semibold ${
                          form.frequencia !== 'diaria' && form.frequencia.includes(i)
                            ? 'border-accent bg-accent/15 text-fg'
                            : 'border-edge bg-panel2 text-muted'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </Field>
              )}

              <Field label={t('modal.minVersion')}>
                <input
                  className="w-full rounded-xl border border-edge bg-panel2 px-3 py-2.5 text-base outline-none focus:border-accent"
                  placeholder={t('modal.minVersionPh')}
                  value={form.versao_minima}
                  onChange={(e) => set('versao_minima', e.target.value)}
                  maxLength={MINIMUM_VERSION_MAX}
                />
              </Field>

              <details className="rounded-xl border border-edge bg-panel2/60 px-3 py-2.5">
                <summary className="cursor-pointer list-none text-xs font-semibold uppercase tracking-wide text-muted">
                  {t('modal.more')}
                </summary>
                <div className="mt-4 space-y-4">
                  <Field label={t('modal.icon')}>
                    <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
                      {ICONS.map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => set('icone', ic)}
                          aria-label={`${t('modal.icon')}: ${ic}`}
                          aria-pressed={form.icone === ic}
                          className={`flex aspect-square items-center justify-center rounded-lg text-lg ${
                            form.icone === ic ? 'bg-accent/20 ring-2 ring-accent' : 'bg-panel hover:bg-accent/10'
                          }`}
                        >
                          {ic}
                        </button>
                      ))}
                    </div>
                  </Field>

                  {showMeta && (
                    <>
                      <Field label={t('modal.step')}>
                        <input
                          type="number"
                          min={1}
                          className="w-full rounded-xl border border-edge bg-panel2 px-3 py-2.5 text-base outline-none focus:border-accent"
                          value={form.passo}
                          onChange={(e) => set('passo', e.target.value)}
                        />
                      </Field>
                      <div className="grid grid-cols-2 gap-3">
                        <Field label={t('modal.upDays')}>
                          <input
                            type="number"
                            min={1}
                            className="w-full rounded-xl border border-edge bg-panel2 px-3 py-2.5 text-base outline-none focus:border-accent"
                            value={form.dias_sucesso_seguidos}
                            onChange={(e) => set('dias_sucesso_seguidos', e.target.value)}
                          />
                        </Field>
                        <Field label={t('modal.downFails')}>
                          <input
                            type="number"
                            min={1}
                            className="w-full rounded-xl border border-edge bg-panel2 px-3 py-2.5 text-base outline-none focus:border-accent"
                            value={form.falhas_semana}
                            onChange={(e) => set('falhas_semana', e.target.value)}
                          />
                        </Field>
                      </div>
                    </>
                  )}
                </div>
              </details>
            </div>

            <div className="shrink-0 border-t border-edge bg-panel px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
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
        </div>
      </div>
    )
  )
}

function blank(initial) {
  if (initial) {
    return {
      nome: initial.nome,
      versao_minima: initial.versao_minima || '',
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
      dias_sucesso_seguidos: String(initial.dias_sucesso_seguidos),
      falhas_semana: String(initial.falhas_semana),
      data_prazo: initial.data_prazo || todayKey(),
    }
  }
  return {
    nome: '',
    versao_minima: '',
    icone: ICONS[0],
    cor: PALETTE[0],
    tipo: 'binario',
    meta_atual: '1',
    unidade: '',
    passo: '1',
    frequencia: 'diaria',
    dias_sucesso_seguidos: '7',
    falhas_semana: '2',
    data_prazo: todayKey(),
  }
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">{label}</label>
      {children}
    </div>
  )
}
