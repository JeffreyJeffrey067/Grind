import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import { useSettings } from '../store/settings.js'
import HabitRow from '../components/HabitRow.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ProgressRing from '../components/ProgressRing.jsx'
import CountUp from '../components/CountUp.jsx'
import { fromKey, addDays, isScheduledDay, isOneTime, isOneTimeDue } from '../logic/dates.js'
import { computeStreaks, isStreakAtRisk } from '../logic/streaks.js'
import { getOverloadNudge } from '../logic/progressive.js'
import { weekProgress, dayProgress, dailyProgress } from '../logic/stats.js'
import { categoryWeeklyTrend } from '../logic/categories.js'
import { goalProgress, goalStatus, daysLeft } from '../logic/goals.js'
import { CATEGORIAS } from '../db/db.js'
import { useAuth } from '../store/auth.js'

const CompletionChart = lazy(() => import('../components/CompletionChart.jsx'))

function fmtVol(n) {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10)
}

function greetingFor(today, greetings) {
  const dayOfYear = Math.floor((fromKey(today) - new Date(fromKey(today).getFullYear(), 0, 0)) / 86400000)
  return greetings[dayOfYear % greetings.length]
}

function useIsNarrow() {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 380px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 380px)')
    const onChange = (e) => setNarrow(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return narrow
}

