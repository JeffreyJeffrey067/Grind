import { useEffect, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { HABIT_TYPES, PALETTE, ICONS } from '../db/db.js'
import { WEEKDAY_KEYS } from '../logic/dates.js'

export default function HabitModal({ open, onClose, onSubmit, initial }) {
  const reduce = useReducedMotion()
  const [form, setForm] = useState(() => blank(initial))
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  useEffect(() => {
    if (open) setForm(blank(initial))
  }, [open, initial])

  const showMeta = form.tipo !== 'binario'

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
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? { y: 0 } : { y: '100%' }}
            animate={{ y: 0 }}
            exit={reduce ? { y: 0 } : { y: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t border-line bg-panel p-5 pb-8 no-scrollbar"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-zinc-700" />
            <h2 className="text-lg font-extrabold">{initial ? 'Editar hábito' : 'Novo hábito'}</h2>
            <p className="text-xs text-muted">Sem desculpas. Define e executa.</p>

            <div className="mt-5 space-y-5">
              <Field label="Nome">
                <input
                  className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-sm outline-none focus:border-zinc-500"
                  placeholder="ex: Treinar, Ler, Beber água…"
                  value={form.nome}
                  onChange={(e) => set('nome', e.target.value)}
                  maxLength={40}
                />
              </Field>

              <Field label="Tipo">
                <div className="grid grid-cols-3 gap-2">
                  {HABIT_TYPES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => set('tipo', t.value)}
                      className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                        form.tipo === t.value
                          ? 'border-zinc-400 bg-zinc-100 text-zinc-900'
                          : 'border-line bg-panel2 text-zinc-400'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </Field>

              {showMeta && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Meta">
                    <input
                      type="number"
                      min={1}
                      className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-sm outline-none focus:border-zinc-500"
                      value={form.meta_atual}
                      onChange={(e) => set('meta_atual', e.target.value)}
                    />
                  </Field>
                  <Field label="Unidade">
                    <input
                      className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-sm outline-none focus:border-zinc-500"
                      placeholder={form.tipo === 'duracao' ? 'min' : 'ex: reps, páginas'}
                      value={form.unidade}
                      onChange={(e) => set('unidade', e.target.value)}
                      maxLength={12}
                    />
                  </Field>
                </div>
              )}

              <Field label="Frequência">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => set('frequencia', 'diaria')}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      form.frequencia === 'diaria'
                        ? 'border-zinc-400 bg-zinc-100 text-zinc-900'
                        : 'border-line bg-panel2 text-zinc-400'
                    }`}
                  >
                    Todos os dias
                  </button>
                  {WEEKDAY_KEYS.map((w, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        const cur = form.frequencia === 'diaria' ? [] : form.frequencia
                        const next = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]
                        set('frequencia', next.length ? next : 'diaria')
                      }}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                        form.frequencia !== 'diaria' && form.frequencia.includes(i)
                          ? 'border-zinc-400 bg-zinc-100 text-zinc-900'
                          : 'border-line bg-panel2 text-zinc-400'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </Field>

              <Field label="Ícone">
                <div className="grid grid-cols-8 gap-1.5">
                  {ICONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => set('icone', ic)}
                      className={`flex aspect-square items-center justify-center rounded-lg text-lg transition ${
                        form.icone === ic ? 'bg-zinc-100 ring-2 ring-zinc-300' : 'bg-panel2 hover:bg-zinc-800'
                      }`}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </Field>

              <Field label="Cor">
                <div className="flex flex-wrap gap-2">
                  {PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => set('cor', c)}
                      className="h-8 w-8 rounded-full transition"
                      style={{
                        background: c,
                        boxShadow: form.cor === c ? `0 0 0 3px #080808, 0 0 0 5px ${c}` : 'none',
                        opacity: form.cor === c ? 1 : 0.7,
                      }}
                    />
                  ))}
                </div>
              </Field>

              {showMeta && (
                <Field label="Passo de ajuste automático">
                  <input
                    type="number"
                    min={1}
                    className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-sm outline-none focus:border-zinc-500"
                    value={form.passo}
                    onChange={(e) => set('passo', e.target.value)}
                  />
                </Field>
              )}

              <div className="grid grid-cols-2 gap-3">
                <Field label="Dias p/ subir (N)">
                  <input
                    type="number"
                    min={1}
                    className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-sm outline-none focus:border-zinc-500"
                    value={form.dias_sucesso_seguidos}
                    onChange={(e) => set('dias_sucesso_seguidos', e.target.value)}
                  />
                </Field>
                <Field label="Falhas p/ descer (M)">
                  <input
                    type="number"
                    min={1}
                    className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-sm outline-none focus:border-zinc-500"
                    value={form.falhas_semana}
                    onChange={(e) => set('falhas_semana', e.target.value)}
                  />
                </Field>
              </div>

              <button
                type="button"
                disabled={!form.nome.trim()}
                className="btn-primary w-full disabled:opacity-40"
                onClick={() => {
                  onSubmit(form)
                  onClose()
                }}
              >
                {initial ? 'Guardar alterações' : 'Começar a grindar'}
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
      frequencia: initial.frequencia,
      dias_sucesso_seguidos: String(initial.dias_sucesso_seguidos),
      falhas_semana: String(initial.falhas_semana),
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
    dias_sucesso_seguidos: '7',
    falhas_semana: '2',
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