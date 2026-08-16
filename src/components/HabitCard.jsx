import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import CountUp from './CountUp.jsx'
import { fmtShort, todayKey } from '../logic/dates.js'
import { isDayCompleted } from '../logic/streaks.js'

function formatMeta(habit) {
  if (habit.tipo === 'binario') return ''
  const u = habit.unidade ? ` ${habit.unidade}` : habit.tipo === 'duracao' ? ' min' : ''
  return `${habit.meta_atual}${u}`
}

export default function HabitCard({ habit, entry, week, streaks, onOpen, onToggle }) {
  const reduce = useReducedMotion()
  const [pulse, setPulse] = useState(false)
  const prevDone = useRef(false)
  const todayDone = isDayCompleted(habit, entry)
  const pct = week ? week.pct : 0

  useEffect(() => {
    if (todayDone && !prevDone.current) {
      setPulse(true)
      const t = setTimeout(() => setPulse(false), 700)
      return () => clearTimeout(t)
    }
    prevDone.current = todayDone
  }, [todayDone])

  const meta = formatMeta(habit)

  return (
    <motion.div
      layout
      onClick={onOpen}
      className={`relative cursor-pointer overflow-hidden rounded-2xl border bg-panel p-4 transition-colors ${
        todayDone ? 'border-zinc-700' : 'border-line hover:border-zinc-700'
      }`}
      whileTap={{ scale: 0.98 }}
      animate={pulse ? { scale: [1, 1.02, 1] } : { scale: 1 }}
      transition={reduce ? { duration: 0 } : { duration: 0.35 }}
    >
      {pulse && (
        <motion.div
          className="pointer-events-none absolute inset-0"
          initial={{ opacity: 0.6 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.8 }}
          style={{ background: `radial-gradient(circle at 20% 20%, ${habit.cor}22, transparent 60%)` }}
        />
      )}

      <div className="flex items-center gap-3">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl"
          style={{ background: `${habit.cor}1a`, boxShadow: todayDone ? `0 0 14px -2px ${habit.cor}88` : 'none' }}
        >
          {habit.icone}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{habit.nome}</p>
          <p className="truncate text-xs text-muted">
            Meta {meta || 'feito'} · {week ? `${week.done}/${week.required} esta semana` : ''}
          </p>
        </div>
        <StreakChip current={streaks.current} best={streaks.best} color={habit.cor} />
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
        <motion.div
          className="h-full rounded-full"
          style={{ background: habit.cor, boxShadow: `0 0 10px ${habit.cor}99` }}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 110, damping: 15 }}
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-muted">
          {todayDone
            ? habit.tipo === 'binario'
              ? 'Feito hoje. Próximo passo.'
              : `Meta feita (${habit.meta_atual}${habit.unidade ? ` ${habit.unidade}` : habit.tipo === 'duracao' ? ' min' : ''}).`
            : 'Ainda não fizeste hoje.'}
        </span>
        <motion.button
          onClick={(e) => {
            e.stopPropagation()
            onToggle(habit.id)
          }}
          whileTap={{ scale: 0.8 }}
          aria-label={todayDone ? 'Desmarcar hoje' : 'Marcar feito'}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 text-lg transition-colors ${
            todayDone ? 'border-transparent' : 'border-zinc-600'
          }`}
          style={todayDone ? { background: habit.cor, boxShadow: `0 0 18px -2px ${habit.cor}aa` } : {}}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={todayDone ? '#0a0a0a' : '#71717a'} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </motion.button>
      </div>
    </motion.div>
  )
}

export function StreakChip({ current, best, color }) {
  return (
    <div className="flex shrink-0 flex-col items-end">
      <div className="flex items-center gap-1">
        <span style={{ color }}>🔥</span>
        <CountUp value={current} className="text-sm font-extrabold tabular-nums" />
      </div>
      <span className="text-[10px] font-medium uppercase tracking-wide text-muted">
        {current > 0 && best > 0 && current >= best ? `Recorde · ${fmtShortDate()}`
          : best > 0 ? `Best ${best}` : 'Sem streak'}
      </span>
    </div>
  )
}

function fmtShortDate() {
  return fmtShort(todayKey())
}