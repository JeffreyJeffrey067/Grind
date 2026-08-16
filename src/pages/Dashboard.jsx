import { useMemo } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import HabitCard from '../components/HabitCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ProgressRing from '../components/ProgressRing.jsx'
import { fmtLong } from '../logic/dates.js'
import { computeStreaks } from '../logic/streaks.js'
import { weekProgress } from '../logic/stats.js'

export default function Dashboard({ onOpenHabit }) {
  const reduce = useReducedMotion()
  const habits = useStore((s) => s.habits)
  const entries = useStore((s) => s.entries)
  const today = useStore((s) => s.today)
  const toggleToday = useStore((s) => s.toggleToday)

  const active = habits.filter((h) => h.ativo)

  const data = useMemo(
    () =>
      active.map((habit) => {
        const map = entries[habit.id] || {}
        return {
          habit,
          entry: map[today],
          streaks: computeStreaks(habit, map, today),
          week: weekProgress(habit, map, today),
        }
      }),
    [active, entries, today],
  )

  const doneToday = data.filter((d) => d.entry && (d.entry.completo || (d.entry.valor ?? 0) >= d.habit.meta_atual)).length

  return (
    <div className="px-4 pt-6 pb-8">
      <motion.div layout className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Grind</h1>
          <p className="text-sm font-medium text-muted">{fmtLong(today)}</p>
        </div>
        <div className="flex items-center gap-2">
          <ProgressRing pct={active.length ? (doneToday / active.length) * 100 : 0} color="#facc15" size={52} stroke={5}>
            <span className="text-xs font-extrabold tabular-nums">
              {doneToday}/{active.length}
            </span>
          </ProgressRing>
        </div>
      </motion.div>

      <p className="mt-4 text-sm text-zinc-400">
        {doneToday === active.length && active.length > 0
          ? 'Tudo feito hoje. Estás a dominar.'
          : `Faltam ${active.length - doneToday}${active.length - doneToday === 1 ? ' hábito' : ' hábitos'}. A desculpa não é aqui.`}
      </p>

      <div className="mt-5 space-y-3">
        <AnimatePresence mode="popLayout">
          {data.map((d) => (
            <motion.div
              key={d.habit.id}
              layout
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
            >
              <HabitCard
                habit={d.habit}
                entry={d.entry}
                week={d.week}
                streaks={d.streaks}
                onOpen={() => onOpenHabit(d.habit.id)}
                onToggle={toggleToday}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {active.length === 0 && (
        <EmptyState variant={0} onAction={() => onOpenHabit(null)} actionLabel="Adicionar hábito" />
      )}
    </div>
  )
}