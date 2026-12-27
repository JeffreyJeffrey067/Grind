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
import { todayKey, isOneTime } from '../logic/dates.js'
import { consecutiveFullSuccessDays } from '../logic/streaks.js'
import { isFullCompletion, isMinimumEntry, hasMinimumVersion, normalizeMinimumVersion } from '../logic/minimum.js'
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
  today: todayKey(),
  loading: true,
  toasts: [],
  pendingDeload: null,

  async init() {
    const settled = await Promise.allSettled([getAllHabits(), getAllEntries(), getAllAdjustments()])
    const [habits, entries, adjustments] = settled.map((r) => (r.status === 'fulfilled' ? r.value : []))
    set({
      habits: sortHabits(habits),
      entries: indexEntries(entries),
      adjustments,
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
    const minimum = isMinimumEntry(entry)
    const completed = entry
      ? isFullCompletion(entry) || (!minimum && (entry.valor ?? 0) >= habit.meta_atual)
      : false
    const toggleable = habit.tipo === 'binario' || isOneTime(habit)

    let nextEntry
    let isCompletion = false
    if (completed) {
      if (entry?.nota) {
        nextEntry = await upsertEntry(
          habit,
          date,
          toggleable ? { completo: false, minimo: false } : { valor: 0, completo: false, minimo: false },
        )
      } else {
        await deleteEntry(habitId, date)
        nextEntry = null
      }
    } else {
      isCompletion = true
      if (toggleable) {
        nextEntry = await upsertEntry(habit, date, { completo: true, minimo: false })
      } else {
        nextEntry = await upsertEntry(habit, date, { valor: habit.meta_atual, completo: true, minimo: false })
      }
    }

    await get().applyEntry(habitId, nextEntry, date)

    if (isCompletion) {
      await get().postCompleteChecks(habitId, entries, adjustments)
    } else {
      await get().maybeDownAdjust(habitId, adjustments)
    }
  },

  async toggleMinimumToday(habitId) {
    const { habits, today } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit || !hasMinimumVersion(habit)) return
    const date = isOneTime(habit) ? habit.data_prazo || today : today
    return withLock(`toggle:${habitId}:${date}`, () => get()._toggleMinimumToday(habitId, date))
  },

  async _toggleMinimumToday(habitId, date) {
    const { habits, entries, adjustments } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit || !hasMinimumVersion(habit)) return
    const entry = entries[habitId]?.[date]
    const minimum = isMinimumEntry(entry)
    const toggleable = habit.tipo === 'binario' || isOneTime(habit)

    let nextEntry
    if (minimum) {
      if (entry?.nota) {
        nextEntry = await upsertEntry(
          habit,
          date,
          toggleable ? { completo: false, minimo: false } : { valor: 0, completo: false, minimo: false },
        )
      } else {
        await deleteEntry(habitId, date)
        nextEntry = null
      }
    } else {
      // Minimum is a state: it does not change the numeric value and counts as
      // done for the day, but not as a full completion.
      nextEntry = await upsertEntry(habit, date, { completo: true, minimo: true })
    }

    await get().applyEntry(habitId, nextEntry, date)
    if (minimum) await get().maybeDownAdjust(habitId, adjustments)
  },

  async setValue(habitId, date, valor) {
    return withLock(`value:${habitId}:${date}`, () => get()._setValue(habitId, date, valor))
  },

  async _setValue(habitId, date, valor) {
    const { habits, entries, adjustments } = get()
    const habit = habits.find((h) => h.id === habitId)
    if (!habit || isOneTime(habit)) return
    const completo = valor >= habit.meta_atual
    const nextEntry = await upsertEntry(habit, date, { valor, completo, minimo: false })
    await get().applyEntry(habitId, nextEntry, date)
    if (completo) {
      await get().postCompleteChecks(habitId, entries, adjustments)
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

    const prevFull = consecutiveFullSuccessDays(habit, entriesBefore[habitId] || {}, today)
    const fullNow = isFullCompletion(map[today]) ? consecutiveFullSuccessDays(habit, map, today) : 0
    if (fullNow > prevFull && STREAK_MILESTONES.has(fullNow)) {
      get().addToast({ kind: 'milestone', habitId, habitNome: habit.nome, streak: fullNow })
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
      today: todayKey(),
      pendingDeload: null,
    })
  },

  async editHabit(id, patch) {
    const nextPatch = 'versao_minima' in patch
      ? { ...patch, versao_minima: normalizeMinimumVersion(patch.versao_minima) }
      : patch
    await dbUpdate(id, nextPatch)
    set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, ...nextPatch } : h)) }))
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
