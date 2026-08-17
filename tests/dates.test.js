import { describe, it, expect } from 'vitest'
import { isScheduledDay, nextScheduledDay, prevScheduledDay } from '../src/logic/dates.js'

const weekly = { id: 'h', frequencia: [1, 3, 5] }
const daily = { id: 'h', frequencia: 'diaria' }

describe('isScheduledDay', () => {
  it('considera programado um dia da frequência', () => {
    expect(isScheduledDay(weekly, '2026-08-17')).toBe(true) // Seg
    expect(isScheduledDay(weekly, '2026-08-19')).toBe(true) // Qua
    expect(isScheduledDay(weekly, '2026-08-21')).toBe(true) // Sex
  })

  it('não considera programado um dia fora da frequência', () => {
    expect(isScheduledDay(weekly, '2026-08-18')).toBe(false) // Ter
    expect(isScheduledDay(weekly, '2026-08-20')).toBe(false) // Qui
    expect(isScheduledDay(weekly, '2026-08-22')).toBe(false) // Sáb
  })

  it('diária é sempre programada', () => {
    expect(isScheduledDay(daily, '2026-08-18')).toBe(true)
    expect(isScheduledDay(daily, '2026-08-23')).toBe(true)
  })
})

describe('nextScheduledDay / prevScheduledDay', () => {
  it('avança para o próximo dia programado', () => {
    expect(nextScheduledDay(weekly, '2026-08-17')).toBe('2026-08-19')
    expect(nextScheduledDay(weekly, '2026-08-21')).toBe('2026-08-24')
  })

  it('recua para o dia programado anterior', () => {
    expect(prevScheduledDay(weekly, '2026-08-21')).toBe('2026-08-19')
    expect(prevScheduledDay(weekly, '2026-08-17')).toBe('2026-08-14')
  })

  it('diária usa dias consecutivos', () => {
    expect(nextScheduledDay(daily, '2026-08-17')).toBe('2026-08-18')
    expect(prevScheduledDay(daily, '2026-08-17')).toBe('2026-08-16')
  })
})