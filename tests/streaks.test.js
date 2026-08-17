import { describe, it, expect } from 'vitest'
import { computeStreaks, consecutiveSuccessDays, last7DaysFailureCount, isStreakAtRisk } from '../src/logic/streaks.js'
import { isScheduledDay } from '../src/logic/dates.js'

const habit = (over = {}) => ({
  id: 'h1',
  tipo: 'binario',
  meta_atual: 1,
  frequencia: 'diaria',
  data_criacao: '2026-07-01T00:00:00.000Z',
  ...over,
})

const done = (d, meta = 1) => ({ data: d, completo: true, valor: meta })
const doneOn = (dates, meta = 1) => Object.fromEntries(dates.map((d) => [d, done(d, meta)]))

describe('computeStreaks — diário', () => {
  it('hábito diário completo 3 dias seguidos → streak 3', () => {
    const h = habit()
    const entries = doneOn(['2026-08-15', '2026-08-16', '2026-08-17'])
    const { current, best } = computeStreaks(h, entries, '2026-08-17')
    expect(current).toBe(3)
    expect(best).toBe(3)
  })

  it('mantém o streak de ontem se hoje ainda não foi feito', () => {
    const h = habit()
    const entries = doneOn(['2026-08-15', '2026-08-16'])
    const { current, best } = computeStreaks(h, entries, '2026-08-17')
    expect(current).toBe(2)
    expect(best).toBe(2)
  })

  it('quebra o streak se um dia foi falhado', () => {
    const h = habit()
    const entries = doneOn(['2026-08-14', '2026-08-15', '2026-08-17'])
    const { current, best } = computeStreaks(h, entries, '2026-08-17')
    expect(current).toBe(1)
    expect(best).toBe(2)
  })
})

describe('computeStreaks — semanal', () => {
  const h = habit({ frequencia: [1, 3, 5] })

  it('segunda/quarta/sexta completas → streak 3', () => {
    const entries = doneOn(['2026-08-17', '2026-08-19', '2026-08-21'])
    const { current, best } = computeStreaks(h, entries, '2026-08-21')
    expect(current).toBe(3)
    expect(best).toBe(3)
  })

  it('acumula sessões consecutivas ao longo de duas semanas', () => {
    const entries = doneOn(['2026-08-17', '2026-08-19', '2026-08-21', '2026-08-24', '2026-08-26', '2026-08-28'])
    const { current, best } = computeStreaks(h, entries, '2026-08-28')
    expect(current).toBe(6)
    expect(best).toBe(6)
  })

  it('terça-feira não quebra o streak (não é dia programado)', () => {
    const entries = doneOn(['2026-08-17', '2026-08-19'])
    const { current } = computeStreaks(h, entries, '2026-08-20') // qui
    expect(current).toBe(2)
  })

  it('um dia programado falhado quebra o streak', () => {
    const entries = doneOn(['2026-08-17', '2026-08-21'])
    const { current } = computeStreaks(h, entries, '2026-08-21')
    expect(current).toBe(1)
  })
})

describe('last7DaysFailureCount', () => {
  const h = habit({ frequencia: [1, 3, 5] })

  it('terça-feira não conta como falha — só sessões programadas', () => {
    expect(isScheduledDay(h, '2026-08-18')).toBe(false)
    const entries = doneOn(['2026-08-12', '2026-08-14', '2026-08-17'])
    expect(last7DaysFailureCount(h, entries, '2026-08-18')).toBe(0)
  })

  it('exclui hoje do cálculo', () => {
    const entries = doneOn(['2026-08-12', '2026-08-14', '2026-08-17'])
    expect(last7DaysFailureCount(h, entries, '2026-08-18')).toBe(0)
  })

  it('conta sessões programadas falhadas na janela', () => {
    const entries = doneOn(['2026-08-12', '2026-08-17'])
    expect(last7DaysFailureCount(h, entries, '2026-08-18')).toBe(1) // apenas 08-14
  })
})

describe('consecutiveSuccessDays', () => {
  it('conta sessões programadas consecutivas, não dias de calendário', () => {
    const h = habit({ frequencia: [1, 3, 5] })
    const entries = doneOn(['2026-08-17', '2026-08-19', '2026-08-21'])
    expect(consecutiveSuccessDays(h, entries, '2026-08-21')).toBe(3)
  })
})

describe('isStreakAtRisk', () => {
  it('diário com streak > 0 e hoje pendente → risco', () => {
    const h = habit()
    const entries = doneOn(['2026-08-15', '2026-08-16'])
    expect(isStreakAtRisk(h, entries, '2026-08-17')).toBe(true)
  })

  it('diário com hoje completo → sem risco', () => {
    const h = habit()
    const entries = doneOn(['2026-08-15', '2026-08-16', '2026-08-17'])
    expect(isStreakAtRisk(h, entries, '2026-08-17')).toBe(false)
  })

  it('streak 0 (sem entries) → sem risco', () => {
    expect(isStreakAtRisk(habit(), {}, '2026-08-17')).toBe(false)
  })

  it('dia não programado → sem risco', () => {
    const h = habit({ frequencia: [1, 3, 5] })
    const entries = doneOn(['2026-08-17', '2026-08-19']) // seg + qua
    expect(isStreakAtRisk(h, entries, '2026-08-18')).toBe(false) // terça não programada
  })

  it('semanal em dia programado pendente → risco', () => {
    const h = habit({ frequencia: [1, 3, 5] })
    const entries = doneOn(['2026-08-17']) // seg
    expect(isStreakAtRisk(h, entries, '2026-08-19')).toBe(true) // qua pendente
  })

  it('semanal em dia não programado → sem risco', () => {
    const h = habit({ frequencia: [1, 3, 5] })
    const entries = doneOn(['2026-08-17', '2026-08-19'])
    expect(isStreakAtRisk(h, entries, '2026-08-20')).toBe(false) // qui
  })

  it('hábito pausado → sem risco', () => {
    const h = habit({ ativo: false })
    const entries = doneOn(['2026-08-15', '2026-08-16'])
    expect(isStreakAtRisk(h, entries, '2026-08-17')).toBe(false)
  })

  it('one-time → sem risco', () => {
    const h = habit({ tipo: 'onetime', frequencia: null, data_prazo: '2026-08-17' })
    expect(isStreakAtRisk(h, {}, '2026-08-17')).toBe(false)
  })
})