import { addDays, datePart, isScheduledDay, nextScheduledDay, prevScheduledDay, isOneTime } from './dates.js'
import { isFullCompletion, isMinimumEntry } from './minimum.js'

export function isDayCompleted(habit, entry, meta = habit.meta_atual) {
  return !!entry?.completo
}

export function computeStreaks(habit, entries, today) {
  if (isOneTime(habit)) return { current: 0, best: 0 }
  const meta = habit.meta_atual
  const created = datePart(habit.data_criacao)
  const createdLimit = created || '0000-00-00'

  const completed = Object.keys(entries)
    .filter((d) => isScheduledDay(habit, d) && isDayCompleted(habit, entries[d], meta))
    .sort()

  // Records (best streak) only count full completions; minimum days keep the
  // current streak but never raise the record.
  const fullDays = Object.keys(entries)
    .filter((d) => isScheduledDay(habit, d) && isFullCompletion(entries[d]))
    .sort()
  let best = 0
  let run = 0
  for (let i = 0; i < fullDays.length; i++) {
    const d = fullDays[i]
    const prev = fullDays[i - 1]
    run = prev && d === nextScheduledDay(habit, prev) ? run + 1 : 1
    if (run > best) best = run
  }

  let current = 0
  let cursor = today
  if (!isScheduledDay(habit, cursor)) {
    cursor = prevScheduledDay(habit, cursor)
  }
  if (cursor < createdLimit) {
    return { current: 0, best }
  }
  if (!isDayCompleted(habit, entries[cursor], meta)) {
    if (cursor === today) {
      cursor = prevScheduledDay(habit, cursor)
      if (cursor < createdLimit) return { current: 0, best }
    } else {
      return { current: 0, best }
    }
  }
  while (isDayCompleted(habit, entries[cursor], meta) && cursor >= createdLimit) {
    current += 1
    cursor = prevScheduledDay(habit, cursor)
  }

  return { current, best }
}

export function consecutiveSuccessDays(habit, entries, today) {
  return computeStreaks(habit, entries, today).current
}

/**
 * Consecutive scheduled days with a full completion, used by progressive
 * overload and milestones. A minimum day breaks the run; a pending today is
 * skipped so the nudge can still see yesterday's run before today is logged.
 */
export function consecutiveFullSuccessDays(habit, entries, today) {
  if (isOneTime(habit)) return 0
  const created = datePart(habit.data_criacao) || '0000-00-00'
  let cursor = today
  if (!isScheduledDay(habit, cursor)) cursor = prevScheduledDay(habit, cursor)
  if (cursor < created) return 0
  if (cursor === today) {
    if (isMinimumEntry(entries[today])) return 0
    if (!isFullCompletion(entries[today])) {
      cursor = prevScheduledDay(habit, cursor)
      if (cursor < created) return 0
    }
  }
  if (!isFullCompletion(entries[cursor])) return 0
  let count = 0
  while (cursor >= created && isFullCompletion(entries[cursor])) {
    count += 1
    cursor = prevScheduledDay(habit, cursor)
  }
  return count
}

export function isStreakAtRisk(habit, entries, today) {
  if (!habit || isOneTime(habit)) return false
  if (habit.ativo === false) return false
  if (!isScheduledDay(habit, today)) return false
  if (isDayCompleted(habit, entries[today])) return false
  return computeStreaks(habit, entries, today).current > 0
}

export function last7DaysFailureCount(habit, entries, today) {
  const created = datePart(habit.data_criacao)
  let fails = 0
  for (let i = 1; i <= 7; i++) {
    const d = addDays(today, -i)
    if (created && d < created) continue
    if (!isScheduledDay(habit, d)) continue
    if (!isDayCompleted(habit, entries[d], habit.meta_atual)) fails += 1
  }
  return fails
}