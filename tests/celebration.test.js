import { describe, it, expect } from 'vitest'
import { isDayComplete, claimDayCelebration, DAY_CELEBRATED_KEY } from '../src/logic/celebration.js'

function fakeStorage() {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    dump: () => Object.fromEntries(map),
  }
}

const today = '2026-12-27'
const habits = [
  { id: 'h1', nome: 'Ler', tipo: 'binario', ativo: true, frequencia: 'diaria', meta_atual: 1 },
  { id: 'h2', nome: 'Água', tipo: 'quantidade', ativo: true, frequencia: 'diaria', meta_atual: 20 },
]
const done = {
  h1: { [today]: { id: `h1|${today}`, habit_id: 'h1', data: today, completo: true, valor: null } },
  h2: { [today]: { id: `h2|${today}`, habit_id: 'h2', data: today, completo: true, valor: 20 } },
}

describe('dia completo', () => {
  it('só está completo quando todos os hábitos do dia estão cumpridos', () => {
    expect(isDayComplete(habits, {}, [], today)).toBe(false)
    expect(isDayComplete(habits, { h1: done.h1 }, [], today)).toBe(false)
    expect(isDayComplete(habits, done, [], today)).toBe(true)
  })

  it('não celebra sem hábitos devidos hoje', () => {
    const paused = [{ ...habits[0], ativo: false }]
    expect(isDayComplete(paused, done, [], today)).toBe(false)
    expect(isDayComplete([], {}, [], today)).toBe(false)
  })

  it('um dia todo no mínimo conta como dia completo e celebra uma só vez', () => {
    const storage = fakeStorage()
    const allMinimum = {
      h1: { [today]: { id: `h1|${today}`, habit_id: 'h1', data: today, completo: true, minimo: true, valor: null } },
      h2: { [today]: { id: `h2|${today}`, habit_id: 'h2', data: today, completo: true, minimo: true, valor: 10 } },
    }
    expect(isDayComplete(habits, allMinimum, [], today)).toBe(true)
    expect(claimDayCelebration(today, storage)).toBe(true)

    // Continua completo no dia seguinte da verificação (mesmo dia): não celebra outra vez.
    expect(isDayComplete(habits, allMinimum, [], today)).toBe(true)
    expect(claimDayCelebration(today, storage)).toBe(false)

    // Desmarcar e voltar a marcar mínimo também não celebra outra vez no mesmo dia.
    expect(isDayComplete(habits, { h1: {}, h2: allMinimum.h2 }, [], today)).toBe(false)
    expect(isDayComplete(habits, allMinimum, [], today)).toBe(true)
    expect(claimDayCelebration(today, storage)).toBe(false)
    expect(storage.getItem(DAY_CELEBRATED_KEY)).toBe(today)
  })

  it('celebra uma só vez por dia, mesmo que desmarque e volte a marcar', () => {
    const storage = fakeStorage()
    const first = isDayComplete(habits, done, [], today)
    expect(first).toBe(true)
    expect(claimDayCelebration(today, storage)).toBe(true)

    // desmarcar
    const partial = { ...done, h2: {} }
    expect(isDayComplete(habits, partial, [], today)).toBe(false)
    // voltar a marcar
    expect(isDayComplete(habits, done, [], today)).toBe(true)
    expect(claimDayCelebration(today, storage)).toBe(false)
    expect(storage.getItem(DAY_CELEBRATED_KEY)).toBe(today)
  })

  it('volta a celebrar no dia seguinte', () => {
    const storage = fakeStorage()
    expect(claimDayCelebration('2026-12-27', storage)).toBe(true)
    expect(claimDayCelebration('2026-12-27', storage)).toBe(false)
    expect(claimDayCelebration('2026-12-28', storage)).toBe(true)
  })
})
