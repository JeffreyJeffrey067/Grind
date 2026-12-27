import { useMemo } from 'react'
import { useT } from '../i18n/index.js'
import { weeklyReview } from '../logic/weeklyReview.js'

export default function WeeklyReview({ habits, entries, today }) {
  const { t } = useT()
  const review = useMemo(() => weeklyReview(habits, entries, today), [habits, entries, today])
  const rows = review.habits.filter((r) => r.required > 0)
  const showRanking = review.best !== null && review.worst !== null

  return (
    <section className="card mt-5" aria-label={t('weekly.title')}>
      <h2 className="text-sm font-semibold text-fg">{t('weekly.title')}</h2>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted">{t('weekly.avgScore')}</p>
          <p className="mt-1 font-display text-4xl font-bold leading-none tabular-nums text-fg">
            {`${review.avgScore}%`}
          </p>
        </div>
        {review.delta !== null && (
          <div className="text-right text-xs">
            <DeltaValue delta={review.delta} t={t} />
            <p className="mt-0.5 text-muted">{t('weekly.vsPrev')}</p>
          </div>
        )}
      </div>

      {showRanking && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <HabitRank label={t('weekly.best')} row={review.best} />
          <HabitRank label={t('weekly.worst')} row={review.worst} />
        </div>
      )}

      <div className="mt-4 border-t border-line pt-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          {t('weekly.perHabit')}
        </p>
        {rows.length > 0 ? (
          <ul className="mt-3 space-y-3">
            {rows.map((r) => (
              <li key={r.habit.id}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate font-semibold text-fg">
                    {r.habit.icone} {r.habit.nome}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted">
                    {t('weekly.daysCount', r.done, r.required)} · {r.pct}%
                  </span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${r.pct}%` }} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-muted">{t('weekly.none')}</p>
        )}
      </div>

      <p className="mt-3 text-[11px] text-muted">{t('weekly.minimumNote')}</p>
    </section>
  )
}

function DeltaValue({ delta, t }) {
  if (delta === 0) return <p className="text-muted">{t('weekly.same')}</p>
  return (
    <p className="font-semibold tabular-nums text-fg">
      {delta > 0 ? t('weekly.up', delta) : t('weekly.down', Math.abs(delta))}
    </p>
  )
}

function HabitRank({ label, row }) {
  return (
    <div className="min-w-0 rounded-xl bg-panel2 px-3 py-2.5">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="mt-1 truncate text-sm font-bold text-fg">
        {row.habit.icone} {row.habit.nome}
      </p>
      <p className="mt-0.5 text-xs tabular-nums text-muted">{`${row.pct}%`}</p>
    </div>
  )
}
