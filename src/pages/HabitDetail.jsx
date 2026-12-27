import { useMemo, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import MonthlyGrid from '../components/MonthlyGrid.jsx'
import { lightHaptic } from '../services/haptics.js'
import { playMarkSound } from '../services/sound.js'
import { fmtShort } from '../logic/dates.js'
import { computeStreaks } from '../logic/streaks.js'
import { weekProgress } from '../logic/stats.js'
import { hasMinimumVersion, isFullCompletion, isMinimumEntry, minimumVersionText } from '../logic/minimum.js'

export default function HabitDetail({ habitId, onClose, onEdit }) {
  const { t, tList } = useT()
  const months = tList('months')
  const habit = useStore((s) => s.habits.find((h) => h.id === habitId))
  const entries = useStore((s) => s.entries)
  const adjustments = useStore((s) => s.adjustments)
  const today = useStore((s) => s.today)
  const setValue = useStore((s) => s.setValue)
  const toggleToday = useStore((s) => s.toggleToday)
  const toggleMinimumToday = useStore((s) => s.toggleMinimumToday)
  const setNote = useStore((s) => s.setNote)

  const map = entries[habitId] || {}
  const entry = map[today]
  const streaks = useMemo(() => (habit ? computeStreaks(habit, map, today) : { current: 0, best: 0 }), [habit, map, today])
  const week = useMemo(() => (habit ? weekProgress(habit, map, today) : { done: 0, required: 7, pct: 0 }), [habit, map, today])
  const habitAdjustments = useMemo(
    () => adjustments.filter((a) => a.habit_id === habitId).sort((a, b) => (a.data < b.data ? 1 : -1)),
    [adjustments, habitId],
  )

  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const [month, setMonth] = useState(Number(today.slice(5, 7)) - 1)
  const [draft, setDraft] = useState(null)
  const [selectedDay, setSelectedDay] = useState(today)
  const [note, setNoteDraft] = useState(entry?.nota ?? '')
  const [noteSaved, setNoteSaved] = useState(true)
  const [markPop, setMarkPop] = useState(false)

  if (!habit) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <p className="text-sm text-muted">…</p>
      </div>
    )
  }

  const currentValue = draft ?? entry?.valor ?? 0
  const isMinimum = isMinimumEntry(entry)
  const isDone = entry
    ? isFullCompletion(entry) || (!isMinimum && (entry.valor ?? 0) >= habit.meta_atual)
    : false
  const maxSlider = Math.max(habit.meta_atual * 3, 10)
  const selectedEntry = map[selectedDay]
  const selectedNote = selectedEntry?.nota || null
  const selectedIsMinimum = isMinimumEntry(selectedEntry)
  const selectedIsDone = selectedEntry
    ? isFullCompletion(selectedEntry) || (!selectedIsMinimum && (selectedEntry.valor ?? 0) >= habit.meta_atual)
    : false
  const isOnetime = habit.tipo === 'onetime'
  const hasMinimum = hasMinimumVersion(habit)
  const minimumText = minimumVersionText(habit)
  const unit = habit.unidade ? ` ${habit.unidade}` : habit.tipo === 'duracao' ? ' min' : ''

  function commit(value) {
    if (currentValue < habit.meta_atual && value >= habit.meta_atual) {
      lightHaptic()
      playMarkSound()
    }
    setDraft(value)
    setValue(habit.id, today, value)
  }

  function step(delta) {
    commit(Math.max(0, currentValue + delta))
  }

  async function markToday() {
    setDraft(null)
    if (!isDone) {
      setMarkPop(true)
      lightHaptic()
      playMarkSound()
    }
    await toggleToday(habit.id)
  }

  async function markMinimumToday() {
    setDraft(null)
    if (!isMinimum) lightHaptic()
    await toggleMinimumToday?.(habit.id)
  }

  async function saveNote() {
    const clean = note.trim()
    await setNote(habit.id, today, clean)
    setNoteDraft(clean)
    setNoteSaved(true)
  }

  const metaText = isOnetime
    ? `${t('detail.onetime')} · ${fmtShort(habit.data_prazo, months)}`
    : habit.tipo === 'binario'
      ? isMinimum
        ? t('habitRow.minimum')
        : isDone
          ? `${t('detail.goal')} ${t('detail.done')}`
          : t('detail.pending')
      : `${t('detail.goal')} ${habit.meta_atual}${unit}`

  const freqText =
    habit.frequencia && habit.frequencia !== 'diaria' && Array.isArray(habit.frequencia)
      ? ` · ${habit.frequencia.length} ${t('habitRow.perWeek', habit.frequencia.length)}`
      : ''

  const markButtonClass = isDone ? 'btn-accent' : 'btn-ghost'

  return (
    <div className="mx-auto min-h-full w-full max-w-xl px-4 pt-5 pb-8">
      <div className="flex items-center justify-between">
        <button className="btn-ghost !px-3" onClick={onClose}>
          {t('detail.back')}
        </button>
        <button className="btn-ghost !px-3" onClick={() => onEdit(habit)}>
          {t('detail.edit')}
        </button>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-panel2 text-2xl">
          {habit.icone}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold tracking-tight text-fg">{habit.nome}</h1>
          <p className="truncate text-sm text-muted">
            {metaText}
            {freqText}
            {minimumText ? ` · ${t('habitRow.minimumVersion', minimumText)}` : ''}
          </p>
        </div>
      </div>

      {!isOnetime && (
        <div className="mt-5 grid grid-cols-3 gap-2">
          <div className="card px-2 py-3 text-center">
            <p className="text-xl font-bold tabular-nums text-fg">{streaks.current}</p>
            <p className="mt-0.5 text-[11px] text-muted">{t('detail.streakNow')}</p>
          </div>
          <div className="card px-2 py-3 text-center">
            <p className="text-xl font-bold tabular-nums text-fg">{streaks.best}</p>
            <p className="mt-0.5 text-[11px] text-muted">{t('detail.best')}</p>
          </div>
          <div className="card px-2 py-3 text-center">
            <p className="text-xl font-bold tabular-nums text-fg">{week.pct}%</p>
            <p className="mt-0.5 text-[11px] text-muted">{t('detail.week')}</p>
          </div>
        </div>
      )}

      <div className="card mt-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-fg">{t('detail.today')}</span>
          {habit.tipo === 'binario' || isOnetime ? (
            <span className={`text-sm font-semibold ${isDone || isMinimum ? 'text-fg' : 'text-muted'}`}>
              {isMinimum ? t('habitRow.minimum') : isDone ? t('habitRow.doneToday') : t('habitRow.notDone')}
            </span>
          ) : (
            <span className={`text-sm font-semibold tabular-nums ${isDone || isMinimum ? 'text-fg' : 'text-muted'}`}>
              {isMinimum ? `${t('habitRow.minimum')} · ` : ''}
              {currentValue} / {habit.meta_atual}{unit}
            </span>
          )}
        </div>

        {!isOnetime && habit.tipo !== 'binario' && (
          <div className="mt-4 flex items-center gap-3">
            <button className="btn-ghost !h-11 !w-11 !p-0 text-xl" onClick={() => step(-1)} aria-label="−1">
              −
            </button>
            <input
              type="range"
              min={0}
              max={maxSlider}
              value={currentValue}
              onChange={(e) => commit(Number(e.target.value))}
              className="flex-1"
              style={{ accentColor: 'rgb(var(--accent))' }}
            />
            <button className="btn-ghost !h-11 !w-11 !p-0 text-xl" onClick={() => step(1)} aria-label="+1">
              +
            </button>
          </div>
        )}

        <div className="mt-4 flex items-stretch gap-2">
          <button
            className={`${markButtonClass} min-w-0 flex-1 ${markPop ? 'mark-pop' : ''}`}
            onClick={markToday}
            onAnimationEnd={() => setMarkPop(false)}
          >
            {isDone ? t('detail.doneToday') : t('detail.markDone')}
          </button>
          {hasMinimum && (
            <button
              type="button"
              className={`${isMinimum ? 'btn-accent' : 'btn-ghost'} min-w-[64px] whitespace-nowrap px-3`}
              onClick={markMinimumToday}
              aria-label={isMinimum ? t('habitRow.unmarkMinimum') : t('habitRow.markMinimum')}
              aria-pressed={isMinimum}
            >
              {t('habitRow.minButton')}
            </button>
          )}
        </div>
      </div>

      <details className="card mt-4 group">
        <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-fg">
          <span>{t('detail.noteLabel')}</span>
          <span className="text-xs font-normal text-muted">{entry?.nota ? '•' : '+'}</span>
        </summary>
        <textarea
          className="mt-3 w-full resize-none rounded-xl border border-edge bg-panel2 px-3 py-2.5 text-base outline-none focus:border-accent"
          placeholder={t('detail.notePlaceholder')}
          maxLength={200}
          rows={2}
          value={note}
          onChange={(e) => {
            setNoteDraft(e.target.value)
            setNoteSaved(e.target.value.trim() === (entry?.nota ?? ''))
          }}
        />
        <button className="btn-outline-accent mt-2 w-full !py-2 text-xs" disabled={noteSaved} onClick={saveNote}>
          {t('detail.saveNote')}
        </button>
      </details>

      <div className="card mt-4 p-3">
        <MonthlyGrid habit={habit} entries={map} today={today} year={year} month={month} selected={selectedDay} onSelect={setSelectedDay} />
        <div className="mt-3 flex items-center justify-center gap-1">
          <button className="tap btn-ghost !px-3 !py-1 text-xs" onClick={() => (month === 0 ? (setMonth(11), setYear(year - 1)) : setMonth(month - 1))} aria-label={t('detail.prevMonth')}>
            ‹
          </button>
          <button
            className="tap btn-ghost !px-3 !py-1 text-xs"
            onClick={() => {
              setMonth(Number(today.slice(5, 7)) - 1)
              setYear(Number(today.slice(0, 4)))
              setSelectedDay(today)
            }}
          >
            {t('detail.todayBtn')}
          </button>
          <button
            className="tap btn-ghost !px-3 !py-1 text-xs"
            onClick={() => (month === 11 ? (setMonth(0), setYear(year + 1)) : setMonth(month + 1))}
            aria-label={t('detail.nextMonth')}
          >
            ›
          </button>
        </div>
        {(selectedNote || selectedDay !== today) && (
          <div className="mt-3 rounded-xl bg-panel2 px-3 py-2.5">
            {selectedNote ? (
              <p className="text-xs text-fg">
                <span className="font-semibold text-fg">{t('detail.noteForDay')} {fmtShort(selectedDay, months)}:</span>{' '}
                {selectedNote}
              </p>
            ) : (
              <p className="text-xs text-muted">
                {fmtShort(selectedDay, months)} — {selectedIsMinimum ? t('habitRow.minimum') : selectedIsDone ? t('habitRow.doneToday') : t('habitRow.notDone')}
              </p>
            )}
          </div>
        )}
      </div>

      {habitAdjustments.length > 0 && (
        <div className="card mt-4">
          <h3 className="text-sm font-semibold text-fg">{t('detail.adjTitle')}</h3>
          <ul className="mt-3 space-y-2">
            {habitAdjustments.slice(0, 20).map((a) => (
              <li key={a.id} className="flex items-center justify-between rounded-xl bg-panel2 px-3 py-2 text-xs">
                <span className="text-muted">{fmtShort(a.data, months)}</span>
                <span className="font-semibold text-fg">
                  {a.meta_anterior} → {a.meta_nova}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
