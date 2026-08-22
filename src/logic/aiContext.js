import { addDays, startOfWeek, isScheduledDay, isOneTime } from './dates.js'
import { dailyProgress, weekProgress, countDoneInRange, scheduledCountInRange } from './stats.js'
import { computeStreaks, isStreakAtRisk } from './streaks.js'
import { getOverloadNudge } from './progressive.js'
import { categoryName, categoryDailyProgress, categoryWeeklyProgress, categoryMonthlyProgress, categoryWeeklyTrend } from './categories.js'
import { goalProgress, goalStatus, daysLeft } from './goals.js'

function isDoneToday(habit, entries, date) {
  const e = entries[habit.id]?.[date]
  return !!(e && (e.completo || (e.valor ?? 0) >= habit.meta_atual))
}

function rangeTotals(habits, entries, start, end) {
  let done = 0
  let required = 0
  for (const h of habits) {
    done += countDoneInRange(h, entries[h.id] || {}, start, end)
    required += scheduledCountInRange(h, start, end)
  }
  return { done, required, pct: required > 0 ? Math.min(100, Math.round((done / required) * 100)) : 0 }
}

export function buildAiContext({ habits = [], entries = {}, goals = [], milestones = [], today }) {
  const recurring = habits.filter((h) => !isOneTime(h))
  const active = recurring.filter((h) => h.ativo !== false)
  const onetimes = habits.filter(isOneTime)

  const scheduled = active.filter((h) => isScheduledDay(h, today))
  const doneToday = scheduled.filter((h) => isDoneToday(h, entries, today))
  const progress = dailyProgress(active, entries, today)

  const atRisk = active
    .filter((h) => isStreakAtRisk(h, entries[h.id] || {}, today))
    .map((h) => ({
      name: h.nome,
      icon: h.icone || '',
      streak: computeStreaks(h, entries[h.id] || {}, today).current,
    }))

  const overload = active
    .map((h) => ({ h, n: getOverloadNudge(h, entries[h.id] || {}, today) }))
    .filter((x) => x.n)
    .map((x) => ({ name: x.h.nome, icon: x.h.icone || '', remaining: x.n.remaining }))

  const ws = startOfWeek(today)
  const week = { start: ws, ...rangeTotals(active, entries, ws, today) }
  const last7 = { ...rangeTotals(active, entries, addDays(today, -6), today) }

  const catSet = new Set(active.map(categoryName))
  const categories = [...catSet]
    .map((name) => {
      const trend = categoryWeeklyTrend(name, active, entries, today)
      return {
        name,
        daily: categoryDailyProgress(name, active, entries, today),
        weekly: categoryWeeklyProgress(name, active, entries, today),
        monthly: categoryMonthlyProgress(name, active, entries, today),
        delta: trend ? trend.delta : null,
      }
    })
    .filter((c) => c.weekly !== null || c.daily !== null || c.monthly !== null)

  const habitsList = active.map((h) => {
    const map = entries[h.id] || {}
    const streaks = computeStreaks(h, map, today)
    const wp = weekProgress(h, map, today)
    const n = getOverloadNudge(h, map, today)
    return {
      name: h.nome,
      icon: h.icone || '',
      type: h.tipo,
      category: categoryName(h),
      goal_id: h.goal_id || null,
      meta: h.meta_atual,
      unit: h.tipo === 'duracao' ? 'min' : String(h.unidade || '').trim(),
      streak: streaks.current,
      best: streaks.best,
      weekPct: wp.pct,
      atRisk: isStreakAtRisk(h, map, today),
      overload: n ? n.remaining : null,
    }
  })

  const goalList = goals
    .filter((g) => g.ativo)
    .map((g) => {
      const prog = goalProgress(g, milestones, habits, entries, today)
      return {
        name: g.nome,
        icon: g.icone || '🎯',
        status: goalStatus(g, prog.pct, today),
        pct: prog.pct,
        kind: prog.kind,
        daysLeft: daysLeft(g, today),
      }
    })

  const oneTimeList = onetimes
    .filter((h) => {
      if (h.ativo === false) return false
      const due = h.data_prazo || ''
      if (isDoneToday(h, entries, due)) return false
      return true
    })
    .map((h) => {
      const due = h.data_prazo || ''
      return {
        name: h.nome,
        icon: h.icone || '',
        due: due || null,
        overdue: !!due && due < today,
      }
    })

  return {
    date: today,
    daily: {
      progress,
      scheduled: scheduled.length,
      done: doneToday.length,
      remaining: scheduled.length - doneToday.length,
      atRisk,
      overload,
    },
    week,
    last7,
    categories,
    habits: habitsList,
    goals: goalList,
    onetime: oneTimeList,
  }
}