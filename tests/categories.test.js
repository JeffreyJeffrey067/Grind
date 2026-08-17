import { describe, it, expect } from 'vitest'
import {
  categoryDailyProgress,
  categoryWeeklyProgress,
  categoryMonthlyProgress,
  categoryWeeklyTrend,
  categoryPeriodProgress,
} from '../src/logic/categories.js'

const habit = (over = {}) => ({
  id: 'h1',
  tipo: 'binario',
  meta_atual: 1,
  frequencia: 'diaria',
  data_criacao: '2026-07-01T00:00:00.000Z',
  ativo: true,
  categoria: 'BODY',
  ...over,
})

const done = (d) => ({ data: d, completo: true, valor: 1 })
const doneOn = (dates) => Object.fromEntries(dates.map((d) => [d, done(d)]))
const perHabit = (spec) => Object.fromEntries(Object.entries(spec).map(([id, dates]) => [id, doneOn(dates)]))

// today = '2026-08-17' (segunda, getDay 1) · startOfWeek = '2026-08-16' (domingo)
const T = '2026-08-17'

describe('categoryDailyProgress', () => {
  it('média correta dos hábitos programados hoje (usa dayProgress)', () => {
    const push = habit({ id: 'h1', tipo: 'quantidade', meta_atual: 20 })
    const running = habit({ id: 'h2', tipo: 'quantidade', meta_atual: 20, frequencia: [1, 3, 5] })
    const squats = habit({ id: 'h3' })
    const entries = {
      h1: { [T]: { valor: 20, completo: true } }, // 100%
      h2: { [T]: { valor: 10, completo: false } }, // 50%
      h3: { [T]: { completo: true } }, // 100%
    }
    expect(categoryDailyProgress('BODY', [push, running, squats], entries, T)).toBe(83)
  })

  it('apenas hábitos programados hoje contam no denominador', () => {
    const daily = habit({ id: 'h1' })
    const off = habit({ id: 'h2', frequencia: [2, 5] }) // ter/sex → não hoje
    const entries = { h1: { [T]: { completo: true } }, h2: { [T]: { completo: true } } }
    expect(categoryDailyProgress('BODY', [daily, off], entries, T)).toBe(100)
  })

  it('hábito não programado hoje não é contado → null', () => {
    const off = habit({ id: 'h1', frequencia: [2, 5] })
    expect(categoryDailyProgress('BODY', [off], {}, T)).toBeNull()
  })

  it('one-time excluído', () => {
    const onet = habit({ id: 'h1', tipo: 'onetime', frequencia: null, data_prazo: T })
    expect(categoryDailyProgress('BODY', [onet], {}, T)).toBeNull()
  })

  it('pausado excluído', () => {
    const paused = habit({ id: 'h1', ativo: false })
    expect(categoryDailyProgress('BODY', [paused], {}, T)).toBeNull()
  })

  it('categoria customizada funciona como as predefinidas', () => {
    const math = habit({ id: 'h1', categoria: 'STUDY', tipo: 'quantidade', meta_atual: 10 })
    const entries = { h1: { [T]: { valor: 5, completo: false } } }
    expect(categoryDailyProgress('STUDY', [math], entries, T)).toBe(50)
  })

  it('categoria sem hábitos → null', () => {
    expect(categoryDailyProgress('MONEY', [], {}, T)).toBeNull()
  })
})

describe('categoryWeeklyProgress', () => {
  it('frequência diária + semanal agregadas por contagens', () => {
    const daily = habit({ id: 'h1' })
    const weekly = habit({ id: 'h2', frequencia: [1, 3, 5] })
    const entries = perHabit({ h1: ['2026-08-16', '2026-08-17'], h2: ['2026-08-17'] })
    expect(categoryWeeklyProgress('BODY', [daily, weekly], entries, T)).toBe(100)
  })

  it('sessão programada falhada entra no denominador', () => {
    const daily = habit({ id: 'h1' })
    const entries = perHabit({ h1: ['2026-08-16'] }) // falta 08-17 (seg)
    expect(categoryWeeklyProgress('BODY', [daily], entries, T)).toBe(50)
  })

  it('dias não programados ficam fora do denominador', () => {
    const weekly = habit({ id: 'h1', frequencia: [1, 3, 5] })
    const entries = { h1: { '2026-08-16': { completo: true }, '2026-08-17': { completo: true } } }
    expect(categoryWeeklyProgress('BODY', [weekly], entries, T)).toBe(100)
  })

  it('o intervalo só vai até hoje (sem dias futuros no denominador)', () => {
    const daily = habit({ id: 'h1' })
    const entries = perHabit({ h1: ['2026-08-16', '2026-08-17'] })
    expect(categoryWeeklyProgress('BODY', [daily], entries, T)).toBe(100) // 2/2 (dom+seg)
    expect(categoryPeriodProgress('BODY', [daily], entries, '2026-08-16', '2026-08-23')).toBe(25) // 2/8 (range inclui futuros)
  })

  it('respeita a data de criação (hábito criado a meio da semana)', () => {
    const created = habit({ id: 'h1', data_criacao: '2026-08-17T09:00:00.000Z' })
    const entries = perHabit({ h1: ['2026-08-17'] })
    expect(categoryWeeklyProgress('BODY', [created], entries, T)).toBe(100)
  })

  it('sem sessões programadas ainda → null', () => {
    const weekly = habit({ id: 'h1', frequencia: [3, 5] }) // qua/sex → nada esta semana
    expect(categoryWeeklyProgress('BODY', [weekly], {}, T)).toBeNull()
  })
})

