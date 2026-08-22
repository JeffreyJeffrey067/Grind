import { useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { addDays, fromKey, isScheduledDay } from '../logic/dates.js'
import { dayProgress } from '../logic/stats.js'
import { useT } from '../i18n/index.js'

export default function CompletionChart({ habits, entries, today }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const [range, setRange] = useState(7)
  const weekdays = tList('weekdays')

  const data = useMemo(() => {
    const days = range === 7 ? 7 : 30
    const out = []
    for (let i = days - 1; i >= 0; i--) {
      const d = addDays(today, -i)
      const eligible = habits.filter(
        (h) => (!h.data_criacao || h.data_criacao.slice(0, 10) <= d) && isScheduledDay(h, d),
      )
      const pct = eligible.length
        ? Math.round(eligible.reduce((s, h) => s + dayProgress(h, entries[h.id]?.[d]), 0) / eligible.length)
        : null
      const day = fromKey(d)
      out.push({
        key: d,
        label: range === 7 ? weekdays[day.getDay()] : `${String(day.getDate()).padStart(2, '0')}/${String(day.getMonth() + 1).padStart(2, '0')}`,
        pct,
      })
    }
    return out
  }, [habits, entries, today, range, weekdays])

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-zinc-200">{t('dashboard.chartTitle')}</h3>
        <div className="flex rounded-full border border-line bg-panel p-0.5">
          {[7, 30].map((r) => (
            <button
              type="button"
              key={r}
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              className={`tap min-h-11 rounded-full px-3 py-1 text-xs font-bold transition ${
                range === r ? 'bg-brand-400/20 text-brand-200' : 'text-zinc-500'
              }`}
            >
              {r === 7 ? t('dashboard.chart7') : t('dashboard.chart30')}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 h-40">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 4, left: -26, bottom: 0 }}>
            <defs>
              <linearGradient id="brandFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.45} />
                <stop offset="100%" stopColor="#a78bfa" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#1c1c20" strokeDasharray="3 6" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: '#8a8a93' }}
              tickLine={false}
              axisLine={false}
              interval={range === 7 ? 0 : 4}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 50, 100]}
              tick={{ fontSize: 10, fill: '#8a8a93' }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              cursor={{ stroke: '#a78bfa44' }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null
                const v = payload[0].value
                return (
                  <div className="rounded-xl border border-line bg-panel px-3 py-2 text-xs shadow-xl">
                    <p className="font-bold text-zinc-200">{label}</p>
                    <p className="mt-0.5 font-extrabold tabular-nums text-brand-300">{v === null ? '—' : `${v}%`}</p>
                  </div>
                )
              }}
            />
            <Area
              type="monotone"
              dataKey="pct"
              stroke="#a78bfa"
              strokeWidth={2.5}
              fill="url(#brandFill)"
              dot={false}
              connectNulls
              isAnimationActive={!reduce}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}