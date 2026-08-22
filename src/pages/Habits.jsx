import { useState } from 'react'
import { motion, AnimatePresence, useReducedMotion, Reorder } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import HabitModal from '../components/HabitModal.jsx'
import { goalProgress, goalStatus, daysLeft } from '../logic/goals.js'
import { fmtShort, freqKind } from '../logic/dates.js'

function fmtVol(n) {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10)
}

function safeGoalName(goal) {
  return typeof goal.nome === 'string' ? goal.nome : '—'
}

function safeGoalIcon(goal) {
  return typeof goal.icone === 'string' ? goal.icone : '🎯'
}

function safeGoalColor(goal) {
  return typeof goal.cor === 'string' && goal.cor ? goal.cor : '#a78bfa'
}

export async function confirmDelete(clearConfirming, removeHabit, id) {
  clearConfirming()
  await removeHabit(id)
}

export default function Habits({ onAdd, onAddGoal, onOpenGoal }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const habits = useStore((s) => s.habits)
  const entries = useStore((s) => s.entries)
  const goals = useStore((s) => s.goals)
  const milestones = useStore((s) => s.milestones)
  const today = useStore((s) => s.today)
  const toggleActive = useStore((s) => s.toggleActive)
  const removeHabit = useStore((s) => s.removeHabit)
  const reorderHabits = useStore((s) => s.reorderHabits)
  const [confirming, setConfirming] = useState(null)
  const [editing, setEditing] = useState(null)

  const active = habits.filter((h) => h.ativo)
  const inactive = habits.filter((h) => !h.ativo)
  const goalRows = goals.map((goal) => {
    const prog = goalProgress(goal, milestones, habits, entries, today)
    const status = goalStatus(goal, prog.pct, today)
    const left = daysLeft(goal, today)
    return { goal, prog, status, left }
  })

  const detailText = (h) => {
    if (h.tipo === 'binario') return t('habits.binary')
    if (h.tipo === 'onetime') return t('habitRow.onetimeDue', fmtShort(h.data_prazo, tList('months')))
    const unit = h.tipo === 'duracao' ? ' min' : h.unidade ? ` ${h.unidade}` : ''
    return `${h.meta_atual}${unit} · ${
      freqKind(h) === 'daily' ? t('habitRow.daily') : t('habitRow.perWeek', h.frequencia.length)
    }`
  }

  function renderActions(h) {
    if (confirming === h.id) {
      return (
        <div className="flex gap-1.5">
          <button className="tap btn !px-2 !py-1 text-xs font-bold text-rose-400" onClick={() => confirmDelete(() => setConfirming(null), removeHabit, h.id)}>
            {t('habits.delete')}
          </button>
          <button className="tap btn-ghost !px-2 !py-1 text-xs" onClick={() => setConfirming(null)}>
            {t('habits.no')}
          </button>
        </div>
      )
    }
    return (
      <>
        <button className="tap btn-ghost !px-2.5 !py-1.5 text-xs" onClick={() => setEditing(h)}>
          {t('habits.edit')}
        </button>
        <button
          className={`tap flex h-11 w-14 items-center rounded-full p-1 transition ${h.ativo ? 'bg-brand-400' : 'bg-zinc-700'}`}
          onClick={() => toggleActive(h.id)}
          aria-label={t('habits.activeAria')}
          aria-pressed={h.ativo}
        >
          <motion.span
            layout
            className="h-6 w-6 rounded-full bg-white shadow"
            animate={{ x: h.ativo ? 28 : 0 }}
            transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 30 }}
          />
        </button>
        <button className="-m-1 flex h-11 w-11 items-center justify-center text-lg text-muted" onClick={() => setConfirming(h.id)} aria-label={t('habits.delete')}>
          🗑
        </button>
      </>
    )
  }

  return (
    <div className="px-4 pt-6 pb-8">
      <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-black tracking-tight">{t('habits.title')}</h1>
        <p className="text-sm font-medium text-muted">{t('habits.subtitle')}</p>
      </motion.div>

      <button className="btn-primary mt-5 w-full" onClick={onAdd}>
        {t('habits.add')}
      </button>

      <div className="mt-4">
        <div className="mb-2 flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">{t('habits.goals')}</span>
          <button type="button" onClick={onAddGoal} className="tap text-[11px] font-bold text-brand-300 hover:text-brand-200">
            +
          </button>
        </div>
        {goalRows.length === 0 && <p className="card px-4 py-3 text-xs text-muted">{t('habits.goalsEmpty')}</p>}
        <div className="space-y-2">
          {goalRows.map(({ goal, prog, status, left }) => (
            <button key={goal.id} onClick={() => onOpenGoal(goal.id)} className="card w-full text-left transition active:scale-[0.98]">
              <div className="flex items-center gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg"
                  style={{ background: `${safeGoalColor(goal)}22`, boxShadow: `inset 0 0 0 1px ${safeGoalColor(goal)}44` }}
                >
                  {safeGoalIcon(goal)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{safeGoalName(goal)}</p>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-panel2">
                    <div className="h-full rounded-full" style={{ width: `${prog.pct}%`, background: safeGoalColor(goal) }} />
                  </div>
                  {prog.kind === 'volume' && (
                    <p className="mt-1 text-[10px] font-semibold tabular-nums text-zinc-500">
                      {fmtVol(prog.done)} / {fmtVol(prog.total)} {prog.unit}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-extrabold tabular-nums" style={{ color: safeGoalColor(goal) }}>
                    {prog.pct}%
                  </p>
                  <p className={`text-[10px] font-semibold ${status === 'overdue' ? 'text-rose-400' : 'text-muted'}`}>
                    {status === 'done'
                      ? t('goals.statusDone')
                      : status === 'overdue'
                        ? t('goals.overdueDays', Math.abs(left ?? 0))
                        : status === 'paused'
                          ? t('goals.statusPaused')
                          : left != null
                            ? t('goals.daysLeft', left)
                            : t('goals.statusActive')}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {active.length > 0 && (
        <p className="mt-3 text-[11px] text-zinc-500">⠿ {t('habits.reorderAria')}</p>
      )}

      <div className="mt-4">
        <Reorder.Group axis="y" values={active.map((h) => h.id)} onReorder={(ids) => reorderHabits(ids)} className="space-y-3">
          {active.map((h) => (
            <Reorder.Item
              key={h.id}
              value={h.id}
              className={`card select-none ${h.tipo === 'onetime' ? 'border-dashed' : ''}`}
              style={{ touchAction: 'none' }}
            >
              <motion.div
                className="flex w-full items-center gap-3"
                layout
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <span className="flex h-10 w-6 shrink-0 cursor-grab select-none items-center justify-center text-lg text-muted active:cursor-grabbing" aria-hidden>
                  ⠿
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl text-xl" style={{ background: 'rgba(167,139,250,0.14)' }}>
                  {h.icone}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{h.nome}</p>
                  <p className="text-xs text-muted">{detailText(h)}</p>
                </div>
                {renderActions(h)}
              </motion.div>
            </Reorder.Item>
          ))}
        </Reorder.Group>
      </div>

      {inactive.length > 0 && (
        <>
          <h2 className="mt-6 text-xs font-bold uppercase tracking-widest text-muted">{t('habits.paused')}</h2>
          <div className="mt-2 space-y-3">
            <AnimatePresence>
              {inactive.map((h) => (
                <motion.div
                  layout
                  key={h.id}
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, x: -40 }}
                  className="card flex items-center gap-3"
                  style={{ opacity: 0.55 }}
                >
                  <span className="w-4 select-none" aria-hidden />
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl text-xl" style={{ background: 'rgba(167,139,250,0.14)' }}>
                    {h.icone}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{h.nome}</p>
                    <p className="text-xs text-muted">{detailText(h)}</p>
                  </div>
                  {renderActions(h)}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </>
      )}

      {habits.length === 0 && (
        <p className="card mt-4 text-center text-sm text-muted">{t('habits.empty')}</p>
      )}

      <HabitModal
        open={!!editing}
        onClose={() => setEditing(null)}
        initial={editing || undefined}
        goals={goals}
        onSubmit={async (form) => {
          const isOneTime = form.tipo === 'onetime'
          await useStore.getState().editHabit(editing.id, {
            nome: form.nome.trim(),
            icone: form.icone,
            cor: form.cor,
            tipo: form.tipo,
            meta_atual: form.tipo === 'binario' || isOneTime ? 1 : Number(form.meta_atual) || 1,
            unidade: form.tipo === 'binario' || isOneTime ? '' : form.unidade.trim(),
            passo: form.tipo === 'binario' || isOneTime ? 1 : Number(form.passo) || 1,
            frequencia: isOneTime ? null : form.frequencia,
            categoria: form.categoria.trim() || 'Geral',
            dias_sucesso_seguidos: Number(form.dias_sucesso_seguidos) || 7,
            falhas_semana: Number(form.falhas_semana) || 2,
            goal_id: form.goal_id || null,
            data_prazo: isOneTime ? form.data_prazo : null,
          })
          setEditing(null)
        }}
      />
    </div>
  )
}