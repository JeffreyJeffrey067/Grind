import { beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'
import { renderToString } from 'react-dom/server'
import React from 'react'

import { db } from '../src/db/db.js'
import { useStore } from '../src/store/useStore.js'
import HabitRow from '../src/components/HabitRow.jsx'
import { todayKey } from '../src/logic/dates.js'

const habitInput = (over = {}) => ({
  nome: 'Pagar a fatura',
  icone: '📝',
  cor: '#a78bfa',
  tipo: 'onetime',
  meta_atual: 1,
  unidade: '',
  passo: 1,
  frequencia: null,
  dias_sucesso_seguidos: 7,
  falhas_semana: 2,
  categoria: 'GERAL',
  goal_id: null,
  data_prazo: todayKey(),
  ...over,
})

async function clearDatabase() {
  await Promise.all(db.tables.map((table) => table.clear()))
  const initial = useStore.getInitialState()
  initial.habits.length = 0
  initial.adjustments.length = 0
  initial.goals.length = 0
  initial.milestones.length = 0
  for (const key of Object.keys(initial.entries)) delete initial.entries[key]
  initial.today = todayKey()
  useStore.setState({
    habits: initial.habits,
    entries: initial.entries,
    adjustments: initial.adjustments,
    goals: initial.goals,
    milestones: initial.milestones,
    today: initial.today,
    loading: false,
  })
}

describe('regressão — hábito pontual na Dashboard', () => {
  beforeEach(clearDatabase)

  it('cria com frequencia null e renderiza HabitRow sem crash', async () => {
    const habit = await useStore.getState().addHabit(habitInput())

    expect(habit.frequencia).toBeNull()
    expect(() =>
      renderToString(
        React.createElement(HabitRow, {
          habit,
          entry: undefined,
          pct: 0,
          state: 'pending',
          onOpen() {},
          onToggle() {},
        }),
      ),
    ).not.toThrow()
  })

  it('completa um hábito pontual através do store sem crashar o fluxo', async () => {
    const habit = await useStore.getState().addHabit(habitInput())

    await useStore.getState().toggleToday(habit.id)

    const entry = useStore.getState().entries[habit.id][todayKey()]
    expect(entry.completo).toBe(true)
    expect(() =>
      renderToString(
        React.createElement(HabitRow, {
          habit,
          entry,
          pct: 100,
          state: 'met',
          onOpen() {},
          onToggle() {},
        }),
      ),
    ).not.toThrow()
  })
})
