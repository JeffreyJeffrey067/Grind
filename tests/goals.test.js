import { describe, it, expect } from 'vitest'
import {
  isOneTime,
  isOneTimeDue,
  isScheduledDay,
  todayKey,
  addDays,
} from '../src/logic/dates.js'
import { computeStreaks } from '../src/logic/streaks.js'
import { evaluateAdjustment } from '../src/logic/progressive.js'
import { goalProgress, goalStatus, daysLeft, sortMilestones, accumulateVolume, volumeCapable, volumeUnit } from '../src/logic/goals.js'

const baseHabit = (over = {}) => ({
  id: 'h1',
  nome: 'Treino',
  icone: '💪',
  cor: '#a78bfa',
  categoria: 'Geral',
  tipo: 'binario',
  unidade: '',
  meta_atual: 1,
  passo: 1,
  frequencia: 'diaria',
  dias_sucesso_seguidos: 10,
  falhas_semana: 10,
  data_criacao: '2026-07-01T00:00:00.000Z',
  ativo: true,
  goal_id: null,
  data_prazo: null,
  ...over,
})

const onetime = (over = {}) => baseHabit({ tipo: 'onetime', frequencia: null, data_prazo: '2026-08-17', ...over })

const goal = (over = {}) => ({
  id: 'g1',
  nome: 'Correr 10k',
  descricao: '',
  icone: '🎯',
  cor: '#a78bfa',
  data_prazo: '2026-12-31',
  ativo: true,
  ordem: 0,
  ...over,
})

const vol = (over = {}) => baseHabit({
  id: 'h1',
  tipo: 'quantidade',
  meta_atual: 20,
  unidade: 'páginas',
  goal_id: 'g1',
  data_criacao: '2026-07-01T00:00:00.000Z',
  ...over,
})

const entry = (v, completo = false) => ({ valor: v, completo })

describe('dates — one-time', () => {
  it('isOneTime reconhece o tipo onetime', () => {
    expect(isOneTime(onetime())).toBe(true)
    expect(isOneTime(baseHabit())).toBe(false)
  })

  it('isOneTimeDue é true apenas na data limite', () => {
    const h = onetime({ data_prazo: '2026-08-17' })
    expect(isOneTimeDue(h, '2026-08-17')).toBe(true)
    expect(isOneTimeDue(h, '2026-08-16')).toBe(false)
    expect(isOneTimeDue(h, '2026-08-18')).toBe(false)
  })

  it('one-time nunca é dia agendado (isola de streaks/estatísticas)', () => {
    const h = onetime({ data_prazo: '2026-08-17' })
    expect(isScheduledDay(h, '2026-08-17')).toBe(false)
    expect(isScheduledDay(h, '2026-08-18')).toBe(false)
  })
})

describe('streaks — one-time fica fora', () => {
  it('computeStreaks devolve 0 mesmo com tarefa feita', () => {
    const t = '2026-08-17'
    const map = { [t]: { completo: true, valor: 1 } }
    expect(computeStreaks(onetime({ data_prazo: t }), map, t)).toEqual({ current: 0, best: 0 })
  })
})

describe('progressive — one-time não ajusta meta', () => {
  it('evaluateAdjustment devolve null para one-time', () => {
    const t = '2026-08-17'
    const map = { [t]: { completo: true, valor: 1 } }
    expect(evaluateAdjustment(onetime({ data_prazo: t }), map, t)).toBeNull()
  })
})

