import { useState } from 'react'
import { useT } from '../i18n/index.js'
import { fmtShort, freqKind } from '../logic/dates.js'
import { habitState } from '../logic/state.js'
import { lightHaptic } from '../services/haptics.js'
import { playMarkSound } from '../services/sound.js'

export default function HabitRow({ habit, entry, state, onOpen, onToggle }) {
  const [pop, setPop] = useState(false)
  const { t, tList } = useT()
  const isOnetime = habit.tipo === 'onetime'
  const current = entry?.valor ?? 0

  const s = state || habitState(habit, entry, [], '')
  const met = s === 'met' || s === 'above_standard' || s === 'standard_raised'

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
    <div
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
      className="flex cursor-pointer items-center gap-3 border-b border-line py-3"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-panel2 text-base">
        {habit.icone}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-fg">{habit.nome}</p>
        <p className={`truncate text-xs ${met ? 'text-fg' : 'text-muted'}`}>{valueLine}</p>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          if (!met) {
            setPop(true)
            lightHaptic()
            playMarkSound()
          }
          onToggle(habit.id)
        }}
        onAnimationEnd={() => setPop(false)}
        aria-label={met ? t('habitRow.unmarkDone') : t('habitRow.markDone')}
        aria-pressed={met}
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border text-lg font-semibold ${
          pop ? 'mark-pop' : ''
        } ${met ? 'border-transparent bg-accent text-ink' : 'border-edge bg-transparent text-fg'}`}
      >
        {met ? '✓' : '+'}
      </button>
    </div>
  )
}
