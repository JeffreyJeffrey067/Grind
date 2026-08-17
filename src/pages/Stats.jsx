import { useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import ProgressRing from '../components/ProgressRing.jsx'
import { computeStreaks } from '../logic/streaks.js'
import { weekProgress, monthProgress, trendPct } from '../logic/stats.js'
import { categoryDailyProgress, categoryWeeklyProgress, categoryMonthlyProgress, categoryWeeklyTrend } from '../logic/categories.js'
import { isOneTime, isScheduledDay } from '../logic/dates.js'
import { CATEGORIAS } from '../db/db.js'

export default function Stats() {
  const reduce = useReducedMotion()
  const { t } = useT()
  const habits = useStore((s) => s.habits)
  const entries = useStore((s) => s.entries)
  const today = useStore((s) => s.today)

  const active = habits.filter((h) => h.ativo)

  const rows = useMemo(
    () =>
      active.map((habit) => {
        const map = entries[habit.id] || {}
        return {
          habit,
          week: weekProgress(habit, map, today),
          month: monthProgress(habit, map, today),
          trend: trendPct(habit, map, today),
          streaks: computeStreaks(habit, map, today),
        }
      }),
    [active, entries, today],
  )

  const catList = useMemo(() => {
    const map = new Map()
    for (const h of active) {
      if (isOneTime(h)) continue
      const c = (h.categoria || 'Geral').trim() || 'Geral'
      if (!map.has(c)) map.set(c, [])
      map.get(c).push(h)
    }
    const known = CATEGORIAS.filter((c) => map.has(c))
    const other = [...map.keys()].filter((c) => !CATEGORIAS.includes(c)).sort()
    return [...known, ...other].map((name) => ({
      name,
      count: map.get(name).length,
      daily: categoryDailyProgress(name, active, entries, today),
      week: categoryWeeklyProgress(name, active, entries, today),
      month: categoryMonthlyProgress(name, active, entries, today),
      delta: categoryWeeklyTrend(name, active, entries, today)?.delta ?? null,
    }))
  }, [active, entries, today])

  const avgWeek = rows.length ? Math.round(rows.reduce((s, r) => s + r.week.pct, 0) / rows.length) : 0
  const scheduledToday = rows.filter((r) => isScheduledDay(r.habit, today))
  const totalDoneToday = scheduledToday.filter((r) => {
    const e = entries[r.habit.id]?.[today]
    return e && (e.completo || (e.valor ?? 0) >= r.habit.meta_atual)
  }).length
  const bestStreak = rows.reduce((m, r) => Math.max(m, r.streaks.current), 0)

  return (
    <div className="px-4 pt-6 pb-8">
      <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-black tracking-tight">{t('stats.title')}</h1>
        <p className="text-sm font-medium text-muted">{t('stats.subtitle')}</p>
      </motion.div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <StatCard label={t('stats.week')} value={`${avgWeek}%`} color="#a78bfa" />
        <StatCard label={t('stats.today')} value={`${totalDoneToday}/${scheduledToday.length}`} color="#c4b5fd" />
        <StatCard label={t('stats.best')} value={`${bestStreak}`} color="#facc15" suffix={t('stats.days')} />
      </div>

      {catList.length > 0 && (
        <div className="mt-5">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">{t('categories.title')}</span>
          </div>
          <div className="space-y-3">
            {catList.map((c, i) => {
              const up = c.delta !== null && c.delta > 0
              const down = c.delta !== null && c.delta < 0
              const trendText =
                c.delta === null
                  ? t('categories.none')
                  : up
                    ? t('categories.up', c.delta)
                    : down
                      ? t('categories.down', -c.delta)
                      : t('categories.flat')
              return (
                <motion.div
                  key={c.name}
                  initial={reduce ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="card"
                >
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{c.name}</p>
                      <p className="text-xs text-muted">{t('categories.habits', c.count)}</p>
                    </div>
                    <span className={`shrink-0 text-[10px] font-bold tabular-nums ${up ? 'text-emerald-400' : down ? 'text-rose-400' : 'text-muted'}`}>
                      {trendText}
                    </span>
                    {c.week !== null ? (
                      <ProgressRing pct={c.week} color="#a78bfa" size={44} stroke={5}>
                        <span className="text-[10px] font-extrabold tabular-nums">{c.week}%</span>
                      </ProgressRing>
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center text-xs font-bold text-muted">—</span>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <MiniStat label={t('categories.daily')} value={c.daily} />
                    <MiniStat label={t('categories.week')} value={c.week} />
                    <MiniStat label={t('categories.month')} value={c.month} />
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      )}

      <div className="mt-5 space-y-3">
        {rows.map((r, i) => {
          const diff = r.trend.current - r.trend.previous
          return (
            <motion.div
              key={r.habit.id}
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="card"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg text-lg" style={{ background: 'rgba(167,139,250,0.14)' }}>
                  {r.habit.icone}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{r.habit.nome}</p>
                  <p className="text-xs text-muted">{t('stats.streakLine', r.streaks.current, r.streaks.best)}</p>
                </div>
                <ProgressRing pct={r.week.pct} color="#a78bfa" size={46} stroke={5}>
                  <span className="text-[10px] font-extrabold tabular-nums">{r.week.pct}%</span>
                </ProgressRing>
              </div>
              <div className="mt-3 flex items-center justify-between rounded-xl bg-panel2 px-3 py-2 text-xs">
                <span className="text-muted">{t('stats.month', r.month.pct)}</span>
                <span className={diff === 0 ? 'text-muted' : diff > 0 ? 'font-bold text-emerald-400' : 'font-bold text-rose-400'}>
                  {diff > 0 ? t('stats.up', diff) : diff < 0 ? t('stats.down', Math.abs(diff)) : t('stats.same')}
                </span>
              </div>
            </motion.div>
          )
        })}
        {rows.length === 0 && (
          <p className="card text-center text-sm text-muted">{t('stats.empty')}</p>
        )}
      </div>
    </div>
  )
}

function StatCard({ label, value, color, suffix }) {
  return (
    <div className="card flex flex-col items-center gap-1 py-4">
      <span className="text-xs text-muted">{label}</span>
      <span className="text-2xl font-black tabular-nums" style={{ color }}>
        {value}
        {suffix && <span className="ml-1 text-xs font-semibold text-muted">{suffix}</span>}
      </span>
    </div>
  )
}

function MiniStat({ label, value }) {
  return (
    <div className="rounded-xl bg-panel2 px-2 py-2 text-center">
      <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-0.5 text-sm font-extrabold tabular-nums text-zinc-200">{value === null ? '—' : `${value}%`}</p>
    </div>
  )
}