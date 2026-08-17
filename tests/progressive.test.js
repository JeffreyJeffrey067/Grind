import { describe, it, expect } from 'vitest'
import { evaluateAdjustment, getOverloadNudge, OVERLOAD_NUDGE_WINDOW } from '../src/logic/progressive.js'

const habit = (over = {}) => ({
  id: 'h1',
  tipo: 'quantidade',
  meta_atual: 10,
  unidade: 'reps',
  passo: 1,
  frequencia: 'diaria',
  dias_sucesso_seguidos: 7,
  falhas_semana: 2,
  data_criacao: '2026-07-01T00:00:00.000Z',
  ...over,
})

const done = (valor) => ({ completo: true, valor })
const doneOn = (dates, valor = 10) => Object.fromEntries(dates.map((d) => [d, done(valor)]))

describe('evaluateAdjustment — subida', () => {
  it('sobe depois de N sessões programadas consecutivas completas', () => {
    const h = habit({ dias_sucesso_seguidos: 3, falhas_semana: 10 })
    const entries = doneOn(['2026-08-15', '2026-08-16', '2026-08-17'])
    const adj = evaluateAdjustment(h, entries, '2026-08-17')
    expect(adj).toEqual({ motivo: 'subida', meta_nova: 11 })
  })

  it('sobe com hábito semanal após 3 sessões programadas', () => {
    const h = habit({ frequencia: [1, 3, 5], dias_sucesso_seguidos: 3, falhas_semana: 10 })
    const entries = doneOn(['2026-08-17', '2026-08-19', '2026-08-21'])
    const adj = evaluateAdjustment(h, entries, '2026-08-21')
    expect(adj).toEqual({ motivo: 'subida', meta_nova: 11 })
  })

  it('não trata o dia de hoje (ainda pendente) como falha', () => {
    const h = habit({ dias_sucesso_seguidos: 10, falhas_semana: 10 })
    const entries = doneOn(['2026-08-15', '2026-08-16'])
    const adj = evaluateAdjustment(h, entries, '2026-08-17')
    expect(adj).toBeNull()
  })
})

describe('evaluateAdjustment — descida', () => {
  it('hábito semanal não sofre deload por causa de um dia não programado', () => {
    const h = habit({ frequencia: [1, 3, 5], dias_sucesso_seguidos: 10, falhas_semana: 1 })
    const entries = doneOn(['2026-08-12', '2026-08-14', '2026-08-17']) // todas as programadas da janela
    const adj = evaluateAdjustment(h, entries, '2026-08-18') // terça, não programada
    expect(adj).toBeNull()
  })

  it('sofre deload apenas por sessões programadas falhadas', () => {
    const h = habit({ frequencia: [1, 3, 5], dias_sucesso_seguidos: 10, falhas_semana: 1 })
    const entries = doneOn(['2026-08-12', '2026-08-17']) // falhou 08-14 (sex da semana anterior não conta na janela)
    const adj = evaluateAdjustment(h, entries, '2026-08-18')
    expect(adj).toEqual({ motivo: 'descida', meta_nova: 9 })
  })

  it('respeita o mínimo de 1', () => {
    const h = habit({ meta_atual: 1, passo: 1, frequencia: 'diaria', dias_sucesso_seguidos: 10, falhas_semana: 1 })
    const adj = evaluateAdjustment(h, {}, '2026-08-17')
    expect(adj).toBeNull()
  })
})

describe('getOverloadNudge', () => {
  it('1 sessão restante → nudge', () => {
    const h = habit({ dias_sucesso_seguidos: 7, falhas_semana: 10 })
    const entries = doneOn(['2026-08-11', '2026-08-12', '2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16'])
    const nudge = getOverloadNudge(h, entries, '2026-08-17')
    expect(nudge).toEqual({ current: 6, target: 7, remaining: 1 })
  })

  it('2 sessões restantes → nudge (threshold = 2)', () => {
    const h = habit({ dias_sucesso_seguidos: 7, falhas_semana: 10 })
    const entries = doneOn(['2026-08-12', '2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16'])
    const nudge = getOverloadNudge(h, entries, '2026-08-17')
    expect(nudge).toEqual({ current: 5, target: 7, remaining: 2 })
    expect(OVERLOAD_NUDGE_WINDOW).toBe(2)
  })

  it('longe do threshold → sem nudge', () => {
    const h = habit({ dias_sucesso_seguidos: 7, falhas_semana: 10 })
    const entries = doneOn(['2026-08-14', '2026-08-15', '2026-08-16'])
    expect(getOverloadNudge(h, entries, '2026-08-17')).toBeNull()
  })

  it('já atingiu o threshold → não duplica o nudge', () => {
    const h = habit({ dias_sucesso_seguidos: 7, falhas_semana: 10 })
    const entries = doneOn(['2026-08-11', '2026-08-12', '2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16', '2026-08-17'])
    expect(getOverloadNudge(h, entries, '2026-08-17')).toBeNull()
  })

  it('binário respeita as regras do progressive overload → sem nudge', () => {
    const h = habit({ tipo: 'binario', dias_sucesso_seguidos: 3, falhas_semana: 10 })
    const entries = doneOn(['2026-08-15', '2026-08-16'])
    expect(getOverloadNudge(h, entries, '2026-08-17')).toBeNull()
  })

  it('one-time → sem nudge', () => {
    const h = habit({ tipo: 'onetime', frequencia: null, data_prazo: '2026-08-17', dias_sucesso_seguidos: 3 })
    expect(getOverloadNudge(h, {}, '2026-08-17')).toBeNull()
  })

  it('pausado → sem nudge', () => {
    const h = habit({ ativo: false, dias_sucesso_seguidos: 3, falhas_semana: 10 })
    const entries = doneOn(['2026-08-15', '2026-08-16'])
    expect(getOverloadNudge(h, entries, '2026-08-17')).toBeNull()
  })

  it('frequência semanal → schedule-aware', () => {
    const h = habit({ frequencia: [1, 3, 5], dias_sucesso_seguidos: 3, falhas_semana: 10 })
    const entries = doneOn(['2026-08-17', '2026-08-19']) // seg + qua consecutivos
    const nudge = getOverloadNudge(h, entries, '2026-08-21') // sex pendente
    expect(nudge).toEqual({ current: 2, target: 3, remaining: 1 })
  })

  it('não altera dados de entrada', () => {
    const h = habit({ dias_sucesso_seguidos: 7, falhas_semana: 10 })
    const entries = doneOn(['2026-08-11', '2026-08-12', '2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16'])
    const snapshot = JSON.parse(JSON.stringify(entries))
    getOverloadNudge(h, entries, '2026-08-17')
    expect(entries).toEqual(snapshot)
  })
})