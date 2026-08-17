import { create } from 'zustand'
import {
  db,
  getAllHabits,
  getAllEntries,
  getAllAdjustments,
  createHabit as dbCreate,
  updateHabit as dbUpdate,
  deleteHabit as dbDelete,
  setHabitActive,
  upsertEntry,
  deleteEntry,
  addAdjustment,
  exportData,
  importData,
} from '../db/db.js'
import { todayKey } from '../logic/dates.js'
import { computeStreaks } from '../logic/streaks.js'
import { evaluateAdjustment, alreadyAdjustedToday, deloadMetrics, STREAK_MILESTONES } from '../logic/progressive.js'

let toastSeq = 0

function indexEntries(list) {
  const map = {}
  for (const e of list) {
    if (!map[e.habit_id]) map[e.habit_id] = {}
    map[e.habit_id][e.data] = e
  }
  return map
}

function sortHabits(list) {
  return [...list].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
}

export const useStore = create((set, get) => ({
  habits: [],
  entries: {},
  adjustments: [],
  today: todayKey(),
  loading: true,
  toasts: [],
  pendingDeload: null,
  celebration: null,

  async init() {
    const [habits, entries, adjustments] = await Promise.all([
      getAllHabits(),
      getAllEntries(),
      getAllAdjustments(),
    ])
    set({
      habits: sortHabits(habits),
      entries: indexEntries(entries),
      adjustments,
      today: todayKey(),
      loading: false,
    })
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
    const { habits, entries, today, adjustments } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit) return
    const entry = entries[habitId]?.[today]
    const completed = entry ? entry.completo || (entry.valor ?? 0) >= habit.meta_atual : false

    let nextEntry
    if (completed) {
      await deleteEntry(habitId, today)
      nextEntry = null
    } else {
      if (habit.tipo === 'binario') {
        nextEntry = await upsertEntry(habit, today, { completo: true })
      } else {
        nextEntry = await upsertEntry(habit, today, { valor: habit.meta_atual, completo: true })
      }
    }

    await get().applyEntry(habitId, nextEntry)

    if (nextEntry) {
      await get().postCompleteChecks(habitId, entries, adjustments)
    } else {
      await get().maybeDownAdjust(habitId, adjustments)
    }
  },

  async setValue(habitId, date, valor) {
    const { habits, adjustments } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit) return
    const completo = valor >= habit.meta_atual
    const nextEntry = await upsertEntry(habit, date, { valor, completo })
    await get().applyEntry(habitId, nextEntry)
    if (completo) {
      await get().postCompleteChecks(habitId, {}, adjustments)
    } else {
      await get().maybeDownAdjust(habitId, adjustments)
    }
  },

  async applyEntry(habitId, entry) {
    set((s) => {
      const habitMap = { ...(s.entries[habitId] || {}) }
      if (entry) {
        habitMap[entry.data] = entry
      } else {
        delete habitMap[s.today]
      }
      return { entries: { ...s.entries, [habitId]: habitMap } }
    })
  },

  async maybeDownAdjust(habitId, adjustmentsBefore) {
    const { habits, entries, today, adjustments } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit || habit.tipo === 'binario') return
    if (habit.descida_recusada === today) return
    if (alreadyAdjustedToday(adjustments, habitId, today)) return
    const adjustment = evaluateAdjustment(habit, entries[habitId] || {}, today)
    if (!adjustment || adjustment.motivo !== 'descida') return
    set({
      pendingDeload: {
        habitId,
        metaAnterior: habit.meta_atual,
        metaNova: adjustment.meta_nova,
        metrics: deloadMetrics(habit, entries[habitId] || {}, today),
      },
    })
  },

  async postCompleteChecks(habitId, entriesBefore, adjustmentsBefore) {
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

    if (habit.tipo === 'binario') return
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
    await get().applyEntry(habitId, nextEntry)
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
      today: todayKey(),
      pendingDeload: null,
      celebration: null,
    })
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