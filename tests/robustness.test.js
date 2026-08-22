import { describe, it, expect } from 'vitest'
import { fmtShort, fromKey, addDays, daysBetween, freqKind, isScheduledDay } from '../src/logic/dates.js'
import { categoryName } from '../src/logic/categories.js'
import { goalProgress } from '../src/logic/goals.js'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

describe('dates — robustness against imperfect data (regressão black screen)', () => {
  it('fmtShort never throws and degrades gracefully for malformed keys', () => {
    expect(fmtShort('2026-12-31', MONTHS)).toBe('31 Dec')
    expect(fmtShort('2026-12-31T00:00:00.000Z', MONTHS)).toBe('31 Dec')
    expect(fmtShort(null, MONTHS)).toBe('—')
    expect(fmtShort(undefined, MONTHS)).toBe('—')
    expect(fmtShort('', MONTHS)).toBe('—')
    expect(fmtShort('garbage', MONTHS)).toBe('—')
  })

  it('fromKey returns Invalid Date instead of crashing for bad input', () => {
    expect(Number.isNaN(fromKey(null).getTime())).toBe(true)
    expect(Number.isNaN(fromKey(undefined).getTime())).toBe(true)
    expect(Number.isNaN(fromKey('').getTime())).toBe(true)
    expect(Number.isNaN(fromKey('not-a-date').getTime())).toBe(true)
    expect(fromKey('2026-12-31').getTime()).toBe(new Date(2026, 11, 31).getTime())
    expect(fromKey('2026-12-31T00:00:00.000Z').getTime()).toBe(new Date(2026, 11, 31).getTime())
  })

  it('arithmetic helpers degrade to NaN instead of crashing', () => {
    expect(daysBetween('2026-08-17', 'garbage')).toBeNaN()
    expect(daysBetween(null, '2026-08-17')).toBeNaN()
    expect(addDays('garbage', 1)).toBe('NaN-NaN-NaN')
  })

  it('freqKind mirrors isScheduledDay semantics for missing frequencies', () => {
    expect(freqKind({ tipo: 'binario', frequencia: 'diaria' })).toBe('daily')
    expect(freqKind({ tipo: 'binario', frequencia: [1, 3, 5] })).toBe('weekly')
    expect(freqKind({ tipo: 'binario', frequencia: null })).toBe('daily')
    expect(freqKind({ tipo: 'binario', frequencia: undefined })).toBe('daily')
    expect(freqKind({ tipo: 'binario', frequencia: [] })).toBe('daily')
    expect(freqKind({ tipo: 'onetime', frequencia: null })).toBe('onetime')
    expect(freqKind(null)).toBe('onetime')

    const daily = { id: 'h', tipo: 'binario', frequencia: null }
    expect(isScheduledDay(daily, '2026-08-17')).toBe(true)
  })

  it('categoryName never crashes on non-string categoria values', () => {
    expect(categoryName({ categoria: 42 })).toBe('42')
    expect(categoryName({ categoria: null })).toBe('Geral')
    expect(categoryName({})).toBe('Geral')
    expect(categoryName({ categoria: '  BODY  ' })).toBe('BODY')
  })

  it('goalProgress never throws on non-string start dates', () => {
    const g = { id: 'g', nome: 'G', data_inicio: 12345, data_criacao: null, meta_volume: null, ativo: true }
    const h = {
      id: 'h1',
      nome: 'Treino',
      tipo: 'quantidade',
      meta_atual: 10,
      frequencia: 'diaria',
      goal_id: 'g',
      ativo: true,
      data_criacao: '2026-01-01T00:00:00.000Z',
    }
    expect(() => goalProgress(g, [], [h], {}, '2026-08-17')).not.toThrow()
    expect(goalProgress(g, [], [h], {}, '2026-08-17').kind).toBe('habits')
  })
})