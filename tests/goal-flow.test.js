import { beforeEach, describe, expect, it } from 'vitest'
import 'fake-indexeddb/auto'

import { db } from '../src/db/db.js'
import { useStore } from '../src/store/useStore.js'
import { deleteGoalAndClose } from '../src/components/GoalDetail.jsx'
import { todayKey } from '../src/logic/dates.js'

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

const goalInput = { nome: 'Correr 10k', descricao: '', icone: '🎯', cor: '#a78bfa', data_prazo: '2026-12-31' }
const habitInput = {
  nome: 'Treino',
  icone: '💪',
  cor: '#a78bfa',
  tipo: 'quantidade',
  meta_atual: 10,
  unidade: 'km',
  passo: 1,
  frequencia: 'diaria',
  dias_sucesso_seguidos: 7,
  falhas_semana: 2,
  categoria: 'BODY',
  data_prazo: null,
}

describe('regressão — apagar Goal com detalhe aberto', () => {
  beforeEach(clearDatabase)

  it('remove Goal, milestones e associação e fecha o detalhe sem reload', async () => {
    const goal = await useStore.getState().addGoal(goalInput)
    const milestone = await useStore.getState().addMilestone(goal.id, 'Correr 5k')
    const habit = await useStore.getState().addHabit({ ...habitInput, goal_id: goal.id })
    let openGoalId = goal.id

    await deleteGoalAndClose(
      useStore.getState().removeGoal,
      () => {
        openGoalId = null
      },
      goal.id,
    )

    const state = useStore.getState()
    expect(openGoalId).toBeNull()
    expect(state.goals.some((item) => item.id === goal.id)).toBe(false)
    expect(state.milestones.some((item) => item.id === milestone.id)).toBe(false)
    expect(state.habits.find((item) => item.id === habit.id).goal_id).toBeNull()
  })

  it('também fecha uma Goal sem milestones ou hábitos ligados', async () => {
    const goal = await useStore.getState().addGoal(goalInput)
    let openGoalId = goal.id

    await deleteGoalAndClose(useStore.getState().removeGoal, () => {
      openGoalId = null
    }, goal.id)

    expect(openGoalId).toBeNull()
    expect(useStore.getState().goals).toHaveLength(0)
  })
})
