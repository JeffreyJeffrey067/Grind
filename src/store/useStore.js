import { create } from 'zustand'
import {
  db,
  getAllHabits,
  getAllEntries,
  getAllAdjustments,
  getAllGoals,
  getAllMilestones,
  createHabit as dbCreate,
  updateHabit as dbUpdate,
  deleteHabit as dbDelete,
  setHabitActive,
  upsertEntry,
  deleteEntry,
  addAdjustment,
  createGoal as dbCreateGoal,
  updateGoal as dbUpdateGoal,
  deleteGoal as dbDeleteGoal,
  createMilestone as dbCreateMilestone,
  updateMilestone as dbUpdateMilestone,
  deleteMilestone as dbDeleteMilestone,
  exportData,
  importData,
} from '../db/db.js'
import { todayKey, isOneTime } from '../logic/dates.js'
import { computeStreaks } from '../logic/streaks.js'
import { evaluateAdjustment, alreadyAdjustedToday, deloadMetrics, STREAK_MILESTONES } from '../logic/progressive.js'

let toastSeq = 0
let dayWatcherStarted = false
let deloadTimer = null
const locks = new Map()

function withLock(key, fn) {
  const prev = locks.get(key) || Promise.resolve()
  const run = prev.then(fn)
  locks.set(key, run.catch(() => {}))
  return run
}

export function checkDayRollover(get, set) {
  const t = todayKey()
  if (t !== get().today) set({ today: t })
}

function ensureDayWatcher(get, set) {
  if (dayWatcherStarted) return
  dayWatcherStarted = true
  setInterval(() => checkDayRollover(get, set), 30000)
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkDayRollover(get, set)
    })
  }
}

function indexEntries(list) {
  const map = {}
  for (const e of list) {
    if (!map[e.habit_id]) map[e.habit_id] = {}
    map[e.habit_id][e.data] = e
  }
  return map
}

// The deload modal is debounced so it never interrupts logging; completing the
// habit meanwhile means the user did the work — the pending suggestion dies.
function cancelPendingDeload() {
  if (deloadTimer) {
    clearTimeout(deloadTimer)
    deloadTimer = null
  }
}

function sortHabits(list) {
  return [...list].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
}

