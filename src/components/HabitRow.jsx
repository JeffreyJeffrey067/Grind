import { useState } from 'react'
import { useT } from '../i18n/index.js'
import { fmtShort, freqKind } from '../logic/dates.js'
import { habitState } from '../logic/state.js'
import { hasMinimumVersion, isMinimumEntry, minimumVersionText } from '../logic/minimum.js'
import { lightHaptic } from '../services/haptics.js'
import { playMarkSound } from '../services/sound.js'

export default function HabitRow({ habit, entry, state, onOpen, onToggle, onMinimum }) {
  const [pop, setPop] = useState(false)
  const { t, tList } = useT()
  const isOnetime = habit.tipo === 'onetime'
  const current = entry?.valor ?? 0

  const s = state || habitState(habit, entry, [], '')
  const minimum = isMinimumEntry(entry) || s === 'minimum'
  const met =
    minimum || s === 'met' || s === 'above_standard' || s === 'standard_raised'
  const full = met && !minimum
  const hasMinimum = hasMinimumVersion(habit)
  const minimumText = minimumVersionText(habit)

  const unit = habit.unidade ? ` ${String(habit.unidade).trim()}` : habit.tipo === 'duracao' ? ' min' : ''
  const frequencyKind = freqKind(habit)
  const freq =
    frequencyKind === 'daily'
      ? t('habitRow.daily')
      : frequencyKind === 'weekly'
        ? t('habitRow.perWeek', Array.isArray(habit.frequencia) ? habit.frequencia.length : 0)
        : ''

  const valueLine = (() => {
    if (isOnetime) {
      const due = t('habitRow.onetimeDue', fmtShort(habit.data_prazo, tList('months')))
      return minimum ? `${t('habitRow.minimum')} · ${due}` : due
    }
    if (habit.tipo === 'binario') {
      return minimum ? t('habitRow.minimum') : full ? t('habitRow.doneToday') : t('habitRow.notDone')
    }
    const progress = `${current} / ${habit.meta_atual}${unit} · ${freq}`
    return minimum ? `${t('habitRow.minimum')} · ${progress}` : progress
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
        {minimumText && (
          <p className="truncate text-[11px] text-muted">{t('habitRow.minimumVersion', minimumText)}</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {hasMinimum && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              if (!minimum) lightHaptic()
              onMinimum?.(habit.id)
            }}
            aria-label={minimum ? t('habitRow.unmarkMinimum') : t('habitRow.markMinimum')}
            aria-pressed={minimum}
            className={`flex h-12 min-w-[44px] items-center justify-center rounded-xl border px-2 text-xs font-semibold ${
              minimum
                ? 'border-accent bg-accent/15 text-fg'
                : 'border-edge bg-transparent text-fg'
            }`}
          >
            {t('habitRow.minButton')}
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            if (!full) {
              setPop(true)
              lightHaptic()
              playMarkSound()
            }
            onToggle(habit.id)
          }}
          onAnimationEnd={() => setPop(false)}
          aria-label={full ? t('habitRow.unmarkDone') : t('habitRow.markDone')}
          aria-pressed={full}
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border text-lg font-semibold ${
            pop ? 'mark-pop' : ''
          } ${full ? 'border-transparent bg-accent text-ink' : 'border-edge bg-transparent text-fg'}`}
        >
          {full ? '✓' : '+'}
        </button>
      </div>
    </div>
  )
}
