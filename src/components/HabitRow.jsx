import { useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import ProgressRing from './ProgressRing.jsx'
import { useT } from '../i18n/index.js'
import { fmtShort, freqKind } from '../logic/dates.js'
import { habitState } from '../logic/state.js'

function toneFor(id) {
  let n = 0
  for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 997
  const spread = n / 997
  return spread
}

const TYPE_GLYPH = { binario: '✓', quantidade: '#', duracao: '⏱', onetime: '📅' }

export default function HabitRow({ habit, entry, pct, state, atRisk = false, nudge = null, onOpen, onToggle }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const tone = useMemo(() => toneFor(habit.id), [habit.id])
  const isOnetime = habit.tipo === 'onetime'
  const current = entry?.valor ?? 0
  const glyph = TYPE_GLYPH[habit.tipo] || ''

  const s = state || habitState(habit, entry, [], '')
  const met = s === 'met' || s === 'above_standard' || s === 'standard_raised'
  const isBinary = habit.tipo === 'binario' || isOnetime

  const unit = habit.unidade ? ` ${String(habit.unidade).trim()}` : habit.tipo === 'duracao' ? ' min' : ''
  const frequencyKind = freqKind(habit)
  const freq =
    frequencyKind === 'daily'
      ? t('habitRow.daily')
      : frequencyKind === 'weekly'
        ? t('habitRow.perWeek', Array.isArray(habit.frequencia) ? habit.frequencia.length : 0)
        : ''

  const valueLine = (() => {
    if (isOnetime) return t('habitRow.onetimeDue', fmtShort(habit.data_prazo, tList('months')))
    if (habit.tipo === 'binario') return t('habitRow.yesNo')
    return `${current} / ${habit.meta_atual}${unit} · ${freq}`
  })()

  const stateLine = (() => {
    if (s === 'below_standard') return { text: t('habitRow.belowStandard'), tone: 'text-gold' }
    if (s === 'above_standard') return { text: t('habitRow.aboveStandard'), tone: 'text-emerald-400' }
    if (s === 'standard_raised') return { text: t('habitRow.standardRaised'), tone: 'text-brand-200' }
    if (s === 'recovery') return { text: t('habitRow.recovery'), tone: 'text-zinc-500' }
    return null
  })()

  const ringColor = s === 'below_standard' ? '#facc15' : met ? '#34d399' : '#71717a'

  return (
    <motion.div
      layout
      role="button"
      tabIndex={0}
      aria-label={habit.nome}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onOpen()
        }
      }}
      whileTap={{ scale: 0.985 }}
      className={`relative cursor-pointer rounded-2xl border px-3.5 py-3 ${isOnetime ? 'border-dashed' : ''}`}
      style={{
        background: met ? 'rgba(52,211,153,0.06)' : 'rgba(16,16,18,0.6)',
        borderColor: s === 'below_standard' ? 'rgba(250,204,21,0.3)' : met ? 'rgba(52,211,153,0.32)' : 'rgba(34,34,38,0.9)',
        boxShadow: met ? '0 0 24px -12px rgba(52,211,153,0.5)' : 'none',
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
          <p className={`truncate text-[11px] ${met && !stateLine ? 'font-semibold text-emerald-400' : 'text-zinc-500'}`}>
            <span className="mr-1 text-[10px] opacity-70">{glyph}</span>
            {met && !stateLine ? t('habitRow.doneToday') : valueLine}
          </p>
          {stateLine && (
            <p className={`mt-0.5 truncate text-[10px] font-bold ${stateLine.tone}`}>{stateLine.text}</p>
          )}
          {!met && atRisk && (
            <p className="mt-0.5 truncate text-[10px] font-bold text-gold">
              🔥 {t('habitRow.atRisk')} · {t('habitRow.atRiskAction')}
            </p>
          )}
          {!met && nudge && (
            <p className="mt-0.5 truncate text-[10px] font-bold text-brand-300">↑ {t('habitRow.levelUp', nudge.remaining)}</p>
          )}
        </div>

        {isBinary ? (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onToggle(habit.id)
            }}
            aria-label={met ? t('habitRow.unmarkDone') : t('habitRow.markDone')}
            className={`tap relative flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${
              met ? '' : 'bg-zinc-700'
            }`}
            style={
              met
                ? { background: '#34d399', boxShadow: '0 0 16px -2px rgba(52,211,153,0.9)' }
                : {}
            }
          >
            <motion.span
              layout
              className="h-6 w-6 rounded-full bg-white shadow"
              animate={{ x: met ? 20 : 0 }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 30 }}
            />
          </button>
        ) : (
          <div className="flex shrink-0 items-center gap-1.5">
            <ProgressRing pct={pct} color={ringColor} size={34} stroke={3.5}>
              <span className={`text-[9px] font-extrabold tabular-nums ${met ? 'text-emerald-400' : s === 'below_standard' ? 'text-gold' : 'text-zinc-400'}`}>
                {pct}%
              </span>
            </ProgressRing>
          </div>
        )}
      </div>
    </motion.div>
  )
}
