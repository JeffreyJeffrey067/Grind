import { useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import ProgressRing from './ProgressRing.jsx'
import { useT } from '../i18n/index.js'

function toneFor(id) {
  let n = 0
  for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 997
  const spread = n / 997
  return spread
}

export default function HabitRow({ habit, entry, pct, onOpen, onToggle }) {
  const reduce = useReducedMotion()
  const { t } = useT()
  const todayDone = entry && (entry.completo || (entry.valor ?? 0) >= habit.meta_atual)
  const tone = useMemo(() => toneFor(habit.id), [habit.id])

  const detail = (() => {
    if (habit.tipo === 'binario') return t('habitRow.yesNo')
    const u = habit.unidade ? ` ${habit.unidade.trim()}` : habit.tipo === 'duracao' ? ' min' : ''
    const freq = habit.frequencia === 'diaria' ? t('habitRow.daily') : t('habitRow.perWeek', habit.frequencia.length)
    return `${habit.meta_atual}${u} · ${freq}`
  })()

  return (
    <motion.div
      layout
      onClick={onOpen}
      whileTap={{ scale: 0.985 }}
      className="relative cursor-pointer rounded-2xl border px-3.5 py-3"
      style={{
        background: todayDone ? 'rgba(167,139,250,0.07)' : 'rgba(16,16,18,0.6)',
        borderColor: todayDone ? 'rgba(167,139,250,0.35)' : 'rgba(34,34,38,0.9)',
        boxShadow: todayDone ? '0 0 24px -10px rgba(167,139,250,0.6)' : 'none',
      }}
    >
      <div className="flex items-center gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg"
          style={{
            background: `rgba(167,139,250,${0.14 + tone * 0.08})`,
            boxShadow: 'inset 0 0 0 1px rgba(167,139,250,0.25)',
          }}
        >
          {habit.icone}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{habit.nome}</p>
          <p className={`truncate text-[11px] ${todayDone ? 'font-semibold text-brand-300' : 'text-zinc-500'}`}>
            {todayDone ? t('habitRow.doneToday') : detail}
          </p>
        </div>

        {habit.tipo === 'binario' ? (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onToggle(habit.id)
            }}
            aria-label={todayDone ? t('habitRow.unmarkDone') : t('habitRow.markDone')}
            className={`tap relative flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${
              todayDone ? '' : 'bg-zinc-700'
            }`}
            style={
              todayDone
                ? { background: '#a78bfa', boxShadow: '0 0 16px -2px rgba(167,139,250,0.9)' }
                : {}
            }
          >
            <motion.span
              layout
              className="h-6 w-6 rounded-full bg-white shadow"
              animate={{ x: todayDone ? 20 : 0 }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 30 }}
            />
          </button>
        ) : (
          <div className="flex shrink-0 items-center gap-1.5">
            <ProgressRing pct={pct} color="#a78bfa" size={34} stroke={3.5}>
              <span className="text-[9px] font-extrabold tabular-nums text-brand-200">{pct}%</span>
            </ProgressRing>
          </div>
        )}
      </div>
    </motion.div>
  )
}