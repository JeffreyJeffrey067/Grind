import { isOneTime } from './dates.js'
import { isMinimumEntry } from './minimum.js'

export const STATES = {
  NOT_STARTED: 'not_started',
  BELOW: 'below_standard',
  MET: 'met',
  ABOVE: 'above_standard',
  RAISED: 'standard_raised',
  RECOVERY: 'recovery',
  MINIMUM: 'minimum',
}

/**
 * Classify a habit's state for a given day.
 *
 * Pure — reads only from the existing engine's data (habit, entry, adjustments).
 * "Standard raised" and "recovery" are day-scoped: they reflect an adjustment
 * that the engine recorded for `today` (progressive overload up / deload down).
 */
export function habitState(habit, entry, adjustments, today) {
  if (!habit) return STATES.NOT_STARTED
  if (isMinimumEntry(entry)) return STATES.MINIMUM

  const adj = (adjustments || []).find((a) => a.habit_id === habit.id && a.data === today)
  if (adj) {
    return adj.motivo === 'descida' ? STATES.RECOVERY : STATES.RAISED
  }

  if (isOneTime(habit)) {
    return entry && entry.completo ? STATES.MET : STATES.NOT_STARTED
  }

  if (habit.tipo === 'binario') {
    return entry && entry.completo ? STATES.MET : STATES.NOT_STARTED
  }

  const meta = Number(habit.meta_atual)
  const valor = entry?.valor ?? 0
  if (!entry || valor <= 0) return STATES.NOT_STARTED
  if (valor < meta) return STATES.BELOW
  if (valor > meta) return STATES.ABOVE
  return STATES.MET
}

/** True when the habit is done for the day (complete or minimum). */
export function isMeetingStandard(state) {
  return state === STATES.MET || state === STATES.ABOVE || state === STATES.RAISED || state === STATES.MINIMUM
}

/**
 * Summarise the finite daily contract from the scheduled items already
 * classified by `habitState`. `items` is a list of `{ state }`.
 */
export function dailyContract(items) {
  const total = items.length
  const met = items.filter((i) => isMeetingStandard(i.state)).length
  const below = items.filter((i) => i.state === STATES.BELOW).length
  const notStarted = items.filter((i) => i.state === STATES.NOT_STARTED).length
  const remaining = total - met
  return { total, met, below, notStarted, remaining }
}
