import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import 'fake-indexeddb/auto'
import { useStore, checkDayRollover, db } from '../src/store/useStore.js'
import { todayKey, addDays } from '../src/logic/dates.js'
import { upsertEntry, addAdjustment } from '../src/db/db.js'
import { STREAK_MILESTONES } from '../src/logic/progressive.js'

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
  ...over,
})

async function reset() {
  await db.transaction('rw', db.entries, db.adjustments, async () => {
    await db.entries.clear()
    await db.adjustments.clear()
  })
  useStore.setState({
    habits: [],
    entries: {},
    adjustments: [],
    today: todayKey(),
    loading: false,
    pendingDeload: null,
    toasts: [],
  })
}

describe('toggleToday — notas', () => {
  beforeEach(async () => {
    await reset()
  })

  it('a nota de hoje sobrevive ao desmarcar (quantidade)', async () => {
    useStore.setState({
      habits: [habit({ tipo: 'quantidade', meta_atual: 10, unidade: 'reps' })],
    })
    const t = todayKey()

    await useStore.getState().toggleToday('h1') // marca completo
    await useStore.getState().setNote('h1', t, 'nota importante')
    await useStore.getState().toggleToday('h1') // desmarca

    const entry = useStore.getState().entries['h1'][t]
    expect(entry).toBeTruthy()
    expect(entry.nota).toBe('nota importante')
    expect(entry.completo).toBe(false)
    expect(entry.valor).toBe(0)
  })

  it('a nota de hoje sobrevive ao desmarcar (binário)', async () => {
    useStore.setState({ habits: [habit({})] })
    const t = todayKey()

    await useStore.getState().toggleToday('h1')
    await useStore.getState().setNote('h1', t, 'nota binária')
    await useStore.getState().toggleToday('h1')

    const entry = useStore.getState().entries['h1'][t]
    expect(entry).toBeTruthy()
    expect(entry.nota).toBe('nota binária')
    expect(entry.completo).toBe(false)
  })

  it('sem nota, desmarcar apaga o entry (comportamento atual preservado)', async () => {
    useStore.setState({ habits: [habit({})] })
    const t = todayKey()

    await useStore.getState().toggleToday('h1')
    await useStore.getState().toggleToday('h1')

    expect(useStore.getState().entries['h1']?.[t]).toBeUndefined()
  })
})

describe('setValue — celebração de streak', () => {
  beforeEach(async () => {
    await reset()
  })

  it('não celebra quando a meta é atingida mas o streak atual não é recorde nem milestone', async () => {
    const t = todayKey()
    const map = {}
    for (const d of [...Array.from({ length: 10 }, (_, i) => addDays(t, -(20 - i))), ...Array.from({ length: 5 }, (_, i) => addDays(t, -(5 - i)))]) {
      map[d] = { id: `h1|${d}`, habit_id: 'h1', data: d, valor: 10, completo: true }
    }
    useStore.setState({
      habits: [habit({ tipo: 'quantidade', meta_atual: 10, unidade: 'reps', dias_sucesso_seguidos: 10, falhas_semana: 10, data_criacao: '2026-01-01T00:00:00.000Z' })],
      entries: { h1: map },
    })

    await useStore.getState().setValue('h1', t, 10)
    expect(useStore.getState().toasts.some((x) => x.kind === 'milestone')).toBe(false)
  })

  it('só celebra aos 7, 30 e 100 dias', () => {
    expect([...STREAK_MILESTONES].sort((a, b) => a - b)).toEqual([7, 30, 100])
  })

  it('mostra um toast curto aos 7 dias', async () => {
    const t = todayKey()
    const map = {}
    for (let i = 1; i <= 6; i += 1) {
      const d = addDays(t, -i)
      map[d] = { id: `h1|${d}`, habit_id: 'h1', data: d, valor: 10, completo: true }
    }
    useStore.setState({
      habits: [habit({ tipo: 'quantidade', meta_atual: 10, unidade: 'reps', dias_sucesso_seguidos: 100, falhas_semana: 100, data_criacao: '2026-01-01T00:00:00.000Z' })],
      entries: { h1: map },
      toasts: [],
    })

    await useStore.getState().setValue('h1', t, 10)
    const milestone = useStore.getState().toasts.find((x) => x.kind === 'milestone')
    expect(milestone).toMatchObject({ kind: 'milestone', streak: 7, habitNome: 'Treino' })
  })

  it('não celebra aos 8 dias', async () => {
    const t = todayKey()
    const map = {}
    for (let i = 1; i <= 7; i += 1) {
      const d = addDays(t, -i)
      map[d] = { id: `h1|${d}`, habit_id: 'h1', data: d, valor: 10, completo: true }
    }
    useStore.setState({
      habits: [habit({ tipo: 'quantidade', meta_atual: 10, unidade: 'reps', dias_sucesso_seguidos: 100, falhas_semana: 100, data_criacao: '2026-01-01T00:00:00.000Z' })],
      entries: { h1: map },
      toasts: [],
    })

    await useStore.getState().setValue('h1', t, 10)
    expect(useStore.getState().toasts.some((x) => x.kind === 'milestone')).toBe(false)
  })
})

