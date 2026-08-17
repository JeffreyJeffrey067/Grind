import { describe, it, expect } from 'vitest'
import { weekProgress, monthProgress, scheduledCountInRange, countDoneInRange, dayProgress, dailyProgress } from '../src/logic/stats.js'

const habit = (over = {}) => ({
  id: 'h1',
  tipo: 'binario',
  meta_atual: 1,
  frequencia: 'diaria',
  data_criacao: '2026-07-01T00:00:00.000Z',
  ativo: true,
  ...over,
})

const done = (d) => ({ data: d, completo: true, valor: 1 })
const doneOn = (dates) => Object.fromEntries(dates.map((d) => [d, done(d)]))

describe('weekProgress', () => {
  const h = habit({ frequencia: [1, 3, 5] })

  it('considera apenas sessões programadas até ao momento (quinta → seg+qua, não sexta)', () => {
    const entries = doneOn(['2026-08-17', '2026-08-19']) // seg + qua
    const w = weekProgress(h, entries, '2026-08-20') // qui
    expect(w.required).toBe(2)
    expect(w.done).toBe(2)
    expect(w.pct).toBe(100)
  })

  it('não conta sexta futura no denominador', () => {
    const required = scheduledCountInRange(h, '2026-08-16', '2026-08-20')
    expect(required).toBe(2)
  })

  it('contabiliza apenas dias programados completos', () => {
    const entries = doneOn(['2026-08-17', '2026-08-19'])
    const all = doneOn(['2026-08-16', '2026-08-18']) // dom + ter não programados
    expect(countDoneInRange(h, { ...entries, ...all }, '2026-08-16', '2026-08-20')).toBe(2)
  })

  it('diária usa dias decorridos como denominador', () => {
    const d = habit()
    const entries = doneOn(['2026-08-17', '2026-08-18', '2026-08-19', '2026-08-20'])
    const w = weekProgress(d, entries, '2026-08-20') // qui
    expect(w.required).toBe(5) // dom..qui
    expect(w.done).toBe(4)
    expect(w.pct).toBe(80)
  })
})

describe('monthProgress', () => {
  const h = habit({ frequencia: [1, 3, 5] })
  const augScheduled = ['2026-08-03', '2026-08-05', '2026-08-07', '2026-08-10', '2026-08-12', '2026-08-14', '2026-08-17', '2026-08-19', '2026-08-21', '2026-08-24', '2026-08-26', '2026-08-28', '2026-08-31']

  it('conta apenas dias programados e não dias futuros', () => {
    const entries = doneOn(augScheduled.slice(0, 10)) // todos os programados até dia 24
    const m = monthProgress(h, entries, '2026-08-24')
    expect(m.required).toBe(10)
    expect(m.done).toBe(10)
    expect(m.pct).toBe(100)
    expect(scheduledCountInRange(h, '2026-08-01', '2026-08-31')).toBe(13) // mês inteiro
  })

  it('ignora dias não programados no denominador', () => {
    const m = monthProgress(h, {}, '2026-08-24')
    expect(m.required).toBe(10)
    expect(m.done).toBe(0)
  })
})

describe('dayProgress', () => {
  it('binário completo → 100%', () => {
    expect(dayProgress(habit(), { completo: true, valor: 1 })).toBe(100)
  })

  it('binário pendente (sem entry) → 0%', () => {
    expect(dayProgress(habit(), undefined)).toBe(0)
    expect(dayProgress(habit(), null)).toBe(0)
  })

  it('quantidade parcial → floor(valor/meta×100)', () => {
    const h = habit({ tipo: 'quantidade', meta_atual: 20 })
    expect(dayProgress(h, { valor: 15, completo: false })).toBe(75)
    expect(dayProgress(h, { valor: 7, completo: false })).toBe(35)
  })

  it('quantidade completa → 100%', () => {
    const h = habit({ tipo: 'quantidade', meta_atual: 20 })
    expect(dayProgress(h, { valor: 20, completo: true })).toBe(100)
  })

  it('valor acima da meta → clamp 100%', () => {
    const h = habit({ tipo: 'quantidade', meta_atual: 20 })
    expect(dayProgress(h, { valor: 125, completo: true })).toBe(100)
    expect(dayProgress(h, { valor: 30, completo: false })).toBe(100)
  })

  it('duração parcial', () => {
    const h = habit({ tipo: 'duracao', meta_atual: 30 })
    expect(dayProgress(h, { valor: 20, completo: false })).toBe(66)
  })

  it('meta 0 não causa divisão por zero', () => {
    const h = habit({ tipo: 'quantidade', meta_atual: 0 })
    expect(dayProgress(h, { valor: 5, completo: false })).toBe(0)
  })

  it('sem valor → 0%', () => {
    const h = habit({ tipo: 'quantidade', meta_atual: 20 })
    expect(dayProgress(h, { valor: 0, completo: false })).toBe(0)
  })
})

describe('dailyProgress', () => {
  const t = '2026-08-17'
  const entries = (obj) => obj

  it('apenas hábitos programados para hoje contam', () => {
    const h1 = habit({ id: 'h1', tipo: 'quantidade', meta_atual: 20 })
    const h2 = habit({ id: 'h2', tipo: 'quantidade', meta_atual: 10, frequencia: [1, 4] }) // não programado (seg=1 sim... usar 17=seg)
    // 2026-08-17 é segunda (getDay 1) → frequencia [1,4] conta; usamos [2,5] para excluir
    const h3 = habit({ id: 'h3', tipo: 'quantidade', meta_atual: 10, frequencia: [2, 5] }) // terça/sexta → excluído
    const e = {
      h1: { [t]: { valor: 10, completo: false } }, // 50%
      h2: { [t]: { valor: 10, completo: true } }, // 100%
      h3: { [t]: { valor: 10, completo: true } }, // não conta
    }
    expect(dailyProgress([h1, h2, h3], e, t)).toBe(75)
  })

  it('one-time nunca conta', () => {
    const h1 = habit({ id: 'h1' })
    const onet = habit({ id: 'h2', tipo: 'onetime', frequencia: null, data_prazo: t })
    const e = { h1: { [t]: { completo: true } }, h2: { [t]: { completo: true } } }
    expect(dailyProgress([h1, onet], e, t)).toBe(100)
  })

  it('dia sem hábitos programados → 0', () => {
    const h = habit({ id: 'h1', frequencia: [2, 5] }) // terça/sexta
    const e = { h1: { [t]: { completo: true } } }
    expect(dailyProgress([h], e, t)).toBe(0)
  })

  it('lista vazia → 0', () => {
    expect(dailyProgress([], {}, t)).toBe(0)
  })

  it('ignora hábitos pausados', () => {
    const h1 = habit({ id: 'h1' })
    const h2 = habit({ id: 'h2', ativo: false })
    const e = { h1: { [t]: { completo: true } }, h2: { [t]: { completo: true } } }
    expect(dailyProgress([h1, h2], e, t)).toBe(100)
  })
})