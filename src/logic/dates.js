const pad = (n) => String(n).padStart(2, '0')

export function toKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayKey() {
  return toKey(new Date())
}

/** Return the date portion of persisted date-like values without assuming a string. */
export function datePart(value) {
  return typeof value === 'string' && value ? value.slice(0, 10) : null
}

function isValidDate(d) {
  return d instanceof Date && !Number.isNaN(d.getTime())
}

/**
 * Parse a `YYYY-MM-DD` key into a local Date.
 *
 * Existing data is treated as imperfect: keys may be full ISO timestamps
 * (`2026-12-31T00:00:00.000Z`), null, empty or garbage. These must never
 * throw — callers that display the date guard with `fmtShort`, and arithmetic
 * helpers (`addDays`, `daysBetween`) degrade to NaN instead of crashing.
 */
export function fromKey(key) {
  if (typeof key !== 'string' || !key) return new Date(NaN)
  const clean = key.slice(0, 10)
  const [y, m, d] = clean.split('-').map(Number)
  if (!y || !m || !d) return new Date(NaN)
  return new Date(y, m - 1, d)
}

export function addDays(key, n) {
  const d = fromKey(key)
  d.setDate(d.getDate() + n)
  return toKey(d)
}

export function startOfWeek(key) {
  const dow = fromKey(key).getDay()
  return addDays(key, -dow)
}

export function daysBetween(a, b) {
  return Math.round((fromKey(b) - fromKey(a)) / 86400000)
}

export function isOneTime(habit) {
  return !!habit && habit.tipo === 'onetime'
}

export function isOneTimeDue(habit, date) {
  return isOneTime(habit) && (habit.data_prazo || '') === date
}

export function isScheduledDay(habit, date) {
  if (!habit) return true
  if (isOneTime(habit)) return false
  if (habit.frequencia === 'diaria') return true
  if (!Array.isArray(habit.frequencia) || habit.frequencia.length === 0) return true
  return habit.frequencia.includes(fromKey(date).getDay())
}

export function nextScheduledDay(habit, date) {
  if (isOneTime(habit) || Number.isNaN(fromKey(date).getTime())) return date
  let d = addDays(date, 1)
  for (let i = 0; i < 7; i += 1) {
    if (isScheduledDay(habit, d)) return d
    d = addDays(d, 1)
  }
  return date
}

export function prevScheduledDay(habit, date) {
  if (isOneTime(habit) || Number.isNaN(fromKey(date).getTime())) return date
  let d = addDays(date, -1)
  for (let i = 0; i < 7; i += 1) {
    if (isScheduledDay(habit, d)) return d
    d = addDays(d, -1)
  }
  return date
}

export const WEEKDAY_KEYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export function monthName(m) {
  return [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ][m]
}

export function monthCells(key) {
  const first = fromKey(key)
  first.setDate(1)
  const startKey = toKey(first)
  const offset = first.getDay()
  const start = addDays(startKey, -offset)
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const cells = []
  for (let i = 0; i < offset + daysInMonth + (6 - ((offset + daysInMonth - 1) % 7)); i++) {
    const date = addDays(start, i)
    cells.push({
      date,
      inMonth: date.slice(0, 7) === startKey.slice(0, 7),
    })
  }
  return cells
}

export function fmtShort(key, months) {
  const d = fromKey(key)
  if (!isValidDate(d)) return '—'
  const name = (months && months[d.getMonth()]) || monthName(d.getMonth())
  return `${pad(d.getDate())} ${name.slice(0, 3)}`
}

/**
 * Classify a habit's scheduling display. Mirrors `isScheduledDay` semantics:
 * a missing/empty/null frequency behaves like daily, so the UI can never crash
 * on a `.length` call against a non-array.
 */
export function freqKind(habit) {
  if (!habit || isOneTime(habit)) return 'onetime'
  if (habit.frequencia === 'diaria' || !Array.isArray(habit.frequencia) || habit.frequencia.length === 0) return 'daily'
  return 'weekly'
}