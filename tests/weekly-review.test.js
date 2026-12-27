import { beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import React from 'react'
import { renderToString } from 'react-dom/server'
import { db, entryKey, getAllEntries, getAllHabits } from '../src/db/db.js'
import { weeklyReview } from '../src/logic/weeklyReview.js'
import WeeklyReview from '../src/components/WeeklyReview.jsx'
import { ForceLang } from '../src/i18n/index.js'

const TODAY = '2026-08-20' // quinta
// Janela: 7 dias completos até ontem (13 a 19) e os 7 anteriores (6 a 12).
const LAST7 = ['2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16', '2026-08-17', '2026-08-18', '2026-08-19']
const PREV7 = ['2026-08-06', '2026-08-07', '2026-08-08', '2026-08-09', '2026-08-10', '2026-08-11', '2026-08-12']

const habit = (over = {}) => ({
  id: 'h1',
  nome: 'Ler',
  icone: '📖',
  tipo: 'binario',
  meta_atual: 1,
  frequencia: 'diaria',
  data_criacao: '2026-08-01T00:00:00.000Z',
  ativo: true,
  ...over,
})

const full = (d) => ({ data: d, completo: true, minimo: false, valor: 1 })
const min = (d) => ({ data: d, completo: true, minimo: true, valor: 1 })
const fullOn = (dates) => Object.fromEntries(dates.map((d) => [d, full(d)]))
const minOn = (dates) => Object.fromEntries(dates.map((d) => [d, min(d)]))

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('weeklyReview — janela de 7 dias completos até ontem', () => {
  it('usa 13 a 19 (sem hoje) e compara com 6 a 12', () => {
    const r = weeklyReview([habit()], {}, TODAY)
    expect(r.start).toBe('2026-08-13')
    expect(r.end).toBe('2026-08-19')
  })

  it('ignora registos de hoje no score e nos dias cumpridos', () => {
    const h = habit()
    const entries = {
      h1: { ...fullOn(LAST7), '2026-08-20': full('2026-08-20') },
    }
    const r = weeklyReview([h], entries, TODAY)
    expect(r.avgScore).toBe(100)
    expect(r.habits[0]).toMatchObject({ done: 7, required: 7, pct: 100 })
  })
})

describe('weeklyReview — score médio e comparação com a semana anterior', () => {
  it('calcula o score médio dos últimos 7 dias com mínimo = 50%', () => {
    const h = habit()
    const entries = {
      h1: { ...fullOn(LAST7.filter((d) => d !== '2026-08-16')), ...minOn(['2026-08-16']) },
    }
    const r = weeklyReview([h], entries, TODAY)
    // 6 dias a 100 + 1 dia mínimo a 50 = 650 / 7 = 92.86 → 93
    expect(r.avgScore).toBe(93)
    expect(r.prevAvgScore).toBe(0)
    expect(r.delta).toBe(93)
  })

  it('compara com os 7 dias anteriores', () => {
    const h = habit()
    const entries = {
      h1: { ...fullOn(LAST7), ...fullOn(PREV7.slice(0, 4)) },
    }
    const r = weeklyReview([h], entries, TODAY)
    expect(r.avgScore).toBe(100)
    expect(r.prevAvgScore).toBe(57) // 400 / 7
    expect(r.delta).toBe(43)
  })

  it('semana anterior sem dados: não há diferença', () => {
    const h = habit({ data_criacao: '2026-08-17T09:00:00.000Z' })
    const r = weeklyReview([h], { h1: fullOn(['2026-08-17', '2026-08-18', '2026-08-19']) }, TODAY)
    expect(r.prevAvgScore).toBeNull()
    expect(r.delta).toBeNull()
  })
})

describe('weeklyReview — dias anteriores à criação não contam', () => {
  it('ignora dias antes da criação no score, nos dias cumpridos e na semana anterior', () => {
    const h = habit({ data_criacao: '2026-08-17T09:00:00.000Z' })
    // Registos antigos antes da criação também não podem contar.
    const entries = { h1: fullOn(LAST7) }
    const r = weeklyReview([h], entries, TODAY)
    expect(r.avgScore).toBe(100)
    expect(r.prevAvgScore).toBeNull()
    expect(r.delta).toBeNull()
    const row = r.habits.find((x) => x.habit.id === 'h1')
    expect(row.done).toBe(3)
    expect(row.required).toBe(3)
    expect(row.pct).toBe(100)
  })
})

describe('weeklyReview — melhor/pior hábito e dias cumpridos por hábito', () => {
  const h1 = habit({ id: 'h1', nome: 'Treino', icone: '💪' })
  const h2 = habit({ id: 'h2', nome: 'Ler', icone: '📖' })
  const h3 = habit({ id: 'h3', nome: 'Água', icone: '💧', frequencia: [1] }) // segundas (17)

  const build = (habits = [h1, h2, h3], entries = {
    h1: fullOn(LAST7),
    h2: { '2026-08-13': full('2026-08-13'), '2026-08-14': min('2026-08-14') },
  }) => weeklyReview(habits, entries, TODAY)

  it('conta dias programados, ignorando dias não programados', () => {
    const r = build()
    const byId = Object.fromEntries(r.habits.map((x) => [x.habit.id, x]))
    expect(byId.h1).toMatchObject({ done: 7, required: 7, pct: 100 })
    expect(byId.h2).toMatchObject({ done: 2, required: 7, pct: 29 })
    expect(byId.h3).toMatchObject({ done: 0, required: 1, pct: 0 }) // só segunda 17
  })

  it('melhor/pior só entre hábitos com pelo menos 3 dias possíveis', () => {
    const r = build()
    // h3 só tem 1 dia possível, por isso não pode ser o pior mesmo com 0%.
    expect(r.best.habit.id).toBe('h1')
    expect(r.worst.habit.id).toBe('h2')
  })

  it('com 0 hábitos elegíveis não mostra melhor/pior', () => {
    const r = build([h3], { h3: fullOn(['2026-08-17']) })
    expect(r.best).toBeNull()
    expect(r.worst).toBeNull()
  })

  it('com 1 hábito elegível não mostra melhor/pior', () => {
    const r = build([h1, h3], { h1: fullOn(LAST7) })
    expect(r.best).toBeNull()
    expect(r.worst).toBeNull()
  })

  it('com 2 hábitos elegíveis mostra melhor e pior', () => {
    const r = build([h1, h2], build().habits ? {
      h1: fullOn(LAST7),
      h2: fullOn(['2026-08-13']),
    } : {})
    expect(r.best.habit.id).toBe('h1')
    expect(r.worst.habit.id).toBe('h2')
  })

  it('hábitos inativos são excluídos', () => {
    const inactive = habit({ id: 'h4', ativo: false })
    const r = weeklyReview([inactive], {}, TODAY)
    expect(r.habits).toHaveLength(0)
    expect(r.best).toBeNull()
    expect(r.worst).toBeNull()
    expect(r.avgScore).toBe(0)
  })
})

describe('weeklyReview — lê os dados do Dexie', () => {
  it('calcula a revisão a partir dos registos guardados na base de dados', async () => {
    const h = habit({ nome: 'Correr', icone: '🏃', data_criacao: '2026-08-18T00:00:00.000Z' })
    await db.habits.add(h)
    const dates = ['2026-08-18', '2026-08-19']
    await db.entries.bulkAdd([
      ...dates.map((d) => ({
        id: entryKey(h.id, d),
        habit_id: h.id,
        data: d,
        valor: 1,
        completo: true,
        minimo: d === '2026-08-19',
        nota: null,
      })),
      {
        id: entryKey(h.id, '2026-08-20'),
        habit_id: h.id,
        data: '2026-08-20',
        valor: 1,
        completo: true,
        minimo: false,
        nota: null,
      },
    ])
    const habits = await getAllHabits()
    const rawEntries = await getAllEntries()
    const entries = {}
    for (const e of rawEntries) {
      if (!entries[e.habit_id]) entries[e.habit_id] = {}
      entries[e.habit_id][e.data] = e
    }
    const r = weeklyReview(habits, entries, TODAY)
    // Só 18 e 19 contam: 100 + 50 = 150 / 2 = 75. Hoje (20) fica de fora.
    expect(r.avgScore).toBe(75)
    expect(r.prevAvgScore).toBeNull()
    expect(r.habits[0]).toMatchObject({ done: 2, required: 2, pct: 100 })
    expect(r.best).toBeNull()
    expect(r.worst).toBeNull()
  })
})

describe('WeeklyReview — UI em PT e EN', () => {
  const h1 = habit({ id: 'h1', nome: 'Treino', icone: '💪' })
  const h2 = habit({ id: 'h2', nome: 'Ler', icone: '📖' })
  const h3 = habit({ id: 'h3', nome: 'Água', icone: '💧', frequencia: [1] })

  const render = (lang, habits, entries) =>
    renderToString(
      React.createElement(
        ForceLang,
        { lang },
        React.createElement(WeeklyReview, { habits, entries, today: TODAY }),
      ),
    )

  it('mostra a revisão em português', () => {
    const html = render('pt', [h1, h2], {
      h1: fullOn(LAST7),
      h2: fullOn(['2026-08-13', '2026-08-14']),
    })
    expect(html).toContain('Revisão semanal')
    expect(html).toContain('Score médio · 7 dias')
    expect(html).toContain('Melhor hábito')
    expect(html).toContain('Pior hábito')
    expect(html).toContain('Dias cumpridos')
    expect(html).toContain('Treino')
    expect(html).toContain('Ler')
    expect(html).toContain('7/7 dias')
    expect(html).toContain('2/7 dias')
    expect(html).toContain('64%')
  })

  it('mostra a revisão em inglês', () => {
    const html = render('en', [h1, h2], {
      h1: fullOn(LAST7),
      h2: fullOn(['2026-08-13', '2026-08-14']),
    })
    expect(html).toContain('Weekly review')
    expect(html).toContain('Average score · 7 days')
    expect(html).toContain('Best habit')
    expect(html).toContain('Worst habit')
    expect(html).toContain('Days completed')
    expect(html).toContain('7/7 days')
    expect(html).toContain('2/7 days')
  })

  it('sem semana anterior não mostra a diferença', () => {
    const createdThisWeek = [
      habit({ id: 'h1', nome: 'Treino', icone: '💪', data_criacao: '2026-08-17T00:00:00.000Z' }),
      habit({ id: 'h2', nome: 'Ler', icone: '📖', data_criacao: '2026-08-17T00:00:00.000Z' }),
    ]
    const html = render('pt', createdThisWeek, {
      h1: fullOn(['2026-08-17', '2026-08-18', '2026-08-19']),
      h2: fullOn(['2026-08-17', '2026-08-18', '2026-08-19']),
    })
    expect(html).toContain('100%')
    expect(html).not.toContain('vs semana anterior')
    expect(html).not.toContain('Sem semana anterior')
  })

  it('com 1 hábito elegível não mostra melhor/pior', () => {
    const htmlPt = render('pt', [h1, h3], { h1: fullOn(LAST7) })
    expect(htmlPt).not.toContain('Melhor hábito')
    expect(htmlPt).not.toContain('Pior hábito')
    const htmlEn = render('en', [h1, h3], { h1: fullOn(LAST7) })
    expect(htmlEn).not.toContain('Best habit')
    expect(htmlEn).not.toContain('Worst habit')
  })
})
