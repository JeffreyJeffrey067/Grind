import { isScheduledDay, isOneTime } from './dates.js'
import { isStreakAtRisk } from './streaks.js'
import { getOverloadNudge } from './progressive.js'

export function parseTime(time) {
  if (typeof time !== 'string') return null
  const m = time.match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

function isDone(habit, entries, date) {
  const e = entries[habit.id]?.[date]
  return !!(e && (e.completo || (e.valor ?? 0) >= habit.meta_atual))
}

export function computeDueNotifications({ settings = {}, habits = [], entries = {}, today, nowMinutes }) {
  const due = []
  if (!settings.notificationsEnabled) return due

  const recurring = habits.filter((h) => h.ativo !== false && !isOneTime(h))
  const scheduled = recurring.filter((h) => isScheduledDay(h, today))
  const remaining = scheduled.filter((h) => !isDone(h, entries, today)).length

  const reminderMin = parseTime(settings.reminderTime)
  if (settings.dailyReminder && reminderMin !== null && typeof nowMinutes === 'number' && nowMinutes >= reminderMin && remaining > 0) {
    due.push({ kind: 'daily', remaining })
  }

  if (settings.streakWarnings) {
    const atRisk = recurring.filter((h) => isStreakAtRisk(h, entries[h.id] || {}, today)).map((h) => h.nome)
    if (atRisk.length > 0) due.push({ kind: 'streak', atRisk })
  }

  if (settings.overloadReminders) {
    const overload = recurring
      .map((h) => ({ h, n: getOverloadNudge(h, entries[h.id] || {}, today) }))
      .filter((x) => x.n)
      .map((x) => x.h.nome)
    if (overload.length > 0) due.push({ kind: 'overload', overload })
  }

  return due
}