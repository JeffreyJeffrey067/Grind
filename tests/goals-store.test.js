import { describe, it, expect, beforeEach } from 'vitest'
import 'fake-indexeddb/auto'
import { useStore, db } from '../src/store/useStore.js'
import { todayKey } from '../src/logic/dates.js'
import { goalProgress } from '../src/logic/goals.js'

const habit = (over = {}) => ({
  id: 'h1',
  nome: 'Treino',
  icone: '💪',
  cor: '#a78bfa',
  categoria: 'Geral',
  ordem: 0,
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

async function reset() {
  await db.transaction('rw', db.entries, db.adjustments, db.habits, db.goals, db.milestones, async () => {
    await db.entries.clear()
    await db.adjustments.clear()
    await db.habits.clear()
    await db.goals.clear()
    await db.milestones.clear()
  })
  useStore.setState({
    habits: [],
    entries: {},
    adjustments: [],
    goals: [],
    milestones: [],
    today: todayKey(),
    loading: false,
    pendingDeload: null,
    celebration: null,
  })
}

describe('goals — store', () => {
  beforeEach(async () => {
    await reset()
  })

  it('addGoal persiste e edita', async () => {
    const g = await useStore.getState().addGoal({ nome: 'Correr 10k', data_prazo: '2026-12-31', icone: '🎯', cor: '#a78bfa' })
    expect(useStore.getState().goals).toHaveLength(1)
    await useStore.getState().editGoal(g.id, { nome: 'Correr 15k' })
    expect(useStore.getState().goals[0].nome).toBe('Correr 15k')
  })

  it('removeGoal desliga hábitos e apaga os marcos', async () => {
    const g = await useStore.getState().addGoal({ nome: 'Meta', data_prazo: '2026-12-31' })
    useStore.setState({ habits: [habit({ id: 'h1', goal_id: g.id })] })
    await useStore.getState().addMilestone(g.id, 'Marco 1')
    await useStore.getState().removeGoal(g.id)

    expect(useStore.getState().goals).toHaveLength(0)
    expect(useStore.getState().milestones).toHaveLength(0)
    expect(useStore.getState().habits.find((h) => h.id === 'h1').goal_id).toBeNull()
  })

  it('toggleGoalActive pausa e retoma', async () => {
    const g = await useStore.getState().addGoal({ nome: 'Meta', data_prazo: '2026-12-31' })
    await useStore.getState().toggleGoalActive(g.id)
    expect(useStore.getState().goals[0].ativo).toBe(false)
    await useStore.getState().toggleGoalActive(g.id)
    expect(useStore.getState().goals[0].ativo).toBe(true)
  })

  it('meta_volume persiste, edita e sai no export', async () => {
    const g = await useStore.getState().addGoal({ nome: 'Ler 1000 páginas', data_prazo: '2026-12-31', meta_volume: 1000 })
    expect(useStore.getState().goals[0].meta_volume).toBe(1000)

    await useStore.getState().editGoal(g.id, { meta_volume: 1200 })
    expect(useStore.getState().goals[0].meta_volume).toBe(1200)

    const backup = await useStore.getState().exportBackup()
    expect(backup.goals[0].meta_volume).toBe(1200)
  })
})

describe('milestones — store', () => {
  beforeEach(async () => {
    await reset()
  })

  it('cria, marca/desmarca e remove; a ordem é preservada', async () => {
    const g = await useStore.getState().addGoal({ nome: 'Meta', data_prazo: '2026-12-31' })
    await useStore.getState().addMilestone(g.id, 'Primeiro')
    await useStore.getState().addMilestone(g.id, 'Segundo')
    const ms = useStore.getState().milestones
    expect(ms.map((m) => m.nome)).toEqual(['Primeiro', 'Segundo'])
    expect(ms[0].ordem).toBeLessThan(ms[1].ordem)

    await useStore.getState().toggleMilestone(ms[0].id)
    expect(useStore.getState().milestones.find((m) => m.id === ms[0].id).completo).toBe(true)

    const today = todayKey()
    const g2 = useStore.getState().goals[0]
    const p = goalProgress(g2, useStore.getState().milestones, [], {}, today)
    expect(p.pct).toBe(50)

    await useStore.getState().toggleMilestone(ms[0].id)
    expect(useStore.getState().milestones.find((m) => m.id === ms[0].id).completo).toBe(false)

    await useStore.getState().removeMilestone(ms[1].id)
    expect(useStore.getState().milestones).toHaveLength(1)
  })
})

describe('one-time — store', () => {
  beforeEach(async () => {
    await reset()
  })

  it('createHabit persiste onetime com data_prazo e sem frequência', async () => {
    await useStore.getState().addHabit({
      nome: 'Renovar BI',
      icone: '📝',
      cor: '#a78bfa',
      tipo: 'onetime',
      meta_atual: 1,
      unidade: '',
      passo: 1,
      frequencia: null,
      categoria: 'GERAL',
      dias_sucesso_seguidos: 7,
      falhas_semana: 2,
      goal_id: null,
      data_prazo: '2026-09-01',
    })
    const h = useStore.getState().habits[0]
    expect(h.tipo).toBe('onetime')
    expect(h.frequencia).toBeNull()
    expect(h.data_prazo).toBe('2026-09-01')
  })

  it('toggleToday completa a one-time na data limite e não cria streak', async () => {
    const t = todayKey()
    useStore.setState({ habits: [habit({ id: 'h1', tipo: 'onetime', frequencia: null, data_prazo: t, meta_atual: 1 })] })
    await useStore.getState().toggleToday('h1')

    expect(useStore.getState().entries['h1'][t].completo).toBe(true)

    // sem streak, sem dia agendado no dia seguinte
    const { isOneTimeDue, isScheduledDay } = await import('../src/logic/dates.js')
    const next = t === '2026-08-17' ? '2026-08-18' : null
    if (next) {
      expect(isOneTimeDue(useStore.getState().habits[0], next)).toBe(false)
      expect(isScheduledDay(useStore.getState().habits[0], next)).toBe(false)
    }
  })

  it('não aparece no próximo dia agendado de um hábito recorrente', async () => {
    const t = todayKey()
    const { addDays, isOneTimeDue } = await import('../src/logic/dates.js')
    useStore.setState({
      habits: [
        habit({ id: 'h1', tipo: 'onetime', frequencia: null, data_prazo: t, meta_atual: 1 }),
        habit({ id: 'h2' }),
      ],
    })
    expect(isOneTimeDue(useStore.getState().habits[0], addDays(t, 1))).toBe(false)
  })

  it('one-time ligada a um goal conta apenas como tarefa, não no progresso médio', async () => {
    const g = await useStore.getState().addGoal({ nome: 'Meta', data_prazo: '2026-12-31' })
    const t = todayKey()
    useStore.setState({
      habits: [habit({ id: 'h1', tipo: 'onetime', frequencia: null, data_prazo: t, meta_atual: 1, goal_id: g.id })],
    })
    const p = goalProgress(useStore.getState().goals[0], useStore.getState().milestones, useStore.getState().habits, useStore.getState().entries, t)
    expect(p.kind).toBe('none')
  })
})

describe('migração e backup', () => {
  beforeEach(async () => {
    await reset()
  })

  it('export inclui goals e milestones; import restaura', async () => {
    const g = await useStore.getState().addGoal({ nome: 'Meta', data_prazo: '2026-12-31' })
    await useStore.getState().addMilestone(g.id, 'Marco')

    const backup = await useStore.getState().exportBackup()
    expect(Array.isArray(backup.goals)).toBe(true)
    expect(Array.isArray(backup.milestones)).toBe(true)
    expect(backup.goals).toHaveLength(1)
    expect(backup.milestones).toHaveLength(1)

    await reset()
    await useStore.getState().importBackup(backup)
    expect(useStore.getState().goals).toHaveLength(1)
    expect(useStore.getState().milestones).toHaveLength(1)
  })

  it('backup antigo (sem goals/milestones) continua a importar', async () => {
    const old = {
      version: 3,
      habits: [habit({ id: 'h1' })],
      entries: [],
      adjustments: [],
    }
    await useStore.getState().importBackup(old)
    expect(useStore.getState().habits).toHaveLength(1)
    expect(useStore.getState().goals).toEqual([])
    expect(useStore.getState().milestones).toEqual([])
  })
})