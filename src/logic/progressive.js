import { addDays, daysBetween } from './dates.js'
import { consecutiveSuccessDays, last7DaysFailureCount } from './streaks.js'

export function evaluateAdjustment(habit, entries, today, adjustedToday = false) {
  if (habit.tipo === 'binario') return null
  if (adjustedToday) return null

  const success = consecutiveSuccessDays(habit, entries, today)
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

export function nextAdjustmentGuess(habit, entries, today) {
  const success = consecutiveSuccessDays(habit, entries, today)
  const fails = last7DaysFailureCount(habit, entries, today)
  if (success >= habit.dias_sucesso_seguidos) return 'up'
  if (fails >= habit.falhas_semana) return 'down'
  return null
}

export function progressToNext(habit, entries, today) {
  const success = consecutiveSuccessDays(habit, entries, today)
  const fails = last7DaysFailureCount(habit, entries, today)
  if (success >= habit.dias_sucesso_seguidos) return { kind: 'up', done: habit.dias_sucesso_seguidos, target: habit.dias_sucesso_seguidos }
  if (fails >= habit.falhas_semana) return { kind: 'down', done: habit.falhas_semana, target: habit.falhas_semana }
  const downProgress = (habit.falhas_semana - fails) / habit.falhas_semana
  const upProgress = success / habit.dias_sucesso_seguidos
  if (upProgress >= downProgress) {
    return { kind: 'up', done: success, target: habit.dias_sucesso_seguidos }
  }
  return { kind: 'down', done: fails, target: habit.falhas_semana }
}