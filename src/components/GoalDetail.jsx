import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import { goalProgress, goalStatus, daysLeft, sortMilestones } from '../logic/goals.js'
import { fmtShort, freqKind } from '../logic/dates.js'

function fmtVol(n) {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10)
}

export async function deleteGoalAndClose(removeGoal, onClose, goalId) {
  await removeGoal(goalId)
  onClose()
}

export default function GoalDetail({ goalId, onClose, onEdit }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const months = tList('months')
  const goal = useStore((s) => s.goals.find((g) => g.id === goalId))
  const milestones = useStore((s) => s.milestones)
  const habits = useStore((s) => s.habits)
  const entries = useStore((s) => s.entries)
  const today = useStore((s) => s.today)
  const toggleMilestone = useStore((s) => s.toggleMilestone)
  const removeMilestone = useStore((s) => s.removeMilestone)
  const addMilestone = useStore((s) => s.addMilestone)
  const removeGoal = useStore((s) => s.removeGoal)
  const toggleGoalActive = useStore((s) => s.toggleGoalActive)

  const [msInput, setMsInput] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!goal) {
    return (
      <motion.div className="flex h-full items-center justify-center p-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <p className="text-sm text-muted">…</p>
      </motion.div>
    )
  }

  const ms = sortMilestones(milestones, goal.id)
  const prog = goalProgress(goal, milestones, habits, entries, today)
  const status = goalStatus(goal, prog.pct, today)
  const linked = habits.filter((h) => h.goal_id === goal.id)
  const left = daysLeft(goal, today)
  const goalName = typeof goal.nome === 'string' ? goal.nome : '—'
  const goalIcon = typeof goal.icone === 'string' ? goal.icone : '🎯'
  const description = typeof goal.descricao === 'string' ? goal.descricao : ''
  const accent = typeof goal.cor === 'string' && goal.cor ? goal.cor : '#a78bfa'

  const statusStyle = {
    done: { label: t('goals.statusDone'), cls: 'text-emerald-400 border-emerald-400/30 bg-emerald-400/10' },
    overdue: { label: t('goals.statusOverdue'), cls: 'text-rose-400 border-rose-400/30 bg-rose-400/10' },
    active: { label: t('goals.statusActive'), cls: 'text-brand-300 border-brand-400/30 bg-brand-400/10' },
    paused: { label: t('goals.statusPaused'), cls: 'text-zinc-400 border-line bg-panel2' },
  }[status]

  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, x: 60 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: 60 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      className="mx-auto min-h-full w-full max-w-xl px-4 pt-5 pb-8"
    >
      <div className="flex items-center justify-between">
        <button className="btn-ghost !px-3" onClick={onClose}>
          {t('goals.back')}
        </button>
        <button className="btn-ghost !px-3" onClick={() => onEdit(goal)}>
          {t('goals.edit')}
        </button>
      </div>

      <div className="mt-5 flex items-center gap-4">
        <div
          className="flex h-16 w-16 items-center justify-center rounded-2xl text-3xl"
          style={{ background: 'rgba(167,139,250,0.14)', boxShadow: '0 0 20px -4px rgba(167,139,250,0.4)' }}
        >
          {goalIcon}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-black tracking-tight">{goalName}</h1>
          <p className="mt-0.5 text-sm text-muted">
            {t('goals.due', fmtShort(goal.data_prazo, months))}
            {left != null && ` · ${left >= 0 ? t('goals.daysLeft', left) : t('goals.overdueDays', Math.abs(left))}`}
          </p>
        </div>
        <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${statusStyle.cls}`}>
          {statusStyle.label}
        </span>
      </div>

      {description && <p className="mt-3 text-sm text-zinc-400">{description}</p>}

      <div className="card mt-5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold">{t('goals.progress')}</span>
          <span className="text-lg font-black tabular-nums" style={{ color: accent }}>
            {prog.pct}%
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-panel2">
          <motion.div
            className="h-full rounded-full"
            style={{ background: accent }}
            initial={false}
            animate={{ width: `${prog.pct}%` }}
            transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 18 }}
          />
        </div>
        <p className="mt-2 text-xs text-muted">
          {prog.kind === 'milestones' && t('goals.milestoneCount', prog.done, prog.total)}
          {prog.kind === 'volume' && t('goals.volumeCount', fmtVol(prog.done), fmtVol(prog.total), prog.unit)}
          {prog.kind === 'habits' && t('goals.habitAvg')}
          {prog.kind === 'none' && t('goals.noProgressSource')}
        </p>
      </div>

      <div className="card mt-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold">{t('goals.milestones')}</span>
          <button
            onClick={() => toggleGoalActive(goal.id)}
            className={`tap min-h-11 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide transition ${
              goal.ativo ? 'border-line text-zinc-400' : 'border-gold/40 text-gold'
            }`}
          >
            {goal.ativo ? t('goals.pause') : t('goals.resume')}
          </button>
        </div>

        <div className="mt-3 space-y-2">
          {ms.length === 0 && <p className="text-xs text-muted">{t('goals.milestoneEmpty')}</p>}
          {ms.map((m) => (
            <div key={m.id} className="flex items-center gap-3 rounded-xl bg-panel2 px-3 py-2">
              <button
                type="button"
                onClick={() => toggleMilestone(m.id)}
                aria-label={m.completo ? t('goals.uncheckMilestone') : t('goals.checkMilestone')}
                className="tap flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition"
                style={{
                  borderColor: m.completo ? accent : '#3f3f46',
                  background: m.completo ? accent : 'transparent',
                  color: m.completo ? '#0a0a0a' : 'transparent',
                }}
              >
                ✓
              </button>
              <span className={`min-w-0 flex-1 truncate text-sm ${m.completo ? 'text-zinc-500 line-through' : 'text-zinc-200'}`}>
                {m.nome}
              </span>
              <button type="button" className="-m-1 flex h-11 w-11 shrink-0 items-center justify-center text-sm text-muted" onClick={() => removeMilestone(m.id)} aria-label={t('goals.removeMilestone')}>
                🗑
              </button>
            </div>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          <input
            className="min-w-0 flex-1 rounded-xl border border-line bg-panel2 px-3 py-2 text-sm outline-none focus:border-brand-400"
            placeholder={t('goals.milestonePh')}
            maxLength={60}
            value={msInput}
            onChange={(e) => setMsInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && msInput.trim()) {
                addMilestone(goal.id, msInput.trim())
                setMsInput('')
              }
            }}
          />
          <button
            className="btn-brand !px-4 !py-2 text-sm"
            disabled={!msInput.trim()}
            onClick={() => {
              addMilestone(goal.id, msInput.trim())
              setMsInput('')
            }}
          >
            +
          </button>
        </div>
      </div>

      <div className="card mt-4">
        <span className="text-sm font-bold">{t('goals.linkedHabits')}</span>
        <div className="mt-3 space-y-2">
          {linked.length === 0 && <p className="text-xs text-muted">{t('goals.noHabits')}</p>}
          {linked.map((h) => (
            <div key={h.id} className="flex items-center gap-3 rounded-xl bg-panel2 px-3 py-2">
              <span className="text-lg">{h.icone}</span>
              <span className="min-w-0 flex-1 truncate text-sm">{h.nome}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                {freqKind(h) === 'onetime'
                  ? t('habitRow.onetime')
                  : freqKind(h) === 'daily'
                    ? t('habitRow.daily')
                    : t('habitRow.perWeek', h.frequencia.length)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 flex justify-center">
        {confirmDelete ? (
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold text-rose-400">{t('goals.deleteConfirm')}</span>
            <button
              className="tap rounded-full bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-400"
              onClick={async () => {
                await deleteGoalAndClose(removeGoal, onClose, goal.id)
              }}
            >
              {t('goals.deleteYes')}
            </button>
            <button className="tap rounded-full border border-line px-3 py-1.5 text-xs font-bold text-zinc-400" onClick={() => setConfirmDelete(false)}>
              {t('goals.deleteNo')}
            </button>
          </div>
        ) : (
          <button className="tap text-xs font-bold text-rose-400/80 hover:text-rose-400" onClick={() => setConfirmDelete(true)}>
            {t('goals.deleteGoal')}
          </button>
        )}
      </div>
    </motion.div>
  )
}