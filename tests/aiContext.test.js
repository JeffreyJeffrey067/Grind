import { describe, it, expect } from 'vitest'
import { buildAiContext } from '../src/logic/aiContext.js'

// today = '2026-08-17' (segunda, getDay 1) · startOfWeek = '2026-08-16' (domingo)
const T = '2026-08-17'
const created = '2026-07-01T00:00:00.000Z'

const habit = (over = {}) => ({
  id: 'h',
  nome: 'Hab',
  icone: '💪',
  tipo: 'binario',
  meta_atual: 1,
  unidade: '',
  frequencia: 'diaria',
  data_criacao: created,
  ativo: true,
  categoria: 'GERAL',
  dias_sucesso_seguidos: 7,
  falhas_semana: 2,
  ...over,
})

const done = (d, valor = 1) => ({ data: d, valor, completo: valor >= 1 })
const doneOn = (dates) => Object.fromEntries(dates.map((d) => [d, done(d)]))

const fixtures = () => {
  const push = habit({ id: 'push', nome: 'Push-ups', tipo: 'quantidade', meta_atual: 20, unidade: 'reps', categoria: 'BODY' })
  const read = habit({ id: 'read', nome: 'Read', categoria: 'MIND' })
  const meditate = habit({ id: 'med', nome: 'Meditate', tipo: 'duracao', meta_atual: 30, unidade: 'min', categoria: 'BODY', dias_sucesso_seguidos: 7 })
  const run = habit({ id: 'run', nome: 'Run', tipo: 'quantidade', meta_atual: 10, frequencia: [1, 3, 5], categoria: 'BODY' })
  const paused = habit({ id: 'old', nome: 'Old', ativo: false })
  const task = habit({ id: 'task', nome: 'Fix laptop', tipo: 'onetime', data_prazo: '2026-08-20', categoria: 'MIND', meta_atual: 1 })
  const overdueTask = habit({ id: 'taxes', nome: 'Taxes', tipo: 'onetime', data_prazo: '2026-08-10', categoria: 'MIND', meta_atual: 1 })
  const doneTask = habit({ id: 'doneTask', nome: 'Done task', tipo: 'onetime', data_prazo: '2026-08-05', categoria: 'MIND', meta_atual: 1 })

  const entries = {
    push: { ...doneOn(['2026-08-16', '2026-08-17']), '2026-08-17': done('2026-08-17', 20) },
    read: doneOn(['2026-08-14', '2026-08-15', '2026-08-16']),
    med: doneOn(['2026-08-11', '2026-08-12', '2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16']),
    run: { '2026-08-17': { data: '2026-08-17', valor: 10, completo: false } },
    doneTask: { '2026-08-05': done('2026-08-05') },
  }

  const milestones = [
    { id: 'm1', goal_id: 'g1', nome: 'Step 1', completo: true, ordem: 0 },
    { id: 'm2', goal_id: 'g1', nome: 'Step 2', completo: false, ordem: 1 },
  ]
  const goals = [
    { id: 'g1', nome: 'Push 1000 reps', icone: '🎯', ativo: true, data_prazo: '2026-09-01', meta_volume: null },
  ]

  return { habits: [push, read, meditate, run, paused, task, overdueTask, doneTask], entries, goals, milestones }
}

