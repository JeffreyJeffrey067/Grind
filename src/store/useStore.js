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
} from '../db/db.js'
import { todayKey } from '../logic/dates.js'
import { computeStreaks } from '../logic/streaks.js'
import { evaluateAdjustment, alreadyAdjustedToday } from '../logic/progressive.js'

let toastSeq = 0

function indexEntries(list) {
  const map = {}
  for (const e of list) {
    if (!map[e.habit_id]) map[e.habit_id] = {}
    map[e.habit_id][e.data] = e
  }
  return map
}

export const useStore = create((set, get) => ({
  habits: [],
  entries: {},
  adjustments: [],
  today: todayKey(),
  loading: true,
  toasts: [],

  async init() {
    const [habits, entries, adjustments] = await Promise.all([
      getAllHabits(),
      getAllEntries(),
      getAllAdjustments(),
    ])
    set({
      habits,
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
    if (alreadyAdjustedToday(adjustments, habitId, today)) return
    const adjustment = evaluateAdjustment(habit, entries[habitId] || {}, today)
    if (!adjustment || adjustment.motivo !== 'descida') return

    await dbUpdate(habitId, { meta_atual: adjustment.meta_nova })
    const adj = await addAdjustment({
      habit_id: habitId,
      data: today,
      meta_anterior: habit.meta_atual,
      meta_nova: adjustment.meta_nova,
      motivo: 'descida',
    })
    await get().applyAdjustment(habit, adj)
    get().addToast({
      kind: 'adjust-down',
      habitId,
      habitNome: habit.nome,
      metaAnterior: habit.meta_atual,
      metaNova: adjustment.meta_nova,
    })
  },

  async postCompleteChecks(habitId, entriesBefore, adjustmentsBefore) {
    const { habits, entries, today, adjustments } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit) return
    const map = entries[habitId] || {}

    const { best: prevBest } = computeStreaks(habit, entriesBefore[habitId] || {}, today)
    const { current, best } = computeStreaks(habit, map, today)
    if (current > prevBest && best === current && current > 1) {
      get().addToast({
        kind: 'best',
        habitId,
        habitNome: habit.nome,
        streak: current,
      })
    }

    if (habit.tipo === 'binario') return
    if (alreadyAdjustedToday(adjustments, habitId, today)) return
    const adjustment = evaluateAdjustment(habit, map, today)
    if (!adjustment) return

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

  async applyAdjustment(habit, adj) {
    set((s) => ({
      adjustments: [adj, ...s.adjustments],
      habits: s.habits.map((h) => (h.id === habit.id ? { ...h, meta_atual: adj.meta_nova } : h)),
    }))
  },

  async addHabit(data) {
    const habit = await dbCreate(data)
    set((s) => ({ habits: [...s.habits, habit] }))
    return habit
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