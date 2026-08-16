import { addDays, daysBetween, startOfWeek } from './dates.js'
import { isDayCompleted } from './streaks.js'

function countInRange(habit, entries, start, end) {
  let done = 0
  const meta = habit.meta_atual
  let d = start
  while (daysBetween(start, d) <= daysBetween(start, end)) {
    if (isDayCompleted(habit, entries[d], meta)) done += 1
    d = addDays(d, 1)
  }
  return done
}

export function weekProgress(habit, entries, today) {
  const start = startOfWeek(today)
  const required = habit.frequencia === 'diaria' ? 7 : habit.frequencia.length
  const done = countInRange(habit, entries, start, today)
  return {
    done,
    required,
    pct: Math.min(100, Math.round((done / required) * 100)),
  }
}

export function monthProgress(habit, entries, today) {
  const start = today.slice(0, 8) + '01'
  const elapsed = daysBetween(start, today) + 1
  const required = habit.frequencia === 'diaria' ? elapsed : habit.frequencia.length
  const done = countInRange(habit, entries, start, today)
  return {
    done,
    required,
    pct: Math.min(100, Math.round((done / required) * 100)),
  }
}

export function trendPct(habit, entries, today) {
  const cur = countInRange(habit, entries, addDays(today, -6), today)
  const prev = countInRange(habit, entries, addDays(today, -13), addDays(today, -7))
  return { current: cur, previous: prev }
}

export function periodCompletion(habit, entries, start, end) {
  const required = habit.frequencia === 'diaria' ? daysBetween(start, end) + 1 : habit.frequencia.length
  const done = countInRange(habit, entries, start, end)
  return Math.round((done / required) * 100)
}