describe('editHabit — persistência da edição', () => {
  beforeEach(async () => {
    await db.habits.clear()
    useStore.setState({ habits: [], entries: {}, adjustments: [], today: todayKey(), loading: false })
  })

  it('persiste todas as alterações do hábito editado (store + IndexedDB)', async () => {
    const original = habit({ id: 'h-edit', tipo: 'quantidade', meta_atual: 10, unidade: 'reps', passo: 2 })
    await db.habits.add(original)
    useStore.setState({ habits: [original] })

    await useStore.getState().editHabit('h-edit', {
      nome: 'Corrida',
      icone: '🏃',
      tipo: 'duracao',
      meta_atual: 30,
      unidade: 'min',
      passo: 5,
      frequencia: [1, 3, 5],
      categoria: 'BODY',
      dias_sucesso_seguidos: 5,
      falhas_semana: 3,
      goal_id: null,
    })

    const inStore = useStore.getState().habits.find((h) => h.id === 'h-edit')
    expect(inStore).toMatchObject({
      nome: 'Corrida',
      icone: '🏃',
      tipo: 'duracao',
      meta_atual: 30,
      unidade: 'min',
      passo: 5,
      frequencia: [1, 3, 5],
      categoria: 'BODY',
      dias_sucesso_seguidos: 5,
      falhas_semana: 3,
    })
    expect(inStore.goal_id).toBe(null)

    const persisted = await db.habits.get('h-edit')
    expect(persisted).toMatchObject({
      nome: 'Corrida',
      meta_atual: 30,
      unidade: 'min',
      passo: 5,
      frequencia: [1, 3, 5],
      categoria: 'BODY',
    })
  })

  it('preserva os campos não alterados no patch (cor, ordem, ativo, data_criacao)', async () => {
    const original = habit({ id: 'h-keep', cor: '#facc15', ordem: 3, ativo: true })
    await db.habits.add(original)
    useStore.setState({ habits: [original] })

    await useStore.getState().editHabit('h-keep', { nome: 'Só nome' })

    const persisted = await db.habits.get('h-keep')
    expect(persisted.nome).toBe('Só nome')
    expect(persisted.cor).toBe('#facc15')
    expect(persisted.ordem).toBe(3)
    expect(persisted.ativo).toBe(true)
  })
})

describe('removeHabit — eliminação consistente', () => {
  beforeEach(async () => {
    await reset()
    await db.habits.clear()
  })

  it('remove o hábito e limpa entries e adjustments (store + IndexedDB)', async () => {
    const h = habit({ id: 'h-del' })
    await db.habits.add(h)
    await upsertEntry(h, '2026-08-17', { completo: true, valor: null })
    await addAdjustment({ habit_id: h.id, data: '2026-08-16', meta_anterior: 10, meta_nova: 12, motivo: 'teste' })
    useStore.setState({
      habits: [h],
      entries: { 'h-del': { '2026-08-17': { completo: true, valor: null } } },
      adjustments: [{ habit_id: 'h-del', delta: 1, data: '2026-08-16' }],
    })

    await useStore.getState().removeHabit('h-del')

    expect(useStore.getState().habits.find((x) => x.id === 'h-del')).toBeUndefined()
    expect(useStore.getState().entries['h-del']).toBeUndefined()
    expect(useStore.getState().adjustments.filter((a) => a.habit_id === 'h-del')).toHaveLength(0)
    expect(await db.habits.get('h-del')).toBeUndefined()
    expect(await db.entries.where('habit_id').equals('h-del').toArray()).toHaveLength(0)
    expect(await db.adjustments.where('habit_id').equals('h-del').toArray()).toHaveLength(0)
  })

  it('não afeta os restantes hábitos da lista', async () => {
    const a = habit({ id: 'h-a' })
    const b = habit({ id: 'h-b', nome: 'Corrida' })
    await db.habits.bulkAdd([a, b])
    useStore.setState({ habits: [a, b] })

    await useStore.getState().removeHabit('h-a')

    expect(useStore.getState().habits.map((x) => x.id)).toEqual(['h-b'])
  })
})

describe('rollover da meia-noite', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('reconhece a mudança de dia sem refresh', () => {
    vi.useFakeTimers()
    useStore.setState({
      habits: [],
      entries: {},
      adjustments: [],
      today: '2026-08-17',
      loading: false,
    })

    vi.setSystemTime(new Date(2026, 7, 18, 0, 0, 1))
    checkDayRollover(useStore.getState, useStore.setState)

    expect(useStore.getState().today).toBe('2026-08-18')
  })

  it('não mexe no today se o dia não mudou', () => {
    vi.useFakeTimers()
    useStore.setState({
      habits: [],
      entries: {},
      adjustments: [],
      today: '2026-08-17',
      loading: false,
    })

    vi.setSystemTime(new Date(2026, 7, 17, 15, 30, 0))
    checkDayRollover(useStore.getState, useStore.setState)

    expect(useStore.getState().today).toBe('2026-08-17')
  })
})