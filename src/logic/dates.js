const pad = (n) => String(n).padStart(2, '0')

export function toKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayKey() {
  return toKey(new Date())
}

export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number)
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
  if (isOneTime(habit)) return date
  let d = addDays(date, 1)
  while (!isScheduledDay(habit, d)) d = addDays(d, 1)
  return d
}

export function prevScheduledDay(habit, date) {
  if (isOneTime(habit)) return date
  let d = addDays(date, -1)
  while (!isScheduledDay(habit, d)) d = addDays(d, -1)
  return d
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
  const name = months ? months[d.getMonth()] : monthName(d.getMonth())
  return `${pad(d.getDate())} ${name.slice(0, 3)}`
}