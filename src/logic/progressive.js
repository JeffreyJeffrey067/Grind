import { addDays, isOneTime } from './dates.js'
import { consecutiveFullSuccessDays, last7DaysFailureCount } from './streaks.js'
import { countDoneInRange, scheduledCountInRange } from './stats.js'

export function evaluateAdjustment(habit, entries, today, adjustedToday = false) {
  if (habit.tipo === 'binario' || isOneTime(habit)) return null
  if (adjustedToday) return null

  const success = consecutiveFullSuccessDays(habit, entries, today)
  if (success >= habit.dias_sucesso_seguidos) {
    return { motivo: 'subida', meta_nova: habit.meta_atual + habit.passo }
  }

  const fails = last7DaysFailureCount(habit, entries, today)
  if (fails >= habit.falhas_semana) {
    const novo = Math.max(1, habit.meta_atual - habit.passo)
    if (novo < habit.meta_atual) {
      return { motivo: 'descida', meta_nova: novo }
    }
  }

  return null
}

export function alreadyAdjustedToday(adjustments, habitId, today) {
  return adjustments.some((a) => a.habit_id === habitId && a.data === today)
}

export const OVERLOAD_NUDGE_WINDOW = 2

export function getOverloadNudge(habit, entries, today) {
  if (!habit) return null
  if (habit.tipo === 'binario' || isOneTime(habit)) return null
  if (habit.ativo === false) return null
  const target = Number(habit.dias_sucesso_seguidos) || 0
  if (target <= 0) return null
  const current = consecutiveFullSuccessDays(habit, entries, today)
  const remaining = target - current
  if (remaining <= 0 || remaining > OVERLOAD_NUDGE_WINDOW) return null
  return { current, target, remaining }
}

function pctOfScheduled(habit, entries, today, offset) {
  const start = addDays(today, -(7 + offset))
  const end = addDays(today, -(1 + offset))
  const done = countDoneInRange(habit, entries, start, end)
  const total = scheduledCountInRange(habit, start, end)
  return total > 0 ? (done / total) * 100 : 0
}

export function deloadMetrics(habit, entries, today) {
  const avg7 = Math.round(pctOfScheduled(habit, entries, today, 0))
  const prevPct = pctOfScheduled(habit, entries, today, 7)
  const delta = prevPct === 0 ? 0 : Math.round(((avg7 - prevPct) / prevPct) * 100)
  return { avg7, delta }
}

export const STREAK_MILESTONES = new Set([7, 30, 100])