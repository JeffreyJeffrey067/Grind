import { daysBetween, isOneTime, isScheduledDay, addDays, datePart } from './dates.js'
import { periodCompletion } from './stats.js'

export function sortMilestones(milestones, goalId) {
  return (Array.isArray(milestones) ? milestones : [])
    .filter((m) => m && m.goal_id === goalId)
    .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
}

export function volumeCapable(habit) {
  return !!habit && !isOneTime(habit) && (habit.tipo === 'quantidade' || habit.tipo === 'duracao')
}

function goalStartKey(goal, today) {
  return datePart(goal.data_inicio) || datePart(goal.data_criacao) || today
}

export function volumeUnit(habit) {
  if (!habit) return ''
  if (habit.tipo === 'duracao') return 'min'
  return String(habit.unidade ?? '').trim()
}

export function accumulateVolume(habits, entries, start, end) {
  let total = 0
  for (const h of habits) {
    const created = datePart(h.data_criacao)
    const from = created && created > start ? created : start
    let d = from
    while (d <= end) {
      if (isScheduledDay(h, d)) {
        total += entries[h.id]?.[d]?.valor ?? 0
      }
      d = addDays(d, 1)
    }
  }
  return total
}

export function goalProgress(goal, milestones, habits, entries, today) {
  if (!goal) return { pct: 0, done: 0, total: 0, kind: 'none' }

  const ms = sortMilestones(milestones, goal.id)
  if (ms.length > 0) {
    const total = ms.length
    const done = ms.filter((m) => m.completo).length
    return { pct: Math.min(100, Math.round((done / total) * 100)), done, total, kind: 'milestones' }
  }

  const assoc = habits.filter((h) => h.goal_id === goal.id && h.ativo && !isOneTime(h))
  const target = Number(goal.meta_volume)
  const volHabits = assoc.filter(volumeCapable)
  if (target > 0 && volHabits.length > 0) {
    const start = goalStartKey(goal, today)
    const acumulado = Math.round(accumulateVolume(volHabits, entries, start, today) * 100) / 100
    const pct = Math.min(100, Math.floor((acumulado / target) * 100))
    return { pct, done: acumulado, total: target, kind: 'volume', unit: volumeUnit(volHabits[0]) }
  }

  if (assoc.length > 0) {
    const start = goalStartKey(goal, today)
    const pcts = assoc.map((h) => periodCompletion(h, entries[h.id] || {}, start, today))
    const avg = Math.round(pcts.reduce((s, p) => s + p, 0) / assoc.length)
    return { pct: Math.min(100, avg), done: avg, total: 100, kind: 'habits' }
  }

  return { pct: 0, done: 0, total: 0, kind: 'none' }
}

export function goalStatus(goal, pct, today) {
  if (!goal) return 'paused'
  if (!goal.ativo) return 'paused'
  if (pct >= 100) return 'done'
  if (typeof goal.data_prazo === 'string' && goal.data_prazo && today > goal.data_prazo) return 'overdue'
  return 'active'
}

export function daysLeft(goal, today) {
  if (typeof goal?.data_prazo !== 'string' || !goal.data_prazo) return null
  return daysBetween(today, goal.data_prazo)
}