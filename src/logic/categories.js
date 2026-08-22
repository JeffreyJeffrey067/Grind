import { addDays, startOfWeek, isScheduledDay, isOneTime } from './dates.js'
import { dayProgress, countDoneInRange, scheduledCountInRange } from './stats.js'

export function categoryName(habit) {
  return String(habit.categoria || 'Geral').trim() || 'Geral'
}

export function eligibleCategoryHabits(category, habits) {
  return habits.filter((h) => h.ativo !== false && !isOneTime(h) && categoryName(h) === category)
}

export function categoryDailyProgress(category, habits, entries, date) {
  const eligible = eligibleCategoryHabits(category, habits).filter((h) => isScheduledDay(h, date))
  if (eligible.length === 0) return null
  return Math.round(eligible.reduce((s, h) => s + dayProgress(h, entries[h.id]?.[date]), 0) / eligible.length)
}

export function categoryPeriodProgress(category, habits, entries, start, end) {
  const eligible = eligibleCategoryHabits(category, habits)
  let done = 0
  let req = 0
  for (const h of eligible) {
    done += countDoneInRange(h, entries[h.id] || {}, start, end)
    req += scheduledCountInRange(h, start, end)
  }
  if (req === 0) return null
  return Math.min(100, Math.round((done / req) * 100))
}

export function categoryWeeklyProgress(category, habits, entries, today) {
  return categoryPeriodProgress(category, habits, entries, startOfWeek(today), today)
}

export function categoryMonthlyProgress(category, habits, entries, today) {
  return categoryPeriodProgress(category, habits, entries, today.slice(0, 8) + '01', today)
}

export function categoryWeeklyTrend(category, habits, entries, today) {
  const current = categoryWeeklyProgress(category, habits, entries, today)
  if (current === null) return null
  const ws = startOfWeek(today)
  const previous = categoryPeriodProgress(category, habits, entries, addDays(ws, -7), addDays(ws, -1))
  return { current, previous, delta: previous === null ? null : current - previous }
}