describe('goals — progresso', () => {
  it('com marcos, o progresso é marcos/total com cap em 100', () => {
    const g = goal()
    const ms = [
      { id: 'm1', goal_id: 'g1', nome: 'a', completo: true, ordem: 0 },
      { id: 'm2', goal_id: 'g1', nome: 'b', completo: false, ordem: 1 },
      { id: 'm3', goal_id: 'g1', nome: 'c', completo: true, ordem: 2 },
      { id: 'm4', goal_id: 'g1', nome: 'd', completo: true, ordem: 3 },
    ]
    const p = goalProgress(g, ms, [], {}, '2026-08-17')
    expect(p.kind).toBe('milestones')
    expect(p.pct).toBe(75)
    expect(p.done).toBe(3)
    expect(p.total).toBe(4)
  })

  it('sem marcos, usa a média dos hábitos ativos ligados (não one-time)', () => {
    const g = goal()
    const h1 = baseHabit({ id: 'h1', tipo: 'quantidade', meta_atual: 10, goal_id: 'g1' })
    const h2 = baseHabit({ id: 'h2', goal_id: 'g1' })
    const onet = onetime({ id: 'h3', goal_id: 'g1' })
    const t = '2026-08-17'
    const start = '2026-07-01'
    const entries = {
      h1: {
        '2026-08-17': { valor: 10, completo: true },
        '2026-08-16': { valor: 10, completo: true },
      },
      h2: { '2026-08-17': { completo: true } },
    }
    const p = goalProgress(g, [], [h1, h2, onet], entries, t)
    expect(p.kind).toBe('habits')
    // h1 100%, h2 100% → média 100
    expect(p.pct).toBe(100)
  })

  it('sem marcos e sem hábitos ligados, progresso é 0', () => {
    expect(goalProgress(goal(), [], [], {}, '2026-08-17').pct).toBe(0)
  })

  it('ignora hábitos pausados e one-time no progresso', () => {
    const g = goal()
    const paused = baseHabit({ id: 'h1', goal_id: 'g1', ativo: false })
    const onet = onetime({ id: 'h2', goal_id: 'g1' })
    expect(goalProgress(g, [], [paused, onet], {}, '2026-08-17').kind).toBe('none')
  })
})

describe('goals — status e dias restantes', () => {
  it('done quando pct >= 100', () => {
    expect(goalStatus(goal(), 100, '2026-08-17')).toBe('done')
  })

  it('overdue quando hoje passa o prazo', () => {
    expect(goalStatus(goal({ data_prazo: '2026-08-10' }), 40, '2026-08-17')).toBe('overdue')
  })

  it('paused quando a meta não está ativa', () => {
    expect(goalStatus(goal({ ativo: false }), 50, '2026-08-17')).toBe('paused')
  })

  it('active no caso normal', () => {
    expect(goalStatus(goal(), 40, '2026-08-17')).toBe('active')
  })

  it('daysLeft conta até ao prazo', () => {
    expect(daysLeft(goal({ data_prazo: '2026-08-20' }), '2026-08-17')).toBe(3)
    expect(daysLeft(goal({ data_prazo: '2026-08-15' }), '2026-08-17')).toBe(-2)
    expect(daysLeft(goal({ data_prazo: null }), '2026-08-17')).toBeNull()
  })

  it('sortMilestones ordena por ordem e filtra por goal', () => {
    const ms = [
      { id: 'm2', goal_id: 'g1', ordem: 1 },
      { id: 'm1', goal_id: 'g1', ordem: 0 },
      { id: 'mx', goal_id: 'g2', ordem: 0 },
    ]
    expect(sortMilestones(ms, 'g1').map((m) => m.id)).toEqual(['m1', 'm2'])
  })
})

describe('one-time não contamina o calendário de agendamento', () => {
  it('não aparece no próximo dia agendado', () => {
    const h = onetime({ data_prazo: todayKey() })
    expect(isScheduledDay(h, addDays(todayKey(), 1))).toBe(false)
  })
})

