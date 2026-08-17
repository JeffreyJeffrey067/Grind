import { useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import ProgressRing from './ProgressRing.jsx'
import { useT } from '../i18n/index.js'
import { fmtShort } from '../logic/dates.js'

function toneFor(id) {
  let n = 0
  for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 997
  const spread = n / 997
  return spread
}

const TYPE_GLYPH = { binario: '✓', quantidade: '#', duracao: '⏱', onetime: '📅' }

export default function HabitRow({ habit, entry, pct, atRisk = false, nudge = null, onOpen, onToggle }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const todayDone = entry && (entry.completo || (entry.valor ?? 0) >= habit.meta_atual)
  const tone = useMemo(() => toneFor(habit.id), [habit.id])
  const isOnetime = habit.tipo === 'onetime'
  const current = entry?.valor ?? 0
  const glyph = TYPE_GLYPH[habit.tipo] || ''

  const detail = (() => {
    if (isOnetime) return t('habitRow.onetimeDue', fmtShort(habit.data_prazo, tList('months')))
    if (habit.tipo === 'binario') return t('habitRow.yesNo')
    const u = habit.unidade ? ` ${habit.unidade.trim()}` : habit.tipo === 'duracao' ? ' min' : ''
    const freq = habit.frequencia === 'diaria' ? t('habitRow.daily') : t('habitRow.perWeek', habit.frequencia.length)
    return `${current} / ${habit.meta_atual}${u} · ${freq}`
  })()

  return (
    <motion.div
      layout
      onClick={onOpen}
      whileTap={{ scale: 0.985 }}
      className={`relative cursor-pointer rounded-2xl border px-3.5 py-3 ${isOnetime ? 'border-dashed' : ''}`}
      style={{
        background: todayDone ? 'rgba(52,211,153,0.07)' : 'rgba(16,16,18,0.6)',
        borderColor: todayDone ? 'rgba(52,211,153,0.35)' : 'rgba(34,34,38,0.9)',
        boxShadow: todayDone ? '0 0 24px -10px rgba(52,211,153,0.55)' : 'none',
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
          <p className={`truncate text-[11px] ${todayDone ? 'font-semibold text-emerald-400' : 'text-zinc-500'}`}>
            <span className="mr-1 text-[10px] opacity-70">{glyph}</span>
            {todayDone ? t('habitRow.doneToday') : detail}
          </p>
          {!todayDone && atRisk && (
            <p className="mt-0.5 truncate text-[10px] font-bold text-gold">
              🔥 {t('habitRow.atRisk')} · {t('habitRow.atRiskAction')}
            </p>
          )}
          {!todayDone && nudge && (
            <p className="mt-0.5 truncate text-[10px] font-bold text-brand-300">↑ {t('habitRow.levelUp', nudge.remaining)}</p>
          )}
        </div>

        {habit.tipo === 'binario' || isOnetime ? (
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
                ? { background: '#34d399', boxShadow: '0 0 16px -2px rgba(52,211,153,0.9)' }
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
            <ProgressRing pct={pct} color={pct >= 100 ? '#34d399' : '#a78bfa'} size={34} stroke={3.5}>
              <span className={`text-[9px] font-extrabold tabular-nums ${pct >= 100 ? 'text-emerald-400' : 'text-brand-200'}`}>{pct}%</span>
            </ProgressRing>
          </div>
        )}
      </div>
    </motion.div>
  )
}