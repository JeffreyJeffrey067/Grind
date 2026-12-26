import { motion, useReducedMotion } from 'framer-motion'
import { useT } from '../i18n/index.js'
import { fmtShort, freqKind } from '../logic/dates.js'
import { habitState } from '../logic/state.js'

export default function HabitRow({ habit, entry, state, onOpen, onToggle }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const isOnetime = habit.tipo === 'onetime'
  const current = entry?.valor ?? 0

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
    if (habit.tipo === 'binario') return met ? t('habitRow.doneToday') : t('habitRow.notDone')
    return `${current} / ${habit.meta_atual}${unit} · ${freq}`
  })()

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
      className={`relative cursor-pointer rounded-xl border px-3.5 py-3 ${
        met ? 'border-brand-400/40 bg-panel' : 'border-line bg-panel'
      } ${isOnetime ? 'border-dashed' : ''}`}
    >
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-panel2 text-base">
          {habit.icone}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-zinc-100">{habit.nome}</p>
          <p className={`truncate text-[11px] ${met ? 'text-brand-300' : 'text-muted'}`}>{valueLine}</p>
        </div>

        {isBinary ? (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onToggle(habit.id)
            }}
            aria-label={met ? t('habitRow.unmarkDone') : t('habitRow.markDone')}
            aria-pressed={met}
            className={`tap relative flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${
              met ? 'bg-brand-400' : 'bg-zinc-700'
            }`}
          >
            <motion.span
              layout
              className="h-6 w-6 rounded-full bg-white"
              animate={{ x: met ? 20 : 0 }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 30 }}
            />
          </button>
        ) : (
          <span className={`shrink-0 text-xs font-semibold tabular-nums ${met ? 'text-brand-300' : 'text-muted'}`}>
            {Math.round(Math.min(100, ((entry?.valor ?? 0) / (habit.meta_atual || 1)) * 100))}%
          </span>
        )}
      </div>
    </motion.div>
  )
}