describe('buildAiContext', () => {
  it('agrega daily progress com dayProgress por hábito', () => {
    const { habits, entries, goals, milestones } = fixtures()
    const ctx = buildAiContext({ habits, entries, goals, milestones, today: T })
    expect(ctx.daily.scheduled).toBe(4)
    expect(ctx.daily.done).toBe(2)
    expect(ctx.daily.remaining).toBe(2)
    expect(ctx.daily.progress).toBe(50)
  })

  it('deteta streaks em risco', () => {
    const { habits, entries, goals, milestones } = fixtures()
    const ctx = buildAiContext({ habits, entries, goals, milestones, today: T })
    const names = ctx.daily.atRisk.map((a) => a.name).sort()
    expect(names).toEqual(['Meditate', 'Read'])
    expect(ctx.daily.atRisk.find((a) => a.name === 'Read').streak).toBe(3)
  })

  it('deteta overload próximo (remaining <= 2)', () => {
    const { habits, entries, goals, milestones } = fixtures()
    const ctx = buildAiContext({ habits, entries, goals, milestones, today: T })
    expect(ctx.daily.overload).toHaveLength(1)
    expect(ctx.daily.overload[0].name).toBe('Meditate')
    expect(ctx.daily.overload[0].remaining).toBe(1)
  })

  it('ignora hábitos pausados nas agregações', () => {
    const { habits, entries, goals, milestones } = fixtures()
    const ctx = buildAiContext({ habits, entries, goals, milestones, today: T })
    expect(ctx.daily.scheduled).toBe(4)
    expect(ctx.habits.every((h) => h.name !== 'Old')).toBe(true)
  })

  it('calcula progresso semanal e dos últimos 7 dias', () => {
    const { habits, entries, goals, milestones } = fixtures()
    const ctx = buildAiContext({ habits, entries, goals, milestones, today: T })
    expect(ctx.week.start).toBe('2026-08-16')
    expect(ctx.week.done).toBe(4)
    expect(ctx.week.required).toBe(7)
    expect(ctx.week.pct).toBe(57)
    expect(ctx.last7.pct).toBe(46)
  })

  it('lista categorias com scores e tendência', () => {
    const { habits, entries, goals, milestones } = fixtures()
    const ctx = buildAiContext({ habits, entries, goals, milestones, today: T })
    const names = ctx.categories.map((c) => c.name).sort()
    expect(names).toEqual(['BODY', 'MIND'])
    const body = ctx.categories.find((c) => c.name === 'BODY')
    const mind = ctx.categories.find((c) => c.name === 'MIND')
    expect(body.daily).toBe(67)
    expect(body.weekly).toBe(60)
    expect(mind.weekly).toBe(50)
    expect(typeof body.delta).toBe('number')
  })

  it('lista hábitos ativos com streak, semana e flags', () => {
    const { habits, entries, goals, milestones } = fixtures()
    const ctx = buildAiContext({ habits, entries, goals, milestones, today: T })
    expect(ctx.habits).toHaveLength(4)
    const push = ctx.habits.find((h) => h.name === 'Push-ups')
    expect(push.weekPct).toBe(100)
    expect(push.atRisk).toBe(false)
    const med = ctx.habits.find((h) => h.name === 'Meditate')
    expect(med.streak).toBe(6)
    expect(med.atRisk).toBe(true)
    expect(med.overload).toBe(1)
    expect(med.unit).toBe('min')
  })

  it('lista metas ativas com status e dias restantes', () => {
    const { habits, entries, goals, milestones } = fixtures()
    const ctx = buildAiContext({ habits, entries, goals, milestones, today: T })
    expect(ctx.goals).toHaveLength(1)
    expect(ctx.goals[0].name).toBe('Push 1000 reps')
    expect(ctx.goals[0].kind).toBe('milestones')
    expect(ctx.goals[0].pct).toBe(50)
    expect(ctx.goals[0].status).toBe('active')
    expect(ctx.goals[0].daysLeft).toBe(15)
  })

  it('lista one-time pendentes/atrasadas, excluindo concluídas e pausadas', () => {
    const { habits, entries, goals, milestones } = fixtures()
    const ctx = buildAiContext({ habits, entries, goals, milestones, today: T })
    const names = ctx.onetime.map((o) => o.name).sort()
    expect(names).toEqual(['Fix laptop', 'Taxes'])
    const taxes = ctx.onetime.find((o) => o.name === 'Taxes')
    expect(taxes.overdue).toBe(true)
    const task = ctx.onetime.find((o) => o.name === 'Fix laptop')
    expect(task.overdue).toBe(false)
    expect(task.due).toBe('2026-08-20')
  })

  it('devolve contexto vazio seguro sem dados', () => {
    const ctx = buildAiContext({ habits: [], entries: {}, goals: [], milestones: [], today: T })
    expect(ctx.daily.progress).toBe(0)
    expect(ctx.daily.scheduled).toBe(0)
    expect(ctx.week.pct).toBe(0)
    expect(ctx.categories).toEqual([])
    expect(ctx.habits).toEqual([])
    expect(ctx.goals).toEqual([])
    expect(ctx.onetime).toEqual([])
  })
})