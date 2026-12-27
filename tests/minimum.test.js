import { beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import React from 'react'
import { renderToString } from 'react-dom/server'

import { db, exportData, importData, createHabit, upsertEntry } from '../src/db/db.js'
import { useStore } from '../src/store/useStore.js'
import { dayProgress, dayScore, dailyProgress, last30Days, weekProgress } from '../src/logic/stats.js'
import { computeStreaks, consecutiveFullSuccessDays, last7DaysFailureCount } from '../src/logic/streaks.js'
import { evaluateAdjustment, getOverloadNudge } from '../src/logic/progressive.js'
import { habitState, dailyContract, isMeetingStandard, STATES } from '../src/logic/state.js'
import { isDayComplete } from '../src/logic/celebration.js'
import {
  isFullCompletion,
  isMinimumEntry,
  normalizeEntryRecord,
  normalizeHabitRecord,
} from '../src/logic/minimum.js'
import HabitRow from '../src/components/HabitRow.jsx'
import { ForceLang } from '../src/i18n/index.js'
import { addDays, todayKey } from '../src/logic/dates.js'

const TODAY = '2026-08-20'
const habit = (over = {}) => ({
  id: 'h1',
  nome: 'Ler',
  icone: '📖',
  cor: '#a78bfa',
  tipo: 'binario',
  unidade: '',
  meta_atual: 1,
  passo: 1,
  frequencia: 'diaria',
  dias_sucesso_seguidos: 2,
  falhas_semana: 2,
  data_criacao: '2026-08-01T00:00:00.000Z',
  ativo: true,
  versao_minima: '1 página',
  ...over,
})

const full = (d, meta = 1) => ({ data: d, completo: true, minimo: false, valor: meta })
const min = (d, meta = 1) => ({ data: d, completo: true, minimo: true, valor: meta })
const doneOn = (dates, meta = 1) => Object.fromEntries(dates.map((d) => [d, full(d, meta)]))
const minOn = (dates, meta = 1) => Object.fromEntries(dates.map((d) => [d, min(d, meta)]))

async function clearDatabase() {
  await Promise.all(db.tables.map((table) => table.clear()))
  const initial = useStore.getInitialState()
  initial.habits.length = 0
  initial.adjustments.length = 0
  for (const key of Object.keys(initial.entries)) delete initial.entries[key]
  initial.today = todayKey()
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

describe('score — mínimo vale 50%', () => {
  it('dayProgress devolve 50 para mínimo, 100 para completo e 0 por fazer', () => {
    expect(dayProgress(habit(), min(TODAY))).toBe(50)
    expect(dayProgress(habit(), full(TODAY))).toBe(100)
    expect(dayProgress(habit(), null)).toBe(0)
    const q = habit({ tipo: 'quantidade', meta_atual: 20 })
    expect(dayProgress(q, min(TODAY, 10))).toBe(50)
    expect(dayProgress(q, { data: TODAY, valor: 10, completo: false })).toBe(50)
  })

  it('dayScore mistura completo e mínimo (100 e 50 → 75)', () => {
    const b = habit()
    const q = habit({ id: 'h2', tipo: 'quantidade', meta_atual: 20 })
    const entries = {
      h1: { [TODAY]: min(TODAY) },
      h2: { [TODAY]: full(TODAY, 20) },
    }
    expect(dayScore([b, q], entries, TODAY)).toBe(75)
    expect(dayScore([b], { h1: { [TODAY]: min(TODAY) } }, TODAY)).toBe(50)
    expect(dailyProgress([b], { h1: { [TODAY]: min(TODAY) } }, TODAY)).toBe(50)
    expect(last30Days([b], { h1: { [TODAY]: min(TODAY) } }, TODAY).at(-1).score).toBe(50)
  })

  it('grelha/calendário e progresso contam o dia mínimo como cumprido', () => {
    const h = habit()
    const entries = minOn(['2026-08-16', '2026-08-17', '2026-08-18', '2026-08-19', '2026-08-20'])
    expect(weekProgress(h, entries, TODAY).pct).toBe(100)
  })
})

describe('estado e celebração — três estados no dia', () => {
  it('habitState identifica mínimo e conta como cumprido', () => {
    const h = habit()
    expect(habitState(h, min(TODAY), [], TODAY)).toBe(STATES.MINIMUM)
    expect(isMeetingStandard(STATES.MINIMUM)).toBe(true)
    expect(dailyContract([{ state: STATES.MINIMUM }, { state: STATES.MET }])).toEqual({
      total: 2,
      met: 2,
      below: 0,
      notStarted: 0,
      remaining: 0,
    })
  })

  it('todos os hábitos feitos (mínimo ou completo) = dia completo', () => {
    const b = habit()
    const q = habit({ id: 'h2', tipo: 'quantidade', meta_atual: 20 })
    expect(
      isDayComplete(
        [b, q],
        { h1: { [TODAY]: min(TODAY) }, h2: { [TODAY]: full(TODAY, 20) } },
        [],
        TODAY,
      ),
    ).toBe(true)
    expect(
      isDayComplete([b, q], { h1: { [TODAY]: min(TODAY) } }, [], TODAY),
    ).toBe(false)
  })
})

describe('sequência — mínimo conta para atual e melhor; não conta para marcos/progressive', () => {
  it('current e best incluem dias mínimos consecutivos', () => {
    const h = habit()
    const entries = {
      ...doneOn(['2026-08-10', '2026-08-11']),
      ...minOn(['2026-08-12']),
      ...doneOn(['2026-08-13']),
      ...minOn(['2026-08-14', '2026-08-15', '2026-08-16']),
      ...doneOn(['2026-08-17']),
    }
    const { current, best } = computeStreaks(h, entries, '2026-08-17')
    expect(current).toBe(8) // 10..17 todos cumpridos (completos e mínimos)
    expect(best).toBe(8)
  })

  it('a melhor sequência nunca é menor que a atual (dias mínimos contam para ambas)', () => {
    const h = habit()
    const cases = [
      // Hoje mínimo, sequência atual longa mista
      {
        entries: {
          ...minOn(['2026-08-14']),
          ...doneOn(['2026-08-15', '2026-08-16']),
          ...minOn(['2026-08-17', '2026-08-18']),
          ...doneOn(['2026-08-19']),
          ...minOn(['2026-08-20']),
        },
        today: '2026-08-20',
        expectedCurrent: 7,
      },
      // Hoje pendente: atual mantém ontem; melhor não pode ser menor
      {
        entries: {
          ...doneOn(['2026-08-12', '2026-08-13']),
          ...minOn(['2026-08-14']),
          ...doneOn(['2026-08-15', '2026-08-16', '2026-08-17', '2026-08-18']),
          ...minOn(['2026-08-19']),
        },
        today: '2026-08-20',
        expectedCurrent: 8,
      },
      // Recorde anterior maior do que a atual
      {
        entries: {
          ...minOn(['2026-08-05', '2026-08-06', '2026-08-07']),
          ...doneOn(['2026-08-15', '2026-08-16']),
        },
        today: '2026-08-16',
        expectedCurrent: 2,
      },
    ]
    for (const c of cases) {
      const { current, best } = computeStreaks(h, c.entries, c.today)
      expect(current).toBe(c.expectedCurrent)
      expect(best).toBeGreaterThanOrEqual(current)
      if (c.today === '2026-08-16') expect(best).toBe(3) // 3 mínimos seguidos; 2 completos depois de falhas
    }
  })

  it('consecutiveFullSuccessDays interrompe num mínimo e ignora hoje pendente', () => {
    const h = habit()
    const entries = {
      ...doneOn(['2026-08-15', '2026-08-16']),
      ...minOn(['2026-08-17']),
    }
    expect(consecutiveFullSuccessDays(h, entries, '2026-08-17')).toBe(0) // hoje mínimo
    expect(consecutiveFullSuccessDays(h, entries, '2026-08-18')).toBe(0) // ontem mínimo quebra
    expect(consecutiveFullSuccessDays(h, doneOn(['2026-08-15', '2026-08-16']), '2026-08-17')).toBe(2)
  })
})

describe('progressive overload — mínimo é neutro e interrompe a subida', () => {
  it('não sobe a meta quando um mínimo interrompe a sequência de completos', () => {
    const h = habit({ tipo: 'quantidade', meta_atual: 10, passo: 5, dias_sucesso_seguidos: 2, falhas_semana: 2 })
    const entries = {
      ...doneOn(['2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16', '2026-08-17', '2026-08-18'], 10),
      '2026-08-19': min('2026-08-19', 10),
      '2026-08-20': full('2026-08-20', 10),
    }
    // streak atual = 8 (inclui mínimo), mas só 1 completo consecutivo desde o mínimo
    expect(computeStreaks(h, entries, TODAY).current).toBe(8)
    expect(evaluateAdjustment(h, entries, TODAY)).toBeNull()
  })

  it('getOverloadNudge não aparece quando o último dia programado foi mínimo', () => {
    const h = habit({ tipo: 'quantidade', meta_atual: 10, passo: 5, dias_sucesso_seguidos: 3, falhas_semana: 2 })
    const entries = {
      '2026-08-18': full('2026-08-18', 10),
      '2026-08-19': min('2026-08-19', 10),
    }
    expect(consecutiveFullSuccessDays(h, entries, TODAY)).toBe(0)
    expect(getOverloadNudge(h, entries, TODAY)).toBeNull()
    const withoutMinimum = { ...entries, '2026-08-19': full('2026-08-19', 10) }
    expect(getOverloadNudge(h, withoutMinimum, TODAY)).toMatchObject({ current: 2, target: 3, remaining: 1 })
  })

  it('mínimo não conta como falha para descer a meta', () => {
    const h = habit({ tipo: 'quantidade', meta_atual: 10, passo: 5, dias_sucesso_seguidos: 5, falhas_semana: 2 })
    const entries = {
      ...minOn(['2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16', '2026-08-17', '2026-08-18', '2026-08-19'], 10),
      '2026-08-20': full('2026-08-20', 10),
    }
    expect(last7DaysFailureCount(h, entries, TODAY)).toBe(0)
    expect(evaluateAdjustment(h, entries, TODAY)).toBeNull()
  })
})

describe('dados — registos antigos e backups antigos', () => {
  beforeEach(clearDatabase)

  it('normalização trata registos antigos como completos e preserva mínimos novos', () => {
    expect(normalizeHabitRecord({ id: 'old', nome: 'Ler' })).toMatchObject({ versao_minima: '' })
    const legacy = normalizeEntryRecord({ id: 'e1', completo: true })
    expect(legacy).toMatchObject({ completo: true, minimo: false })
    expect(isFullCompletion(legacy)).toBe(true)
    expect(isMinimumEntry(legacy)).toBe(false)
    const minimum = normalizeEntryRecord({ id: 'e2', completo: true, minimo: true })
    expect(minimum).toMatchObject({ completo: true, minimo: true })
    expect(isMinimumEntry(minimum)).toBe(true)
    expect(isFullCompletion(minimum)).toBe(false)
  })

  it('importa backup antigo (sem campos novos) e exporta com os campos novos', async () => {
    const oldBackup = {
      app: 'grind',
      version: 1,
      exportedAt: '2026-08-01T10:00:00.000Z',
      habits: [
        {
          id: 'old-h',
          nome: 'Ler',
          icone: '📖',
          cor: '#a78bfa',
          ordem: 0,
          tipo: 'binario',
          unidade: '',
          meta_atual: 1,
          passo: 1,
          frequencia: 'diaria',
          dias_sucesso_seguidos: 7,
          falhas_semana: 2,
          data_criacao: '2026-06-01T00:00:00.000Z',
          ativo: true,
          data_prazo: null,
        },
      ],
      entries: [
        { id: 'old-h|2026-08-19', habit_id: 'old-h', data: '2026-08-19', valor: null, completo: true, nota: null },
        { id: 'old-h|2026-08-18', habit_id: 'old-h', data: '2026-08-18', valor: null, completo: false, nota: 'falhei' },
      ],
      adjustments: [],
    }

    const imported = await importData(oldBackup)
    expect(imported.habits[0].versao_minima).toBe('')
    expect(imported.entries.find((e) => e.data === '2026-08-19')).toMatchObject({
      completo: true,
      minimo: false,
    })
    expect(imported.entries.find((e) => e.data === '2026-08-18')).toMatchObject({
      completo: false,
      minimo: false,
      nota: 'falhei',
    })

    const storedHabit = await db.habits.get('old-h')
    const storedEntries = await db.entries.where('habit_id').equals('old-h').toArray()
    expect(storedHabit.versao_minima).toBe('')
    expect(storedEntries.every((e) => e.minimo === false)).toBe(true)
    expect(isFullCompletion(storedEntries.find((e) => e.data === '2026-08-19'))).toBe(true)

    const exported = await exportData()
    expect(exported.version).toBe(2)
    expect(exported.habits[0]).toHaveProperty('versao_minima', '')
    expect(exported.entries.every((e) => 'minimo' in e)).toBe(true)
    expect(exported.entries.find((e) => e.data === '2026-08-19').minimo).toBe(false)
  })

  it('lê registos locais antigos sem migrar schema e exporta-os normalizados', async () => {
    expect(db.verno).toBe(6)
    await db.habits.add({
      id: 'raw-h',
      nome: 'Cru',
      icone: '🎯',
      cor: '#a78bfa',
      ordem: 0,
      tipo: 'binario',
      unidade: '',
      meta_atual: 1,
      passo: 1,
      frequencia: 'diaria',
      dias_sucesso_seguidos: 7,
      falhas_semana: 2,
      data_criacao: '2026-06-01T00:00:00.000Z',
      ativo: true,
      data_prazo: null,
    })
    await db.entries.add({
      id: 'raw-h|2026-08-19',
      habit_id: 'raw-h',
      data: '2026-08-19',
      valor: null,
      completo: true,
      nota: null,
    })
    await db.entries.add({
      id: 'raw-h|2026-08-20',
      habit_id: 'raw-h',
      data: '2026-08-20',
      valor: 1,
      completo: true,
      minimo: true,
      nota: null,
    })

    const exported = await exportData()
    const rawHabit = exported.habits.find((h) => h.id === 'raw-h')
    const oldEntry = exported.entries.find((e) => e.id === 'raw-h|2026-08-19')
    const minEntry = exported.entries.find((e) => e.id === 'raw-h|2026-08-20')
    expect(rawHabit.versao_minima).toBe('')
    expect(oldEntry).toMatchObject({ completo: true, minimo: false })
    expect(minEntry).toMatchObject({ completo: true, minimo: true })
    expect(isFullCompletion(oldEntry)).toBe(true)
    expect(isMinimumEntry(minEntry)).toBe(true)
  })

  it('createHabit guarda versão mínima e export/import preserva-a com o estado mínimo', async () => {
    const h = await createHabit({
      nome: 'Ler',
      icone: '📖',
      cor: '#a78bfa',
      tipo: 'binario',
      meta_atual: 1,
      unidade: '',
      frequencia: 'diaria',
      passo: 1,
      dias_sucesso_seguidos: 7,
      falhas_semana: 2,
      data_prazo: null,
      versao_minima: '  1 página  ',
    })
    expect(h.versao_minima).toBe('1 página')
    await upsertEntry(h, '2026-08-20', { completo: true, minimo: true })
    const exported = await exportData()
    expect(exported.habits.find((x) => x.id === h.id).versao_minima).toBe('1 página')
    expect(exported.entries.find((e) => e.habit_id === h.id)).toMatchObject({
      completo: true,
      minimo: true,
    })

    await clearDatabase()
    await importData(exported)
    const storedEntry = await db.entries.where('habit_id').equals(h.id).first()
    expect(storedEntry).toMatchObject({ completo: true, minimo: true })
    expect((await db.habits.get(h.id)).versao_minima).toBe('1 página')
  })
})

describe('store — três estados e transições', () => {
  beforeEach(clearDatabase)

  it('binário: mínimo → completo → mínimo → desmarcar', async () => {
    const h = await useStore.getState().addHabit({
      nome: 'Ler',
      icone: '📖',
      cor: '#a78bfa',
      tipo: 'binario',
      meta_atual: 1,
      unidade: '',
      frequencia: 'diaria',
      passo: 1,
      dias_sucesso_seguidos: 7,
      falhas_semana: 2,
      data_prazo: null,
      versao_minima: '1 página',
    })
    const t = todayKey()
    const getEntry = () => useStore.getState().entries[h.id]?.[t]

    await useStore.getState().toggleMinimumToday(h.id)
    expect(getEntry()).toMatchObject({ completo: true, minimo: true })
    expect(habitState(h, getEntry(), [], t)).toBe(STATES.MINIMUM)

    await useStore.getState().toggleToday(h.id)
    expect(getEntry()).toMatchObject({ completo: true, minimo: false })
    expect(isFullCompletion(getEntry())).toBe(true)

    await useStore.getState().toggleMinimumToday(h.id)
    expect(getEntry()).toMatchObject({ completo: true, minimo: true })

    await useStore.getState().toggleMinimumToday(h.id)
    expect(getEntry()).toBeUndefined()
  })

  it('quantidade: mínimo não altera o valor; completo atualiza a meta; desmarcar limpa o mínimo', async () => {
    const h = await useStore.getState().addHabit({
      nome: 'Água',
      icone: '💧',
      cor: '#38bdf8',
      tipo: 'quantidade',
      meta_atual: 20,
      unidade: 'ml',
      frequencia: 'diaria',
      passo: 5,
      dias_sucesso_seguidos: 7,
      falhas_semana: 2,
      data_prazo: null,
      versao_minima: '1 copo',
    })
    const t = todayKey()
    const getEntry = () => useStore.getState().entries[h.id]?.[t]

    await useStore.getState().setValue(h.id, t, 10)
    expect(getEntry()).toMatchObject({ valor: 10, completo: false, minimo: false })

    await useStore.getState().toggleMinimumToday(h.id)
    expect(getEntry()).toMatchObject({ valor: 10, completo: true, minimo: true })
    expect(dayProgress(h, getEntry())).toBe(50)

    await useStore.getState().toggleToday(h.id)
    expect(getEntry()).toMatchObject({ valor: 20, completo: true, minimo: false })
    expect(dayProgress(h, getEntry())).toBe(100)

    await useStore.getState().toggleMinimumToday(h.id)
    expect(getEntry()).toMatchObject({ valor: 20, completo: true, minimo: true })
    await useStore.getState().setNote(h.id, t, 'mínimo com nota')
    await useStore.getState().toggleMinimumToday(h.id)
    expect(getEntry()).toMatchObject({
      valor: 0,
      completo: false,
      minimo: false,
      nota: 'mínimo com nota',
    })
  })

  it('sem versão mínima, toggleMinimumToday não cria registo', async () => {
    const h = await useStore.getState().addHabit({
      nome: 'Sem mínimo',
      icone: '🎯',
      cor: '#a78bfa',
      tipo: 'binario',
      meta_atual: 1,
      unidade: '',
      frequencia: 'diaria',
      passo: 1,
      dias_sucesso_seguidos: 7,
      falhas_semana: 2,
      data_prazo: null,
    })
    await useStore.getState().toggleMinimumToday(h.id)
    expect(useStore.getState().entries[h.id]).toBeUndefined()
  })

  it('mínimos mantêm a sequência atual mas não disparam marcos de 7 dias', async () => {
    const t = todayKey()
    const h = habit({ id: 'h1', data_criacao: '2026-01-01T00:00:00.000Z' })
    const base = {}
    for (let i = 6; i >= 1; i--) base[addDays(t, -i)] = full(addDays(t, -i))
    useStore.setState({ habits: [h], entries: { h1: base }, toasts: [], adjustments: [], pendingDeload: null })

    // 6 completos + hoje mínimo + completo no mesmo dia? Marca mínimo hoje: não celebra.
    await useStore.getState().toggleMinimumToday('h1')
    expect(useStore.getState().toasts.some((toast) => toast.kind === 'milestone')).toBe(false)

    // Trocar hoje para completo fecha 7 completos consecutivos → celebra marco 7.
    await useStore.getState().toggleToday('h1')
    expect(useStore.getState().toasts.some((toast) => toast.kind === 'milestone' && toast.streak === 7)).toBe(true)
  })

  it('sequência atual com mínimo não vale como marco de 7 completos', async () => {
    const t = todayKey()
    const h = habit({ id: 'h1', data_criacao: '2026-01-01T00:00:00.000Z' })
    const base = {}
    for (let i = 6; i >= 2; i--) base[addDays(t, -i)] = full(addDays(t, -i)) // 5 completos
    base[addDays(t, -1)] = min(addDays(t, -1)) // mínimo
    useStore.setState({ habits: [h], entries: { h1: base }, toasts: [], adjustments: [], pendingDeload: null })

    await useStore.getState().toggleToday('h1') // streak atual 7, mas completos consecutivos = 1
    const streaks = computeStreaks(h, useStore.getState().entries.h1, t)
    expect(streaks.current).toBe(7)
    expect(streaks.best).toBe(7)
    expect(consecutiveFullSuccessDays(h, useStore.getState().entries.h1, t)).toBe(1)
    expect(useStore.getState().toasts.some((toast) => toast.kind === 'milestone')).toBe(false)
  })
})

describe('UI — botão Mín. e texto da versão', () => {
  it('HabitRow mostra botão Mín., estado mínimo e texto da versão', () => {
    const h = habit()
    const render = (lang) =>
      renderToString(
        React.createElement(
          ForceLang,
          { lang },
          React.createElement(HabitRow, {
            habit: h,
            entry: min(TODAY),
            state: STATES.MINIMUM,
            onOpen() {},
            onToggle() {},
            onMinimum() {},
          }),
        ),
      )
    const pt = render('pt')
    expect(pt).toContain('Mín.')
    expect(pt).toContain('Mín.: 1 página')
    expect(pt).toContain('Mínimo')
    expect(pt).toContain('aria-pressed="true"')
    const en = render('en')
    expect(en).toContain('Min.')
    expect(en).toContain('Min.: 1 página')
    expect(en).toContain('Minimum')
  })

  it('HabitRow sem versão mínima não mostra botão Mín.', () => {
    const h = habit({ versao_minima: '' })
    const html = renderToString(
      React.createElement(
        ForceLang,
        { lang: 'pt' },
        React.createElement(HabitRow, {
          habit: h,
          entry: null,
          state: STATES.NOT_STARTED,
          onOpen() {},
          onToggle() {},
          onMinimum() {},
        }),
      ),
    )
    expect(html).not.toContain('Mín.')
    expect(html).not.toContain('Mín.:')
  })
})
