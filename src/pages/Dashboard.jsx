import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import { useSettings } from '../store/settings.js'
import HabitRow from '../components/HabitRow.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ProgressRing from '../components/ProgressRing.jsx'
import CompletionChart from '../components/CompletionChart.jsx'
import CountUp from '../components/CountUp.jsx'
import { fromKey, addDays } from '../logic/dates.js'
import { computeStreaks } from '../logic/streaks.js'
import { weekProgress } from '../logic/stats.js'
import { CATEGORIAS } from '../db/db.js'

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

function dayPct(habit, entry) {
  if (!entry) return 0
  if (entry.completo) return 100
  return Math.min(100, Math.round(((entry.valor ?? 0) / habit.meta_atual) * 100))
}

export default function Dashboard({ onOpenHabit }) {
  const reduce = useReducedMotion()
  const narrow = useIsNarrow()
  const { t, tList } = useT()
  const habits = useStore((s) => s.habits)
  const entries = useStore((s) => s.entries)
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
        }
      }),
    [active, entries, today],
  )

  const doneToday = data.filter((d) => d.entry && (d.entry.completo || (d.entry.valor ?? 0) >= d.habit.meta_atual)).length
  const remaining = active.length - doneToday

  const overall = useMemo(() => {
    if (!data.length) return 0
    return Math.round(data.reduce((s, d) => s + dayPct(d.habit, d.entry), 0) / data.length)
  }, [data])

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
      const allDone = data.every((d) => {
        const e = entries[d.habit.id]?.[cursor]
        return e && (e.completo || (e.valor ?? 0) >= d.habit.meta_atual)
      })
      if (allDone) count += 1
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
      </motion.div>

      {active.length > 0 && (
        <p className={`mt-3 text-xs font-semibold ${doneToday === active.length ? 'text-brand-300' : 'text-zinc-400'}`}>
          {doneToday === active.length ? t('dashboard.allDone') : t('dashboard.remaining', remaining)}
        </p>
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
              <ProgressRing pct={overall} color="#a78bfa" size={narrow ? 140 : 148} stroke={11}>
                <div className="text-center">
                  <CountUp value={overall} className="font-display text-[40px] font-extrabold leading-none tabular-nums text-glow-brand" />
                  <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.2em] text-muted">{t('dashboard.overall')}</p>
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

          <CompletionChart habits={active} entries={entries} today={today} />
        </>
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
                <span className="text-[11px] font-semibold text-zinc-600">
                  {group.items.filter((d) => d.entry && (d.entry.completo || (d.entry.valor ?? 0) >= d.habit.meta_atual)).length}/{group.items.length}
                </span>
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
                        pct={d.week.pct}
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