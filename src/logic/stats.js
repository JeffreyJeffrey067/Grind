import { addDays, datePart, startOfWeek, isScheduledDay, isOneTime, isOneTimeDue } from './dates.js'
import { isDayCompleted } from './streaks.js'
import { isMinimumEntry } from './minimum.js'

export function dayProgress(habit, entry) {
  if (!habit || !entry) return 0
  if (isMinimumEntry(entry)) return 50
  if (entry.completo) return 100
  const meta = Number(habit.meta_atual)
  if (!meta || meta <= 0) return 0
  const valor = entry.valor ?? 0
  return Math.min(100, Math.floor((valor / meta) * 100))
}

export function dailyProgress(habits, entries, today) {
  const scheduled = habits.filter((h) => h.ativo !== false && !isOneTime(h) && isScheduledDay(h, today))
  if (!scheduled.length) return 0
  let sum = 0
  for (const h of scheduled) sum += dayProgress(h, entries[h.id]?.[today])
  return Math.round(sum / scheduled.length)
}

export function dayScore(habits, entries, date) {
  const due = (habits || []).filter(
    (h) => h && h.ativo !== false && (isScheduledDay(h, date) || isOneTimeDue(h, date)),
  )
  if (!due.length) return 0
  let sum = 0
  for (const h of due) sum += dayProgress(h, entries?.[h.id]?.[date])
  return Math.round(sum / due.length)
}

export function last30Days(habits, entries, today) {
  return Array.from({ length: 30 }, (_, i) => {
    const date = addDays(today, -(29 - i))
    return { date, score: dayScore(habits, entries, date) }
  })
}

export function scheduledCountInRange(habit, start, end) {
  const created = datePart(habit.data_criacao)
  let count = 0
  let d = start
  while (d <= end) {
    if (created && d < created) {
      d = addDays(d, 1)
      continue
    }
    if (isScheduledDay(habit, d)) count += 1
    d = addDays(d, 1)
  }
  return count
}

export function countDoneInRange(habit, entries, start, end) {
  let done = 0
  let d = start
  while (d <= end) {
    if (isScheduledDay(habit, d) && isDayCompleted(habit, entries[d])) done += 1
    d = addDays(d, 1)
  }
  return done
}

export function weekProgress(habit, entries, today) {
  const start = startOfWeek(today)
  const done = countDoneInRange(habit, entries, start, today)
  const required = scheduledCountInRange(habit, start, today)
  return {
    done,
    required,
    pct: required > 0 ? Math.min(100, Math.round((done / required) * 100)) : 0,
  }
}

export function monthProgress(habit, entries, today) {
  const start = today.slice(0, 8) + '01'
  const done = countDoneInRange(habit, entries, start, today)
  const required = scheduledCountInRange(habit, start, today)
  return {
    done,
    required,
    pct: required > 0 ? Math.min(100, Math.round((done / required) * 100)) : 0,
  }
}

export function trendPct(habit, entries, today) {
  const cur = countDoneInRange(habit, entries, addDays(today, -6), today)
  const prev = countDoneInRange(habit, entries, addDays(today, -13), addDays(today, -7))
  return { current: cur, previous: prev }
}

export function periodCompletion(habit, entries, start, end) {
  const done = countDoneInRange(habit, entries, start, end)
  const required = scheduledCountInRange(habit, start, end)
  return required > 0 ? Math.round((done / required) * 100) : 0
}