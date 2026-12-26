import { useMemo } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import HabitRow from '../components/HabitRow.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ProgressRing from '../components/ProgressRing.jsx'
import { fromKey, isScheduledDay, isOneTime, isOneTimeDue } from '../logic/dates.js'
import { habitState, dailyContract } from '../logic/state.js'
import { computeStreaks } from '../logic/streaks.js'
import { dayScore, last30Days } from '../logic/stats.js'

export default function Dashboard({ onOpenHabit }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const habits = useStore((s) => s.habits)
  const entries = useStore((s) => s.entries)
  const adjustments = useStore((s) => s.adjustments)
  const today = useStore((s) => s.today)
  const toggleToday = useStore((s) => s.toggleToday)

  const active = useMemo(() => habits.filter((h) => h.ativo), [habits])

  const data = useMemo(
    () =>
      active.map((habit) => {
        const map = entries[habit.id] || {}
        const entry = map[today]
        return {
          habit,
          entry,
          state: habitState(habit, entry, adjustments, today),
          scheduled: isScheduledDay(habit, today),
          onetimeDue: isOneTimeDue(habit, today),
        }
      }),
    [active, entries, adjustments, today],
  )

  const due = useMemo(() => data.filter((d) => d.scheduled || d.onetimeDue), [data])
  const contract = useMemo(() => dailyContract(due.map((d) => ({ state: d.state }))), [due])

  const rows = useMemo(
    () => data.filter((d) => (isOneTime(d.habit) ? d.onetimeDue : true)),
    [data],
  )

  const score = useMemo(() => dayScore(active, entries, today), [active, entries, today])
  const days = useMemo(() => last30Days(active, entries, today), [active, entries, today])
  const streak = useMemo(
    () =>
      active.reduce((max, h) => Math.max(max, computeStreaks(h, entries[h.id] || {}, today).current), 0),
    [active, entries, today],
  )

  const d = fromKey(today)
  const dateLabel = `${tList('weekdays')[d.getDay()] || ''}, ${d.getDate()} ${tList('months')[d.getMonth()] || ''}`

  return (
    <div className="px-5 pt-7 pb-8">
      <p className="text-sm font-medium text-muted">{dateLabel}</p>

      <div className="mt-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('dashboard.todayScore')}</p>
          <p className="mt-1 font-display text-5xl font-bold leading-none tabular-nums text-fg">{score}</p>
          <p className="mt-2 text-sm text-muted tabular-nums">
            {contract.met}/{contract.total} · {t('dashboard.streak')} {streak}
          </p>
        </div>
        <ProgressRing pct={score} color="rgb(var(--accent))" size={92} stroke={6}>
          <span className="text-[11px] text-muted">/ 100</span>
        </ProgressRing>
      </div>

      <div
        className="mt-5 grid grid-cols-[repeat(15,minmax(0,1fr))] gap-1"
        role="img"
        aria-label={t('dashboard.last30')}
      >
        {days.map((day) => (
          <span
            key={day.date}
            title={`${day.date}: ${day.score}%`}
            className="aspect-square rounded-[3px]"
            style={
              day.score > 0
                ? { background: 'rgb(var(--accent))', opacity: Math.max(0.12, day.score / 100) }
                : { background: 'rgb(var(--line))' }
            }
          />
        ))}
      </div>

      {rows.length > 0 && (
        <div className="mt-6 border-t border-line">
          <AnimatePresence mode="popLayout">
            {rows.map((item) => (
              <motion.div
                key={item.habit.id}
                layout
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0 }}
              >
                <HabitRow
                  habit={item.habit}
                  entry={item.entry}
                  state={item.state}
                  onOpen={() => onOpenHabit(item.habit.id)}
                  onToggle={toggleToday}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {active.length === 0 && (
        <div className="mt-4">
          <EmptyState onAction={() => onOpenHabit(null)} />
        </div>
      )}
    </div>
  )
}
