import { useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import ProgressRing from '../components/ProgressRing.jsx'
import MonthlyGrid from '../components/MonthlyGrid.jsx'
import CountUp from '../components/CountUp.jsx'
import { fmtShort } from '../logic/dates.js'
import { computeStreaks, isStreakAtRisk } from '../logic/streaks.js'
import { getOverloadNudge } from '../logic/progressive.js'
import { weekProgress } from '../logic/stats.js'
import { habitState } from '../logic/state.js'

export default function HabitDetail({ habitId, onClose, onEdit }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const months = tList('months')
  const habit = useStore((s) => s.habits.find((h) => h.id === habitId))
  const entries = useStore((s) => s.entries)
  const adjustments = useStore((s) => s.adjustments)
  const today = useStore((s) => s.today)
  const setValue = useStore((s) => s.setValue)
  const toggleToday = useStore((s) => s.toggleToday)
  const setNote = useStore((s) => s.setNote)
  const goal = useStore((s) => s.goals.find((g) => g.id === habit?.goal_id))

  const map = entries[habitId] || {}
  const entry = map[today]
  const state = habitState(habit, entry, adjustments, today)
  const streaks = useMemo(() => (habit ? computeStreaks(habit, map, today) : { current: 0, best: 0 }), [habit, map, today])
  const week = useMemo(() => (habit ? weekProgress(habit, map, today) : { done: 0, required: 7, pct: 0 }), [habit, map, today])
  const atRisk = useMemo(() => (habit ? isStreakAtRisk(habit, map, today) : false), [habit, map, today])
  const nudge = useMemo(() => (habit ? getOverloadNudge(habit, map, today) : null), [habit, map, today])
  const habitAdjustments = useMemo(
    () => adjustments.filter((a) => a.habit_id === habitId).sort((a, b) => (a.data < b.data ? 1 : -1)),
    [adjustments, habitId],
  )

  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const [month, setMonth] = useState(Number(today.slice(5, 7)) - 1)
  const [draft, setDraft] = useState(null)
  const [selectedDay, setSelectedDay] = useState(today)
  const [note, setNoteDraft] = useState(entry?.nota ?? '')
  const [noteSaved, setNoteSaved] = useState(true)

  if (!habit) {
    return (
      <motion.div className="flex h-full items-center justify-center p-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <p className="text-sm text-muted">…</p>
      </motion.div>
    )
  }

  const currentValue = draft ?? entry?.valor ?? 0
  const isDone = entry ? entry.completo || entry.valor >= habit.meta_atual : false
  const maxSlider = Math.max(habit.meta_atual * 3, 10)
  const selectedEntry = map[selectedDay]
  const selectedNote = selectedEntry?.nota || null
  const selectedIsDone = selectedEntry ? selectedEntry.completo || selectedEntry.valor >= habit.meta_atual : false

  function commit(value) {
    setDraft(value)
    setValue(habit.id, today, value)
  }

  function step(delta) {
    const next = Math.max(0, currentValue + delta)
    commit(next)
  }

  // Mark-met sets the entry to the goal (or removes it), so any local draft is
  // stale the moment it runs — clear it first or the UI keeps showing the old
  // value against a green "met" button.
  async function markToday() {
    setDraft(null)
    await toggleToday(habit.id)
  }

  async function saveNote() {
    await setNote(habit.id, today, note.trim() || '')
    setNoteDraft('')
    setNoteSaved(true)
  }

  const metaText = habit.tipo === 'onetime'
    ? `${t('detail.onetime')} · ${fmtShort(habit.data_prazo, months)}`
    : habit.tipo === 'binario'
      ? `${t('detail.goal')} ${t('detail.done')}`
      : `${t('detail.goal')} ${habit.meta_atual}${habit.unidade ? ` ${habit.unidade}` : habit.tipo === 'duracao' ? ' min' : ''}`

  const isOnetime = habit.tipo === 'onetime'
  const met = state === 'met' || state === 'above_standard' || state === 'standard_raised'
  const valueTone = state === 'below_standard' ? 'text-gold' : met ? 'text-emerald-400' : 'text-muted'
  const stateInfo = (() => {
    switch (state) {
      case 'below_standard': return { text: t('detail.stateBelow'), tone: 'text-gold', action: t('detail.belowAction') }
      case 'above_standard': return { text: t('detail.stateAbove'), tone: 'text-emerald-400' }
      case 'standard_raised': return { text: t('detail.stateRaised'), tone: 'text-brand-200' }
      case 'recovery': return { text: t('detail.stateRecovery'), tone: 'text-zinc-500' }
      case 'met': return { text: t('detail.stateMet'), tone: 'text-emerald-400' }
      case 'not_started': return { text: t('detail.stateWaiting'), tone: 'text-zinc-400' }
      default: return null
    }
  })()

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
          {t('detail.back')}
        </button>
        <button className="btn-ghost !px-3" onClick={() => onEdit(habit)}>
          {t('detail.edit')}
        </button>
      </div>

      <div className="mt-5 flex items-center gap-4">
        <div
          className="flex h-16 w-16 items-center justify-center rounded-2xl text-3xl"
          style={{ background: 'rgba(167,139,250,0.14)', boxShadow: '0 0 20px -4px rgba(167,139,250,0.4)' }}
        >
          {habit.icone}
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-black tracking-tight">{habit.nome}</h1>
          <p className="text-sm text-muted">
            {metaText}
            {habit.frequencia && habit.frequencia !== 'diaria' && ` · ${habit.frequencia.length} ${t('habitRow.perWeek', habit.frequencia.length)}`}
          </p>
        </div>
      </div>

      {goal && (
        <button className="card mt-4 flex w-full items-center gap-3 text-left transition active:scale-[0.98]">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-base" style={{ background: `${goal.cor}22`, boxShadow: `inset 0 0 0 1px ${goal.cor}44` }}>
            {goal.icone}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{goal.nome}</span>
          <span className="text-[10px] font-bold uppercase tracking-wide text-muted">{t('detail.goalLabel')}</span>
        </button>
      )}

      {!isOnetime && (
      <div className="card mt-5 flex items-center justify-around">
        <div className="flex flex-col items-center gap-1">
          <ProgressRing pct={week.pct} color="#a78bfa" size={84} stroke={7}>
            <span className="text-sm font-extrabold tabular-nums">{week.pct}%</span>
          </ProgressRing>
          <span className="text-xs text-muted">{t('detail.week')}</span>
        </div>
        <div className="text-center">
          <p className="text-3xl font-black tabular-nums">🔥</p>
          <p className="text-2xl font-black tabular-nums">
            <CountUp value={streaks.current} />
          </p>
          <span className="text-xs text-muted">{t('detail.streakNow')}</span>
        </div>
        <div className="text-center">
          <p className="text-2xl font-black tabular-nums text-zinc-500">
            <CountUp value={streaks.best} />
          </p>
          <span className="text-xs text-muted">{t('detail.best')}</span>
        </div>
      </div>
      )}

      {(atRisk || nudge) && (
        <div className="card mt-4 space-y-1.5">
          {atRisk && <p className="text-xs font-bold text-gold">🔥 {t('detail.streakAtRisk')}</p>}
          {nudge && <p className="text-xs font-semibold text-brand-300">↑ {t('detail.overloadNudge', nudge.remaining)}</p>}
        </div>
      )}

      {isOnetime && (
        <div className="card mt-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">{t('detail.today')}</span>
            <span className={`text-sm font-extrabold tabular-nums ${isDone ? 'text-emerald-400' : 'text-muted'}`}>
              {isDone ? t('habitRow.doneToday') : t('detail.pending')}
            </span>
          </div>
          <button
            className="btn mt-4 w-full"
            style={{
              background: isDone ? '#34d399' : 'transparent',
              color: isDone ? '#0a0a0a' : '#6ee7b7',
              border: '1.5px solid rgba(52,211,153,0.7)',
              boxShadow: isDone ? '0 0 20px -4px #34d399' : 'none',
            }}
            onClick={markToday}
          >
            {isDone ? t('detail.doneToday') : t('detail.markDone')}
          </button>
        </div>
      )}

      {habit.tipo !== 'binario' && !isOnetime && (
        <div className="card mt-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">{t('detail.today')}</span>
            <span className={`text-sm font-extrabold tabular-nums ${valueTone}`}>
              {currentValue} / {habit.meta_atual} {habit.unidade || (habit.tipo === 'duracao' ? 'min' : '')}
            </span>
          </div>
          {stateInfo && (
            <div className="mt-1.5">
              <p className={`text-xs font-bold ${stateInfo.tone}`}>{stateInfo.text}</p>
              {stateInfo.action && <p className="mt-0.5 text-xs text-zinc-500">{stateInfo.action}</p>}
            </div>
          )}
          <div className="mt-4 flex items-center gap-3">
            <button className="btn-ghost !h-11 !w-11 !p-0 text-xl" onClick={() => step(-1)}>−</button>
            <input
              type="range"
              min={0}
              max={maxSlider}
              value={currentValue}
              onChange={(e) => commit(Number(e.target.value))}
              className="flex-1"
              style={{ accentColor: isDone ? '#34d399' : '#a78bfa' }}
            />
            <button className="btn-ghost !h-11 !w-11 !p-0 text-xl" onClick={() => step(1)}>+</button>
          </div>
          <button
            className="btn mt-4 w-full"
            style={{
              background: isDone ? '#34d399' : 'transparent',
              color: isDone ? '#0a0a0a' : '#6ee7b7',
              border: '1.5px solid rgba(52,211,153,0.7)',
              boxShadow: isDone ? '0 0 20px -4px #34d399' : 'none',
            }}
            onClick={markToday}
          >
            {isDone ? t('detail.doneToday') : t('detail.markDone')}
          </button>
        </div>
      )}

      <div className="card mt-4">
        <span className="text-sm font-bold">{t('detail.noteLabel')}</span>
        <textarea
          className="mt-2 w-full resize-none rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base outline-none focus:border-brand-400"
          placeholder={t('detail.notePlaceholder')}
          maxLength={200}
          rows={2}
          value={note}
          onChange={(e) => {
            setNoteDraft(e.target.value)
            setNoteSaved(e.target.value.trim() === (entry?.nota ?? ''))
          }}
        />
        <button
          className="btn-outline-brand mt-2 w-full !py-2 text-xs"
          disabled={noteSaved}
          onClick={saveNote}
        >
          {t('detail.saveNote')}
        </button>
      </div>

      <div className="card mt-4 p-3">
        <MonthlyGrid habit={habit} entries={map} today={today} year={year} month={month} selected={selectedDay} onSelect={setSelectedDay} />
        <div className="mt-3 flex items-center justify-center gap-2">
          <button className="tap btn-ghost !px-3 !py-1 text-xs" onClick={() => (month === 0 ? (setMonth(11), setYear(year - 1)) : setMonth(month - 1))}>
            ‹
          </button>
          <span className="text-xs font-bold text-muted">{t('detail.prevMonth')}</span>
          <button className="tap btn-ghost !px-3 !py-1 text-xs" onClick={() => { setMonth(Number(today.slice(5, 7)) - 1); setYear(Number(today.slice(0, 4))); setSelectedDay(today) }}>
            {t('detail.todayBtn')}
          </button>
        </div>
        <div className="mt-3 rounded-xl bg-panel2 px-3 py-2.5">
          {selectedNote ? (
            <p className="text-xs text-zinc-300">
              <span className="font-bold text-brand-300">{t('detail.noteForDay')} {fmtShort(selectedDay, months)}:</span>{' '}
              {selectedNote}
            </p>
          ) : (
            <p className="text-xs text-muted">
              {selectedDay === today ? t('detail.noteEmpty') : `${fmtShort(selectedDay, months)} — ${selectedIsDone ? t('habitRow.doneToday') : t('habitRow.yesNo')}`}
            </p>
          )}
        </div>
      </div>

      <div className="card mt-4">
        <h3 className="text-sm font-bold">{t('detail.adjTitle')}</h3>
        {habitAdjustments.length === 0 ? (
          <p className="mt-2 text-xs text-muted">{t('detail.adjEmpty')}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {habitAdjustments.slice(0, 20).map((a) => (
              <li key={a.id} className="flex items-center justify-between rounded-xl bg-panel2 px-3 py-2 text-xs">
                <span className="text-muted">{fmtShort(a.data, months)}</span>
                <span className={a.motivo === 'subida' ? 'font-bold text-gold' : 'font-bold text-brand-300'}>
                  {a.motivo === 'subida' ? '↑' : '↓'} {a.meta_anterior} → {a.meta_nova}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </motion.div>
  )
}