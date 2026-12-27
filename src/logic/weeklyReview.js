import { addDays, datePart, isScheduledDay, isOneTimeDue } from './dates.js'
import { isDayCompleted } from './streaks.js'
import { dayProgress } from './stats.js'

const WINDOW_DAYS = 7
export const MIN_ELIGIBLE_DAYS = 3

function isDueOn(habit, date) {
  if (!habit || habit.ativo === false) return false
  const created = datePart(habit.data_criacao)
  if (created && date < created) return false
  return isScheduledDay(habit, date) || isOneTimeDue(habit, date)
}

/** Daily score for the review, or null when no habit is due that day. */
function dayReviewScore(habits, entries, date) {
  const due = habits.filter((h) => isDueOn(h, date))
  if (!due.length) return null
  let sum = 0
  for (const h of due) sum += dayProgress(h, entries?.[h.id]?.[date])
  return Math.round(sum / due.length)
}

/** Average of daily scores over days with at least one due habit. */
function averageScore(habits, entries, start, end) {
  let sum = 0
  let days = 0
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const score = dayReviewScore(habits, entries, d)
    if (score === null) continue
    sum += score
    days += 1
  }
  return days > 0 ? Math.round(sum / days) : null
}

function habitWindowStats(habit, entries, start, end) {
  const created = datePart(habit.data_criacao)
  let done = 0
  let required = 0
  for (let d = start; d <= end; d = addDays(d, 1)) {
    if (created && d < created) continue
    if (!isScheduledDay(habit, d)) continue
    required += 1
    if (isDayCompleted(habit, entries[d])) done += 1
  }
  return {
    done,
    required,
    pct: required > 0 ? Math.round((done / required) * 100) : 0,
  }
}

/**
 * Weekly review for the 7 full days up to yesterday (today is not counted),
 * compared to the 7 days before. Uses only habit and entry records loaded from
 * Dexie. Days before a habit was created never count. A minimum day counts as
 * completed for the per-habit day count and as 50% of the daily score.
 * Best/worst only include habits with at least 3 possible days, and only when
 * there are at least 2 eligible habits.
 */
export function weeklyReview(habits, entries, today) {
  const list = (habits || []).filter((h) => h && h.ativo !== false)
  const safeEntries = entries || {}
  const end = addDays(today, -1)
  const start = addDays(today, -WINDOW_DAYS)
  const prevEnd = addDays(start, -1)
  const prevStart = addDays(start, -WINDOW_DAYS)

  const avgScore = averageScore(list, safeEntries, start, end) ?? 0
  const prevAvgScore = averageScore(list, safeEntries, prevStart, prevEnd)
  const delta = prevAvgScore === null ? null : avgScore - prevAvgScore

  const rows = list.map((habit) => ({
    habit,
    ...habitWindowStats(habit, safeEntries[habit.id] || {}, start, end),
  }))

  const eligible = rows.filter((row) => row.required >= MIN_ELIGIBLE_DAYS)
  let best = null
  let worst = null
  if (eligible.length >= 2) {
    for (const row of eligible) {
      if (!best || row.pct > best.pct) best = row
      if (!worst || row.pct < worst.pct) worst = row
    }
  }

  return {
    start,
    end,
    avgScore,
    prevAvgScore,
    delta,
    best,
    worst,
    habits: rows,
  }
}