describe('categoryMonthlyProgress', () => {
  it('mesmas regras schedule-aware para o mês', () => {
    const daily = habit({ id: 'h1' })
    const entries = perHabit({ h1: ['2026-08-01', '2026-08-02', '2026-08-03', '2026-08-04', '2026-08-05'] })
    expect(categoryMonthlyProgress('BODY', [daily], entries, T)).toBe(29) // 5/17 → 29.4 → 29
  })

  it('hábito criado a meio do mês não conta dias anteriores', () => {
    const created = habit({ id: 'h1', data_criacao: '2026-08-10T00:00:00.000Z' })
    const entries = perHabit({ h1: ['2026-08-10', '2026-08-11', '2026-08-12', '2026-08-13'] })
    expect(categoryMonthlyProgress('BODY', [created], entries, T)).toBe(50) // 4/8 (10..17)
  })

  it('sem dados no mês → null', () => {
    expect(categoryMonthlyProgress('BODY', [], {}, T)).toBeNull()
  })
})

describe('categoryWeeklyTrend', () => {
  it('aumento → diferença em pontos percentuais', () => {
    const daily = habit({ id: 'h1' })
    const entries = perHabit({ h1: ['2026-08-09', '2026-08-10', '2026-08-16', '2026-08-17'] })
    const tr = categoryWeeklyTrend('BODY', [daily], entries, T)
    expect(tr.current).toBe(100) // 2/2
    expect(tr.previous).toBe(29) // 2/7
    expect(tr.delta).toBe(71) // +71 pp
  })

  it('diminuição → delta negativo em pp', () => {
    const daily = habit({ id: 'h1' })
    const entries = perHabit({ h1: ['2026-08-09', '2026-08-10', '2026-08-11', '2026-08-12', '2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16'] })
    const tr = categoryWeeklyTrend('BODY', [daily], entries, T)
    expect(tr.previous).toBe(100) // 7/7
    expect(tr.current).toBe(50) // 1/2
    expect(tr.delta).toBe(-50) // -50 pp
  })

  it('igualdade → delta 0', () => {
    const daily = habit({ id: 'h1' })
    const entries = perHabit({ h1: ['2026-08-09', '2026-08-10', '2026-08-11', '2026-08-12', '2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16', '2026-08-17'] })
    expect(categoryWeeklyTrend('BODY', [daily], entries, T).delta).toBe(0)
  })

  it('soma agregada: hábitos semanais não distorcem (peso por sessões)', () => {
    const daily = habit({ id: 'h1' })
    const weekly = habit({ id: 'h2', frequencia: [1, 3, 5] })
    const entries = perHabit({ h1: ['2026-08-16', '2026-08-17'], h2: ['2026-08-17'] })
    const tr = categoryWeeklyTrend('BODY', [daily, weekly], entries, T)
    expect(tr.current).toBe(100) // 3/3
    expect(tr.previous).toBe(0) // 0/10
    expect(tr.delta).toBe(100)
  })

  it('período anterior sem dados → delta null (mostra "—")', () => {
    const created = habit({ id: 'h1', data_criacao: '2026-08-17T09:00:00.000Z' })
    const entries = perHabit({ h1: ['2026-08-17'] })
    const tr = categoryWeeklyTrend('BODY', [created], entries, T)
    expect(tr.current).toBe(100)
    expect(tr.previous).toBeNull()
    expect(tr.delta).toBeNull()
  })

  it('sem dados no período atual → null (categoria não é mostrada)', () => {
    const weekly = habit({ id: 'h1', frequencia: [3, 5] })
    expect(categoryWeeklyTrend('BODY', [weekly], {}, T)).toBeNull()
  })
})

describe('categoryPeriodProgress — não muta dados', () => {
  it('mantém os dados de entrada intactos', () => {
    const h = habit({ id: 'h1' })
    const entries = perHabit({ h1: ['2026-08-16', '2026-08-17'] })
    const snapshot = JSON.parse(JSON.stringify(entries))
    categoryPeriodProgress('BODY', [h], entries, '2026-08-16', T)
    expect(entries).toEqual(snapshot)
  })
})