import { isScheduledDay, isOneTimeDue } from './dates.js'
import { dailyContract, habitState } from './state.js'

export const DAY_CELEBRATED_KEY = 'grind.dayComplete'

const memory = { day: null }
const memoryStorage = {
  getItem: () => memory.day,
  setItem: (_key, value) => {
    memory.day = value
  },
}

function defaultStorage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch {
    /* fall through */
  }
  return memoryStorage
}

export function isDayComplete(habits, entries, adjustments, today) {
  const due = (habits || []).filter(
    (h) => h && h.ativo !== false && (isScheduledDay(h, today) || isOneTimeDue(h, today)),
  )
  if (!due.length) return false
  const contract = dailyContract(
    due.map((h) => ({
      state: habitState(h, entries?.[h.id]?.[today], adjustments, today),
    })),
  )
  return contract.total > 0 && contract.met === contract.total
}

/**
 * Claim the single celebration for a day. Returns true only the first time
 * that day completes. Unmarking and marking again does not claim it twice.
 */
export function claimDayCelebration(today, storage) {
  const store = storage || defaultStorage()
  try {
    if (store.getItem(DAY_CELEBRATED_KEY) === today) return false
    store.setItem(DAY_CELEBRATED_KEY, today)
    return true
  } catch {
    if (storage) return false
    return claimDayCelebration(today, memoryStorage)
  }
}