describe('goals — volume acumulado', () => {
  const g = goal({ meta_volume: 1000 })
  const start = '2026-08-01'
  const t = '2026-08-17'
  const gWithStart = (over = {}) => goal({ meta_volume: 1000, data_inicio: start, ...over })

  it('0 / target → 0%', () => {
    const p = goalProgress(gWithStart(), [], [vol()], {}, t)
    expect(p.kind).toBe('volume')
    expect(p.done).toBe(0)
    expect(p.pct).toBe(0)
  })

  it('parcial (640/1000 → 64%)', () => {
    const h = vol()
    const entries = {
      h1: {
        '2026-08-01': entry(300),
        '2026-08-02': entry(200),
        '2026-08-03': entry(140),
      },
    }
    const p = goalProgress(gWithStart(), [], [h], entries, t)
    expect(p.kind).toBe('volume')
    expect(p.done).toBe(640)
    expect(p.pct).toBe(64)
  })

  it('completo → 100%', () => {
    const h = vol()
    const entries = { h1: { '2026-08-01': entry(600), '2026-08-02': entry(400) } }
    const p = goalProgress(gWithStart(), [], [h], entries, t)
    expect(p.pct).toBe(100)
  })

  it('acima de 100% faz clamp a 100', () => {
    const h = vol()
    const entries = { h1: { '2026-08-01': entry(1250) } }
    const p = goalProgress(gWithStart(), [], [h], entries, t)
    expect(p.done).toBe(1250)
    expect(p.pct).toBe(100)
  })

  it('acumula múltiplos entries ao longo do tempo', () => {
    const h = vol({ frequencia: [1, 3, 5] }) // seg, qua, sex
    const entries = {
      h1: {
        '2026-08-03': entry(50), // seg
        '2026-08-05': entry(60), // qua
        '2026-08-07': entry(40), // sex
      },
    }
    const p = goalProgress(gWithStart(), [], [h], entries, '2026-08-09')
    expect(p.done).toBe(150)
  })

  it('ignora valores de dias não programados', () => {
    const h = vol({ frequencia: [1, 3, 5] }) // seg, qua, sex
    const entries = {
      h1: {
        '2026-08-04': entry(900), // ter (não programado) → ignorado
        '2026-08-03': entry(100), // seg → conta
      },
    }
    const p = goalProgress(gWithStart(), [], [h], entries, '2026-08-09')
    expect(p.done).toBe(100)
  })

  it('ignora entries anteriores à criação do hábito', () => {
    const h = vol({ data_criacao: '2026-08-10T00:00:00.000Z' })
    const entries = {
      h1: {
        '2026-08-01': entry(500), // antes da criação → ignorado
        '2026-08-10': entry(100), // dia da criação → conta
      },
    }
    const p = goalProgress(gWithStart(), [], [h], entries, '2026-08-17')
    expect(p.done).toBe(100)
  })

  it('Goal sem meta_volume não usa volume (mantém task-based / média)', () => {
    const h = vol()
    const entries = { h1: { '2026-08-01': entry(500, true) } }
    const noVol = goal({ data_inicio: start })
    const p = goalProgress(noVol, [], [h], entries, t)
    expect(p.kind).toBe('habits')
  })

  it('Goal sem hábitos ligados → none/0', () => {
    const p = goalProgress(gWithStart(), [], [], {}, t)
    expect(p.kind).toBe('none')
    expect(p.pct).toBe(0)
  })

  it('milestones têm prioridade sobre o volume', () => {
    const ms = [{ id: 'm1', goal_id: 'g1', nome: 'a', completo: true, ordem: 0 }]
    const h = vol()
    const entries = { h1: { '2026-08-01': entry(900) } }
    const p = goalProgress(gWithStart(), ms, [h], entries, t)
    expect(p.kind).toBe('milestones')
    expect(p.pct).toBe(100)
  })

  it('Goal expirado mostra progresso real e status overdue', () => {
    const h = vol()
    const entries = { h1: { '2026-08-01': entry(200) } }
    const overdueGoal = gWithStart({ data_prazo: '2026-08-10' })
    const p = goalProgress(overdueGoal, [], [h], entries, '2026-08-17')
    expect(p.done).toBe(200)
    expect(p.pct).toBe(20)
    expect(goalStatus(overdueGoal, p.pct, '2026-08-17')).toBe('overdue')
  })

  it('binário e one-time não são volume-capable', () => {
    expect(volumeCapable(baseHabit({ tipo: 'binario' }))).toBe(false)
    expect(volumeCapable(onetime({ tipo: 'onetime' }))).toBe(false)
  })

  it('unidade inválida não provoca crash no progresso de volume', () => {
    const h = vol({ unidade: 42 })
    const p = goalProgress(gWithStart({ meta_volume: 100 }), [], [h], {}, t)
    expect(p.kind).toBe('volume')
    expect(p.unit).toBe('42')
    expect(volumeUnit(h)).toBe('42')
  })

  it('data_criacao não-string não provoca crash no progresso de volume', () => {
    const h = vol({ data_criacao: 12345 })
    expect(() => goalProgress(gWithStart({ meta_volume: 100 }), [], [h], {}, t)).not.toThrow()
  })

  it('duração é volume-capable e usa unidade min', () => {
    const h = vol({ tipo: 'duracao', meta_atual: 30, unidade: '' })
    expect(volumeCapable(h)).toBe(true)
    const entries = { h1: { '2026-08-01': entry(40) } }
    const p = goalProgress(gWithStart({ meta_volume: 100 }), [], [h], entries, t)
    expect(p.kind).toBe('volume')
    expect(p.unit).toBe('min')
    expect(p.done).toBe(40)
  })

  it('accumulateVolume soma apenas valores programados', () => {
    const h = vol({ frequencia: [1, 3, 5] })
    const entries = {
      h1: {
        '2026-08-03': entry(10),
        '2026-08-04': entry(999),
        '2026-08-05': entry(20),
      },
    }
    expect(accumulateVolume([h], entries, '2026-08-01', '2026-08-09')).toBe(30)
  })
})