import { addDays, isScheduledDay, nextScheduledDay, prevScheduledDay, isOneTime } from './dates.js'

export function isDayCompleted(habit, entry, meta = habit.meta_atual) {
  return !!entry?.completo
}

export function computeStreaks(habit, entries, today) {
  if (isOneTime(habit)) return { current: 0, best: 0 }
  const meta = habit.meta_atual
  const created = habit.data_criacao ? habit.data_criacao.slice(0, 10) : null
  const createdLimit = created || '0000-00-00'

  const completed = Object.keys(entries)
    .filter((d) => isScheduledDay(habit, d) && isDayCompleted(habit, entries[d], meta))
    .sort()

  let best = 0
  let run = 0
  for (let i = 0; i < completed.length; i++) {
    const d = completed[i]
    const prev = completed[i - 1]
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

export function isStreakAtRisk(habit, entries, today) {
  if (!habit || isOneTime(habit)) return false
  if (habit.ativo === false) return false
  if (!isScheduledDay(habit, today)) return false
  if (isDayCompleted(habit, entries[today])) return false
  return computeStreaks(habit, entries, today).current > 0
}

export function last7DaysFailureCount(habit, entries, today) {
  const created = habit.data_criacao ? habit.data_criacao.slice(0, 10) : null
  let fails = 0
  for (let i = 1; i <= 7; i++) {
    const d = addDays(today, -i)
    if (created && d < created) continue
    if (!isScheduledDay(habit, d)) continue
    if (!isDayCompleted(habit, entries[d], habit.meta_atual)) fails += 1
  }
  return fails
}