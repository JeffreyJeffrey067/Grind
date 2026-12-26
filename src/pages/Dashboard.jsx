import { useMemo } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import HabitRow from '../components/HabitRow.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { fromKey, isScheduledDay, isOneTime, isOneTimeDue } from '../logic/dates.js'
import { habitState, dailyContract } from '../logic/state.js'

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

  const d = fromKey(today)
  const dateLabel = `${tList('weekdays')[d.getDay()] || ''}, ${d.getDate()} ${tList('months')[d.getMonth()] || ''}`
  const pct = contract.total > 0 ? Math.round((contract.met / contract.total) * 100) : 0

  return (
    <div className="px-5 pt-7 pb-8">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-muted">{dateLabel}</p>
        {contract.total > 0 && (
          <p className="text-sm font-semibold tabular-nums text-zinc-200">
            {contract.met}/{contract.total}
          </p>
        )}
      </div>

      {contract.total > 0 && (
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-line" aria-hidden>
          <motion.div
            className="h-full rounded-full bg-brand-400"
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={reduce ? { duration: 0 } : { duration: 0.25 }}
          />
        </div>
      )}

      {rows.length > 0 && (
        <div className="mt-5 space-y-2">
          <AnimatePresence mode="popLayout">
            {rows.map((item) => (
              <motion.div
                key={item.habit.id}
                layout
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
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