export default function Dashboard({ onOpenHabit, onOpenGoal, onAddGoal }) {
  const reduce = useReducedMotion()
  const narrow = useIsNarrow()
  const { t, tList } = useT()
  const mantra = useAuth((s) => (s.preferences ? s.preferences.mantra : null))
  const habits = useStore((s) => s.habits)
  const entries = useStore((s) => s.entries)
  const goals = useStore((s) => s.goals)
  const milestones = useStore((s) => s.milestones)
  const today = useStore((s) => s.today)
  const toggleToday = useStore((s) => s.toggleToday)
  const reminderTime = useSettings((s) => s.reminderTime)

  const active = habits.filter((h) => h.ativo)
  const greet = greetingFor(today, tList('dashboard.greeting'))

  const data = useMemo(
    () =>
      active.map((habit) => {
        const map = entries[habit.id] || {}
        return {
          habit,
          entry: map[today],
          streaks: computeStreaks(habit, map, today),
          week: weekProgress(habit, map, today),
          day: dayProgress(habit, map[today]),
          scheduled: isScheduledDay(habit, today),
          onetimeDue: isOneTimeDue(habit, today),
          atRisk: isStreakAtRisk(habit, map, today),
          nudge: getOverloadNudge(habit, map, today),
        }
      }),
    [active, entries, today],
  )

  const goalRows = useMemo(
    () =>
      goals
        .filter((g) => g.ativo)
        .map((goal) => {
          const prog = goalProgress(goal, milestones, habits, entries, today)
          const status = goalStatus(goal, prog.pct, today)
          const left = daysLeft(goal, today)
          return { goal, prog, status, left }
        }),
    [goals, milestones, habits, entries, today],
  )

  const onetimeDue = useMemo(() => data.filter((d) => d.onetimeDue), [data])

  const atRisk = useMemo(() => data.filter((d) => d.atRisk), [data])
  const nudgeHabits = useMemo(() => data.filter((d) => d.nudge), [data])

  const catNames = useMemo(() => {
    const set = new Set()
    for (const h of active) {
      if (isOneTime(h)) continue
      set.add((h.categoria || 'Geral').trim() || 'Geral')
    }
    const known = CATEGORIAS.filter((c) => set.has(c))
    const other = [...set].filter((c) => !CATEGORIAS.includes(c)).sort()
    return [...known, ...other]
  }, [active])

  const catRows = useMemo(
    () =>
      catNames
        .map((name) => {
          const trend = categoryWeeklyTrend(name, active, entries, today)
          if (!trend) return null
          return { name, pct: trend.current, delta: trend.delta }
        })
        .filter(Boolean),
    [catNames, active, entries, today],
  )

  const scheduledCount = data.filter((d) => d.scheduled).length
  const doneToday = data.filter(
    (d) => d.scheduled && d.entry && (d.entry.completo || (d.entry.valor ?? 0) >= d.habit.meta_atual),
  ).length
  const remaining = scheduledCount - doneToday

  const overall = useMemo(() => dailyProgress(active, entries, today), [active, entries, today])

  const bestStreak = useMemo(() => data.reduce((m, d) => Math.max(m, d.streaks.current), 0), [data])

  const fullDays = useMemo(() => {
    if (!data.length) return 0
    const start = data.reduce((m, d) => {
      const created = d.habit.data_criacao ? d.habit.data_criacao.slice(0, 10) : null
      return created && created > m ? created : m
    }, today)
    let count = 0
    let cursor = start
    while (cursor <= today) {
      const anyScheduled = data.some((d) => isScheduledDay(d.habit, cursor))
      if (anyScheduled) {
        const allDone = data.every((d) => {
          const e = entries[d.habit.id]?.[cursor]
          return !isScheduledDay(d.habit, cursor) || (e && (e.completo || (e.valor ?? 0) >= d.habit.meta_atual))
        })
        if (allDone) count += 1
      }
      cursor = addDays(cursor, 1)
    }
    return count
  }, [data, entries, today])

  const groups = useMemo(() => {
    const map = new Map()
    for (const d of data) {
      const cat = (d.habit.categoria || 'Geral').trim() || 'Geral'
      if (!map.has(cat)) map.set(cat, [])
      map.get(cat).push(d)
    }
    const known = CATEGORIAS.filter((c) => map.has(c))
    const other = [...map.keys()].filter((c) => !CATEGORIAS.includes(c)).sort()
    return [...known, ...other].map((cat) => ({ cat, items: map.get(cat) }))
  }, [data])

  const [bannerDismissed, setBannerDismissed] = useState(false)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(id)
  }, [])
  const showReminder = useMemo(() => {
    if (bannerDismissed || remaining <= 0) return false
    const [h, m] = (reminderTime || '20:00').split(':').map(Number)
    return now.getHours() * 60 + now.getMinutes() >= h * 60 + m
  }, [bannerDismissed, remaining, reminderTime, now])

  return (
    <div className="px-5 pt-7 pb-8">
      <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="font-display text-[26px] font-extrabold leading-tight tracking-tight">{greet.line}</h1>
        <p className="mt-1 text-sm text-muted">{greet.sub}</p>
        {mantra && <p className="mt-3 text-[11px] font-semibold tracking-wide text-zinc-600">“{mantra}”</p>}
      </motion.div>

      {(atRisk.length > 0 || nudgeHabits.length > 0) && (
        <div className="mt-5 space-y-2">
          {atRisk.length > 0 && (
            <button className="card flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left" onClick={() => onOpenHabit(atRisk[0].habit.id)}>
              <span className="text-base">🔥</span>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-zinc-300">{t('dashboard.atRisk', atRisk.length)}</span>
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-gold">{t('dashboard.completeToday')}</span>
            </button>
          )}
          {nudgeHabits.length > 0 && (
            <button className="card flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left" onClick={() => onOpenHabit(nudgeHabits[0].habit.id)}>
              <span className="text-base">↑</span>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-zinc-300">{t('dashboard.readyUp', nudgeHabits.length)}</span>
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-brand-300">{t('dashboard.levelUp')}</span>
            </button>
          )}
        </div>
      )}

      {active.length > 0 && scheduledCount > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <SummaryCell label={t('dashboard.completed')} value={`${doneToday} / ${scheduledCount}`} accent={doneToday === scheduledCount} />
          <SummaryCell label={t('dashboard.progress')} value={`${overall}%`} accent={overall >= 100} />
          <SummaryCell label={t('dashboard.remainingLabel')} value={`${remaining}`} accent={remaining === 0} />
        </div>
      )}

      {active.length > 0 && (
        <>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className={`mt-5 flex items-center justify-center ${narrow ? 'gap-3' : 'gap-4'}`}
          >
            <div className={`${narrow ? 'w-[76px]' : 'w-[86px]'} text-right`}>
              <p className="flex items-center justify-end gap-1 font-display text-3xl font-extrabold tabular-nums leading-none">
                <span className="text-lg text-gold">⚡</span>
                <CountUp value={bestStreak} />
              </p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted">{t('dashboard.streak')}</p>
            </div>

            <div className="flex min-w-0 flex-col items-center">
              <ProgressRing pct={overall} color={overall >= 100 ? '#34d399' : '#a78bfa'} size={narrow ? 140 : 148} stroke={11}>
                <div className="text-center">
                  <CountUp
                    value={overall}
                    className={`font-display text-[40px] font-extrabold leading-none tabular-nums ${
                      overall >= 100 ? 'text-emerald-400 text-glow-success' : 'text-glow-brand'
                    }`}
                  />
                  <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.2em] text-muted">{t('dashboard.dailyProgress')}</p>
                </div>
              </ProgressRing>
            </div>

            <div className={`${narrow ? 'w-[76px]' : 'w-[86px]'}`}>
              <p className="font-display text-3xl font-extrabold tabular-nums leading-none">
                <CountUp value={fullDays} />
              </p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted">{t('dashboard.fullDays')}</p>
            </div>
          </motion.div>

          <Suspense fallback={<div className="mt-6 h-40" />}>
            <CompletionChart habits={active} entries={entries} today={today} />
          </Suspense>
        </>
      )}

      {catRows.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">{t('categories.title')}</span>
          </div>
          <div className="card divide-y divide-line/60 px-3.5 py-1">
            {catRows.map((c) => {
              const up = c.delta !== null && c.delta > 0
              const down = c.delta !== null && c.delta < 0
              return (
                <div key={c.name} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-zinc-300">{c.name}</span>
                  <span className="text-sm font-extrabold tabular-nums text-zinc-100">{c.pct}%</span>
                  <span
                    className={`w-16 shrink-0 text-right text-[10px] font-bold tabular-nums ${
                      up ? 'text-emerald-400' : down ? 'text-rose-400' : 'text-muted'
                    }`}
                  >
                    {c.delta === null
                      ? t('categories.none')
                      : up
                        ? t('categories.up', c.delta)
                        : down
                          ? t('categories.down', -c.delta)
                          : t('categories.flat')}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {goalRows.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">{t('dashboard.goals')}</span>
            <button type="button" onClick={onAddGoal} className="tap text-[11px] font-bold text-brand-300 hover:text-brand-200">
              +
            </button>
          </div>
          <div className="space-y-2">
            {goalRows.map(({ goal, prog, status, left }) => (
              <button
                key={goal.id}
                onClick={() => onOpenGoal(goal.id)}
                className="card w-full text-left transition active:scale-[0.98]"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg"
                    style={{ background: `${goal.cor}22`, boxShadow: `inset 0 0 0 1px ${goal.cor}44` }}
                  >
                    {goal.icone}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{goal.nome}</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-panel2">
                      <div className="h-full rounded-full" style={{ width: `${prog.pct}%`, background: goal.cor }} />
                    </div>
                    {prog.kind === 'volume' && (
                      <p className="mt-1 text-[10px] font-semibold tabular-nums text-zinc-500">
                        {fmtVol(prog.done)} / {fmtVol(prog.total)} {prog.unit}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-extrabold tabular-nums" style={{ color: goal.cor }}>
                      {prog.pct}%
                    </p>
                    <p className={`text-[10px] font-semibold ${status === 'overdue' ? 'text-rose-400' : 'text-muted'}`}>
                      {status === 'done'
                        ? t('goals.statusDone')
                        : status === 'overdue'
                          ? t('goals.overdueDays', Math.abs(left ?? 0))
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
      )}

      {onetimeDue.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">{t('dashboard.onetimeToday')}</span>
          </div>
          <div className="space-y-2">
            <AnimatePresence mode="popLayout">
              {onetimeDue.map((d) => (
                <motion.div
                  key={d.habit.id}
                  layout
                  initial={reduce ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                >
                  <HabitRow
                    habit={d.habit}
                    entry={d.entry}
                    pct={d.day}
                    onOpen={() => onOpenHabit(d.habit.id)}
                    onToggle={toggleToday}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}

      <AnimatePresence>
        {showReminder && (
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
            className="mt-5 flex items-start justify-between gap-3 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3"
          >
            <p className="text-sm font-semibold text-gold">⏰ {t('dashboard.reminderMsg')}</p>
            <button
              onClick={() => setBannerDismissed(true)}
              aria-label={t('reminder.close')}
              className="-m-2 shrink-0 rounded-full p-2 text-lg leading-none text-gold/70 hover:text-gold"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-6 space-y-6">
        <AnimatePresence>
          {groups.map((group) => (
            <div key={group.cat}>
              <div className="mb-2 flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">{group.cat}</span>
                {(() => {
                  const scheduled = group.items.filter((d) => d.scheduled)
                  const done = scheduled.filter(
                    (d) => d.entry && (d.entry.completo || (d.entry.valor ?? 0) >= d.habit.meta_atual),
                  ).length
                  return scheduled.length > 0 ? (
                    <span className="text-[11px] font-semibold text-zinc-600">
                      {done}/{scheduled.length}
                    </span>
                  ) : null
                })()}
              </div>
              <div className="space-y-2">
                <AnimatePresence mode="popLayout">
                  {group.items.map((d) => (
                    <motion.div
                      key={d.habit.id}
                      layout
                      initial={reduce ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    >
                      <HabitRow
                        habit={d.habit}
                        entry={d.entry}
                        pct={d.day}
                        atRisk={d.atRisk}
                        nudge={d.nudge}
                        onOpen={() => onOpenHabit(d.habit.id)}
                        onToggle={toggleToday}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          ))}
        </AnimatePresence>
      </div>

      {active.length === 0 && (
        <div className="mt-4">
          <EmptyState variant={0} onAction={() => onOpenHabit(null)} />
        </div>
      )}
    </div>
  )
}

function SummaryCell({ label, value, accent }) {
  return (
    <div className="card !p-2.5 text-center">
      <p className="text-[9px] font-bold uppercase tracking-widest text-muted">{label}</p>
      <p className={`mt-0.5 text-sm font-extrabold tabular-nums ${accent ? 'text-emerald-400' : 'text-zinc-200'}`}>{value}</p>
    </div>
  )
}