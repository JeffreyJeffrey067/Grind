import { describe, it, expect } from 'vitest'
import { habitState, dailyContract, isMeetingStandard, STATES } from '../src/logic/state.js'

const binario = { id: 'b', tipo: 'binario', meta_atual: 1 }
const onetime = { id: 'o', tipo: 'onetime', meta_atual: 1, data_prazo: '2026-08-20' }
const duration = { id: 'd', tipo: 'duracao', meta_atual: 30, passo: 5 }

const TODAY = '2026-08-20'

describe('habitState', () => {
  it('classifies a binary habit as not started or met', () => {
    expect(habitState(binario, null, [], TODAY)).toBe(STATES.NOT_STARTED)
    expect(habitState(binario, { completo: true }, [], TODAY)).toBe(STATES.MET)
  })

  it('classifies a one-time habit as not started or met', () => {
    expect(habitState(onetime, null, [], TODAY)).toBe(STATES.NOT_STARTED)
    expect(habitState(onetime, { completo: true }, [], TODAY)).toBe(STATES.MET)
  })

  it('classifies a duration habit below / at / above the standard', () => {
    expect(habitState(duration, null, [], TODAY)).toBe(STATES.NOT_STARTED)
    expect(habitState(duration, { valor: 0 }, [], TODAY)).toBe(STATES.NOT_STARTED)
    expect(habitState(duration, { valor: 18 }, [], TODAY)).toBe(STATES.BELOW)
    expect(habitState(duration, { valor: 30 }, [], TODAY)).toBe(STATES.MET)
    expect(habitState(duration, { valor: 45 }, [], TODAY)).toBe(STATES.ABOVE)
  })

  it('prioritises a same-day standard raise over a numeric reading', () => {
    const adjustments = [{ habit_id: 'd', data: TODAY, motivo: 'subida', meta_anterior: 25, meta_nova: 30 }]
    expect(habitState(duration, { valor: 30 }, adjustments, TODAY)).toBe(STATES.RAISED)
  })

  it('prioritises a same-day recovery over a numeric reading', () => {
    const adjustments = [{ habit_id: 'd', data: TODAY, motivo: 'descida', meta_anterior: 35, meta_nova: 30 }]
    expect(habitState(duration, { valor: 30 }, adjustments, TODAY)).toBe(STATES.RECOVERY)
  })

  it('ignores adjustments from other days or habits', () => {
    const adjustments = [{ habit_id: 'd', data: '2026-08-19', motivo: 'subida', meta_anterior: 25, meta_nova: 30 }]
    expect(habitState(duration, { valor: 30 }, adjustments, TODAY)).toBe(STATES.MET)
  })

  it('returns not started for a missing habit', () => {
    expect(habitState(null, null, [], TODAY)).toBe(STATES.NOT_STARTED)
  })
})

describe('isMeetingStandard', () => {
  it('treats met, above and raised as meeting the standard', () => {
    expect(isMeetingStandard(STATES.MET)).toBe(true)
    expect(isMeetingStandard(STATES.ABOVE)).toBe(true)
    expect(isMeetingStandard(STATES.RAISED)).toBe(true)
  })

  it('treats below, recovery and not started as not meeting', () => {
    expect(isMeetingStandard(STATES.BELOW)).toBe(false)
    expect(isMeetingStandard(STATES.RECOVERY)).toBe(false)
    expect(isMeetingStandard(STATES.NOT_STARTED)).toBe(false)
  })
})

describe('dailyContract', () => {
  it('summarises met / below / remaining from classified items', () => {
    const items = [
      { state: STATES.MET },
      { state: STATES.BELOW },
      { state: STATES.NOT_STARTED },
      { state: STATES.ABOVE },
    ]
    expect(dailyContract(items)).toEqual({ total: 4, met: 2, below: 1, notStarted: 1, remaining: 2 })
  })

  it('handles an empty contract', () => {
    expect(dailyContract([])).toEqual({ total: 0, met: 0, below: 0, notStarted: 0, remaining: 0 })
  })
})