export const useStore = create((set, get) => ({
  habits: [],
  entries: {},
  adjustments: [],
  goals: [],
  milestones: [],
  today: todayKey(),
  loading: true,
  toasts: [],
  pendingDeload: null,
  celebration: null,

  async init() {
    const settled = await Promise.allSettled([
      getAllHabits(),
      getAllEntries(),
      getAllAdjustments(),
      getAllGoals(),
      getAllMilestones(),
    ])
    const [habits, entries, adjustments, goals, milestones] = settled.map((r) => (r.status === 'fulfilled' ? r.value : []))
    set({
      habits: sortHabits(habits),
      entries: indexEntries(entries),
      adjustments,
      goals,
      milestones,
      today: todayKey(),
      loading: false,
    })
    ensureDayWatcher(get, set)
  },

  refresh() {
    return get().init()
  },

  addToast(t) {
    const id = ++toastSeq
    set((s) => ({ toasts: [...s.toasts, { id, ...t }] }))
    return id
  },

  dismissToast(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
  },

  async toggleToday(habitId) {
    const { habits, today } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit) return
    const date = isOneTime(habit) ? habit.data_prazo || today : today
    return withLock(`toggle:${habitId}:${date}`, () => get()._toggleToday(habitId, date))
  },

  async _toggleToday(habitId, date) {
    const { habits, entries, today, adjustments } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit) return
    const entry = entries[habitId]?.[date]
    const completed = entry ? entry.completo || (entry.valor ?? 0) >= habit.meta_atual : false
    const toggleable = habit.tipo === 'binario' || isOneTime(habit)

    let nextEntry
    let isCompletion = false
    if (completed) {
      if (entry?.nota) {
        nextEntry = await upsertEntry(habit, date, toggleable ? { completo: false } : { valor: 0, completo: false })
      } else {
        await deleteEntry(habitId, date)
        nextEntry = null
      }
    } else {
      isCompletion = true
      if (toggleable) {
        nextEntry = await upsertEntry(habit, date, { completo: true })
      } else {
        nextEntry = await upsertEntry(habit, date, { valor: habit.meta_atual, completo: true })
      }
    }

    await get().applyEntry(habitId, nextEntry, date)

    if (isCompletion) {
      await get().postCompleteChecks(habitId, entries, adjustments)
    } else {
      await get().maybeDownAdjust(habitId, adjustments)
    }
  },

  async setValue(habitId, date, valor) {
    return withLock(`value:${habitId}:${date}`, () => get()._setValue(habitId, date, valor))
  },

  async _setValue(habitId, date, valor) {
    const { habits, adjustments } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit || isOneTime(habit)) return
    const completo = valor >= habit.meta_atual
    const nextEntry = await upsertEntry(habit, date, { valor, completo })
    await get().applyEntry(habitId, nextEntry, date)
    if (completo) {
      await get().postCompleteChecks(habitId, {}, adjustments)
    } else {
      await get().maybeDownAdjust(habitId, adjustments)
    }
  },

  async applyEntry(habitId, entry, date) {
    set((s) => {
      const habitMap = { ...(s.entries[habitId] || {}) }
      if (entry) {
        habitMap[entry.data] = entry
      } else {
        delete habitMap[date]
      }
      return { entries: { ...s.entries, [habitId]: habitMap } }
    })
  },

  async maybeDownAdjust(habitId, adjustmentsBefore) {
    const { habits, entries, today, adjustments } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit || habit.tipo === 'binario' || isOneTime(habit)) return
    if (habit.descida_recusada === today) return
    if (alreadyAdjustedToday(adjustments, habitId, today)) return
    const adjustment = evaluateAdjustment(habit, entries[habitId] || {}, today)
    if (!adjustment || adjustment.motivo !== 'descida') return
    // setValue fires on every +/- step, so showing the modal immediately pops
    // it mid-interaction and swallows the user's next tap. Wait for a quiet
    // window instead — the modal only surfaces once logging has settled, and
    // is re-validated at fire time in case the habit was completed meanwhile.
    if (deloadTimer) clearTimeout(deloadTimer)
    deloadTimer = setTimeout(() => {
      deloadTimer = null
      const { habits: hs, entries: es, today: td, adjustments: adjNow } = get()
      const h = hs.find((x) => x.id === habitId)
      if (!h || h.tipo === 'binario' || isOneTime(h)) return
      if (h.descida_recusada === td) return
      if (alreadyAdjustedToday(adjNow, habitId, td)) return
      const adj = evaluateAdjustment(h, es[habitId] || {}, td)
      if (!adj || adj.motivo !== 'descida') return
      set({
        pendingDeload: {
          habitId,
          metaAnterior: h.meta_atual,
          metaNova: adj.meta_nova,
          metrics: deloadMetrics(h, es[habitId] || {}, td),
        },
      })
    }, 2000)
  },

  async postCompleteChecks(habitId, entriesBefore, adjustmentsBefore) {
    cancelPendingDeload()
    const { habits, entries, today, adjustments } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit) return
    const map = entries[habitId] || {}

    const { best: prevBest, current: prevCurrent } = computeStreaks(habit, entriesBefore[habitId] || {}, today)
    const { current, best } = computeStreaks(habit, map, today)
    if (current > prevCurrent && (current > prevBest || STREAK_MILESTONES.has(current))) {
      set({
        celebration: {
          habitId,
          habitNome: habit.nome,
          streak: current,
          newBest: current > prevBest,
        },
      })
    }

    if (habit.tipo === 'binario' || isOneTime(habit)) return
    if (alreadyAdjustedToday(adjustments, habitId, today)) return
    if (habit.descida_recusada === today) return
    const adjustment = evaluateAdjustment(habit, map, today)
    if (!adjustment) return

    if (adjustment.motivo === 'descida') {
      set({
        pendingDeload: {
          habitId,
          metaAnterior: habit.meta_atual,
          metaNova: adjustment.meta_nova,
          metrics: deloadMetrics(habit, map, today),
        },
      })
      return
    }

    await dbUpdate(habitId, { meta_atual: adjustment.meta_nova })
    const adj = await addAdjustment({
      habit_id: habitId,
      data: today,
      meta_anterior: habit.meta_atual,
      meta_nova: adjustment.meta_nova,
      motivo: adjustment.motivo,
    })
    await get().applyAdjustment(habit, adj)
    get().addToast({
      kind: adjustment.motivo === 'subida' ? 'adjust-up' : 'adjust-down',
      habitId,
      habitNome: habit.nome,
      metaAnterior: habit.meta_atual,
      metaNova: adjustment.meta_nova,
    })
  },

  async acceptDeload() {
    const { pendingDeload, habits, today, adjustments } = get()
    if (!pendingDeload) return
    const habit = habits.find((h) => h.id === pendingDeload.habitId)
    if (!habit) {
      set({ pendingDeload: null })
      return
    }
    if (alreadyAdjustedToday(adjustments, pendingDeload.habitId, today)) {
      set({ pendingDeload: null })
      return
    }
    await dbUpdate(pendingDeload.habitId, { meta_atual: pendingDeload.metaNova })
    const adj = await addAdjustment({
      habit_id: pendingDeload.habitId,
      data: today,
      meta_anterior: pendingDeload.metaAnterior,
      meta_nova: pendingDeload.metaNova,
      motivo: 'descida',
    })
    await get().applyAdjustment(habit, adj)
    set({ pendingDeload: null })
  },

  async declineDeload() {
    const { pendingDeload } = get()
    if (!pendingDeload) return
    const refused = todayKey()
    await dbUpdate(pendingDeload.habitId, { descida_recusada: refused })
    set((s) => ({
      pendingDeload: null,
      habits: s.habits.map((h) => (h.id === pendingDeload.habitId ? { ...h, descida_recusada: refused } : h)),
    }))
  },

  dismissCelebration() {
    set({ celebration: null })
  },

  async applyAdjustment(habit, adj) {
    set((s) => ({
      adjustments: [adj, ...s.adjustments],
      habits: s.habits.map((h) => (h.id === habit.id ? { ...h, meta_atual: adj.meta_nova } : h)),
    }))
  },

  async addHabit(data) {
    const habit = await dbCreate(data)
    set((s) => ({ habits: sortHabits([...s.habits, habit]) }))
    return habit
  },

  async reorderHabits(orderedIds) {
    const current = get().habits
    const byId = new Map(current.map((h) => [h.id, h]))
    const next = orderedIds
      .map((id, i) => {
        const h = byId.get(id)
        return h ? { ...h, ordem: i } : null
      })
      .filter(Boolean)
    const patches = next.map((h, i) => dbUpdate(h.id, { ordem: i }))
    await Promise.all(patches)
    set((s) => ({
      habits: sortHabits([
        ...next,
        ...s.habits.filter((h) => !orderedIds.includes(h.id)),
      ]),
    }))
  },

  async setNote(habitId, date, nota) {
    const { habits } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit) return
    const nextEntry = await upsertEntry(habit, date, { nota })
    await get().applyEntry(habitId, nextEntry, date)
  },

  async exportBackup() {
    return exportData()
  },

  async importBackup(payload) {
    const imported = await importData(payload)
    set({
      habits: sortHabits(imported.habits),
      entries: indexEntries(imported.entries),
      adjustments: imported.adjustments,
      goals: imported.goals || [],
      milestones: imported.milestones || [],
      today: todayKey(),
      pendingDeload: null,
      celebration: null,
    })
  },

  async addGoal(data) {
    const goal = await dbCreateGoal(data)
    set((s) => ({ goals: [...s.goals, goal] }))
    return goal
  },

  async editGoal(id, patch) {
    await dbUpdateGoal(id, patch)
    set((s) => ({ goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) }))
  },

  async removeGoal(id) {
    await dbDeleteGoal(id)
    set((s) => ({
      goals: s.goals.filter((g) => g.id !== id),
      milestones: s.milestones.filter((m) => m.goal_id !== id),
      habits: s.habits.map((h) => (h.goal_id === id ? { ...h, goal_id: null } : h)),
    }))
  },

  async toggleGoalActive(id) {
    const goal = get().goals.find((g) => g.id === id)
    if (!goal) return
    await dbUpdateGoal(id, { ativo: !goal.ativo })
    set((s) => ({ goals: s.goals.map((g) => (g.id === id ? { ...g, ativo: !g.ativo } : g)) }))
  },

  async addMilestone(goalId, nome) {
    const m = await dbCreateMilestone(goalId, nome)
    set((s) => ({ milestones: [...s.milestones, m] }))
    return m
  },

  async toggleMilestone(id) {
    const { milestones } = get()
    const m = milestones.find((x) => x.id === id)
    if (!m) return
    const next = { ...m, completo: !m.completo, data_conclusao: m.completo ? null : new Date().toISOString() }
    await dbUpdateMilestone(id, { completo: next.completo, data_conclusao: next.data_conclusao })
    set((s) => ({ milestones: s.milestones.map((x) => (x.id === id ? next : x)) }))
  },

  async removeMilestone(id) {
    await dbDeleteMilestone(id)
    set((s) => ({ milestones: s.milestones.filter((m) => m.id !== id) }))
  },

  async editHabit(id, patch) {
    await dbUpdate(id, patch)
    set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) }))
  },

  async removeHabit(id) {
    await dbDelete(id)
    set((s) => {
      const { [id]: _, ...entries } = s.entries
      return {
        habits: s.habits.filter((h) => h.id !== id),
        entries,
        adjustments: s.adjustments.filter((a) => a.habit_id !== id),
      }
    })
  },

  async toggleActive(id) {
    const habit = get().habits.find((h) => h.id === id)
    if (!habit) return
    await setHabitActive(id, !habit.ativo)
    set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, ativo: !h.ativo } : h)) }))
  },
}))

export { db }