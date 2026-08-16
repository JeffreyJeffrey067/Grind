import { addDays, daysBetween } from './dates.js'

export function isDayCompleted(habit, entry, meta = habit.meta_atual) {
  if (!entry) return false
  if (habit.tipo === 'binario') return !!entry.completo
  return (entry.valor ?? 0) >= meta
}

export function computeStreaks(habit, entries, today) {
  const meta = habit.meta_atual
  let best = 0
  let run = 0
  const dates = Object.keys(entries).filter((d) => isDayCompleted(habit, entries[d], meta)).sort()

  for (let i = 0; i < dates.length; i++) {
    const prev = dates[i - 1]
    if (prev && daysBetween(prev, dates[i]) === 1) {
      run += 1
    } else {
      run = 1
    }
    if (run > best) best = run
  }

  let current = 0
  let cursor = today
  if (!isDayCompleted(habit, entries[cursor], meta)) {
    cursor = addDays(cursor, -1)
  }
  while (isDayCompleted(habit, entries[cursor], meta)) {
    current += 1
    cursor = addDays(cursor, -1)
  }

  return { current, best }
}

export function consecutiveSuccessDays(habit, entries, today) {
  const meta = habit.meta_atual
  let run = 0
  let cursor = today
  if (!isDayCompleted(habit, entries[cursor], meta)) {
    cursor = addDays(cursor, -1)
  }
  while (isDayCompleted(habit, entries[cursor], meta)) {
    run += 1
    cursor = addDays(cursor, -1)
  }
  return run
}

export function last7DaysFailureCount(habit, entries, today) {
  let fails = 0
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, -i)
    if (!isDayCompleted(habit, entries[d], habit.meta_atual)) fails += 1
  }
  return fails
}