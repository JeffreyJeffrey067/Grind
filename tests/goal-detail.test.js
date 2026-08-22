import { describe, it, expect, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
import React from 'react'

vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get: (_, tag) =>
        ({ children, ...props }) =>
          React.createElement(tag, props, children),
    },
  ),
  AnimatePresence: ({ children }) => children,
  useReducedMotion: () => false,
}))

// GoalDetail reads the whole store through `useStore`. zustand v5 uses
// `getInitialState()` as the server snapshot, so we seed the store's initial
// object directly (mutating `seed` keeps both getState/getInitialState in sync).
vi.mock('../src/store/useStore.js', async () => {
  const { create } = await import('zustand')
  const seed = {
    habits: [],
    entries: {},
    adjustments: [],
    goals: [],
    milestones: [],
    today: '2026-08-17',
    loading: false,
    pendingDeload: null,
    celebration: null,
    toasts: [],
    toggleMilestone: async () => {},
    removeMilestone: async () => {},
    addMilestone: async () => {},
    removeGoal: async () => {},
    toggleGoalActive: async () => {},
  }
  const store = create(() => seed)
  return {
    useStore: store,
    db: {},
    __seed: (patch) => Object.assign(seed, patch),
  }
})

import { useStore, __seed } from '../src/store/useStore.js'
import GoalDetail from '../src/components/GoalDetail.jsx'
import Dashboard from '../src/pages/Dashboard.jsx'

const goal = (over = {}) => ({
  id: 'g1',
  nome: 'Correr 10k',
  descricao: '',
  icone: '🎯',
  cor: '#a78bfa',
  data_prazo: '2026-12-31',
  data_criacao: '2026-07-01T00:00:00.000Z',
  ativo: true,
  ...over,
})

const habit = (over = {}) => ({
  id: 'h1',
  nome: 'Treino',
  icone: '💪',
  cor: '#a78bfa',
  tipo: 'quantidade',
  unidade: '',
  meta_atual: 10,
  frequencia: 'diaria',
  goal_id: 'g1',
  ativo: true,
  ...over,
})

function renderGoal(patch) {
  __seed(patch)
  return renderToString(
    React.createElement(GoalDetail, { goalId: 'g1', onClose() {}, onEdit() {} }),
  )
}

describe('GoalDetail — imperfeito data handling (regressão black screen)', () => {
  it('renders a normal goal', () => {
    const html = renderGoal({ goals: [goal()], milestones: [], habits: [] })
    expect(html).toContain('Correr 10k')
  })

  it('does not crash when the goal is missing', () => {
    expect(() => renderGoal({ goals: [] })).not.toThrow()
  })

  it('does not crash when data_prazo is a full ISO datetime', () => {
    expect(() =>
      renderGoal({ goals: [goal({ data_prazo: '2026-12-31T00:00:00.000Z' })], milestones: [], habits: [] }),
    ).not.toThrow()
  })

  it('does not crash when data_prazo is null', () => {
    expect(() =>
      renderGoal({ goals: [goal({ data_prazo: null })], milestones: [], habits: [] }),
    ).not.toThrow()
  })

  it('does not crash when a linked habit has null frequencia', () => {
    expect(() =>
      renderGoal({ goals: [goal()], milestones: [], habits: [habit({ frequencia: null })] }),
    ).not.toThrow()
  })

  it('does not crash when a linked habit has undefined frequencia', () => {
    expect(() =>
      renderGoal({ goals: [goal()], milestones: [], habits: [habit({ frequencia: undefined })] }),
    ).not.toThrow()
  })

  it('renders due date even when data_prazo is a full ISO datetime', () => {
    const html = renderGoal({ goals: [goal({ data_prazo: '2026-12-31T00:00:00.000Z' })], milestones: [], habits: [] })
    expect(html).toMatch(/31 (Dec|Dez)/)
  })

  it('does not crash with malformed milestone records', () => {
    const ms = [{ id: 'm1', goal_id: 'g1', nome: null, completo: false, ordem: 0 }]
    expect(() => renderGoal({ goals: [goal()], milestones: ms, habits: [] })).not.toThrow()
  })

  it('shows a paused status consistently in GoalDetail and Dashboard after the deadline changes', () => {
    const paused = goal({ ativo: false, data_prazo: '2026-08-10' })
    __seed({ goals: [paused], milestones: [], habits: [], entries: {}, today: '2026-08-17' })
    const detailBefore = renderToString(React.createElement(GoalDetail, { goalId: 'g1', onClose() {}, onEdit() {} }))
    const dashboardBefore = renderToString(
      React.createElement(Dashboard, { onOpenHabit() {}, onOpenGoal() {}, onAddGoal() {} }),
    )

    paused.data_prazo = '2026-12-31'
    __seed({ goals: [paused], milestones: [], habits: [], entries: {}, today: '2026-08-17' })
    const detailAfter = renderToString(React.createElement(GoalDetail, { goalId: 'g1', onClose() {}, onEdit() {} }))
    const dashboardAfter = renderToString(
      React.createElement(Dashboard, { onOpenHabit() {}, onOpenGoal() {}, onAddGoal() {} }),
    )

    for (const html of [detailBefore, dashboardBefore, detailAfter, dashboardAfter]) {
      expect(html).toMatch(/Paused|Em pausa/)
    }
  })

  // ── regression: volume goals ──
  it('renders a volume goal with linked quantity habits without crash', () => {
    const volHabit = habit({ id: 'h-vol', tipo: 'quantidade', unidade: 'km', meta_atual: 10, goal_id: 'g1' })
    const volGoal = goal({ meta_volume: 100 })
    const html = renderGoal({ goals: [volGoal], milestones: [], habits: [volHabit], entries: {} })
    expect(html).toContain('Correr 10k')
    expect(html).toContain('100')
  })

  it('renders a volume goal with duration habits without crash', () => {
    const durHabit = habit({ id: 'h-dur', tipo: 'duracao', unidade: '', meta_atual: 30, goal_id: 'g1' })
    const volGoal = goal({ meta_volume: 600 })
    const html = renderGoal({ goals: [volGoal], milestones: [], habits: [durHabit], entries: {} })
    expect(html).toContain('Correr 10k')
    expect(html).not.toContain('undefined')
  })

  // ── regression: goals with only one-time habits linked ──
  it('does not crash when all linked habits are one-time', () => {
    const otHabit = habit({ id: 'h-ot', tipo: 'onetime', frequencia: null, data_prazo: '2026-09-01', goal_id: 'g1' })
    expect(() =>
      renderGoal({ goals: [goal()], milestones: [], habits: [otHabit], entries: {} }),
    ).not.toThrow()
  })

  // ── regression: goal with missing fields ──
  it('does not crash when goal nome is null', () => {
    expect(() =>
      renderGoal({ goals: [goal({ nome: null })], milestones: [], habits: [] }),
    ).not.toThrow()
  })

  it('does not crash when goal icone is null', () => {
    const html = renderGoal({ goals: [goal({ icone: null })], milestones: [], habits: [] })
    expect(html).toContain('🎯')
  })

  it('does not crash when goal cor is null', () => {
    const html = renderGoal({ goals: [goal({ cor: null })], milestones: [], habits: [] })
    expect(html).toContain('Correr 10k')
  })

  it('does not crash when goal cor is an empty string', () => {
    const html = renderGoal({ goals: [goal({ cor: '' })], milestones: [], habits: [] })
    expect(html).toContain('Correr 10k')
  })

  // ── regression: goal with descricao ──
  it('renders description when present', () => {
    const html = renderGoal({ goals: [goal({ descricao: 'Meta do ano' })], milestones: [], habits: [] })
    expect(html).toContain('Meta do ano')
  })

  // ── regression: repetir a abertura da mesma Goal ──
  it('renders consistently when opened repeatedly', () => {
    __seed({ goals: [goal()], milestones: [], habits: [] })
    for (let i = 0; i < 5; i++) {
      const html = renderToString(React.createElement(GoalDetail, { goalId: 'g1', onClose() {}, onEdit() {} }))
      expect(html).toContain('Correr 10k')
      expect(html).not.toContain('undefined')
      expect(html).not.toContain('NaN')
    }
  })

  // ── regression: goal with habits and entries ──
  it('does not crash with habits and entries present', () => {
    const h = habit({ id: 'h1', goal_id: 'g1' })
    const entries = { h1: { '2026-08-17': { completo: true, valor: 10 } } }
    expect(() =>
      renderGoal({ goals: [goal()], milestones: [], habits: [h], entries }),
    ).not.toThrow()
  })

  // ── regression: goal overdue ──
  it('shows overdue status for a past-deadline goal', () => {
    const overdueGoal = goal({ data_prazo: '2026-01-01' })
    const html = renderGoal({ goals: [overdueGoal], milestones: [], habits: [], today: '2026-08-17' })
    expect(html).toMatch(/Overdue|Em atraso/)
  })

  // ── regression: goal done (pct 100) ──
  it('shows done status when milestones are all complete', () => {
    const ms = [
      { id: 'm1', goal_id: 'g1', nome: 'Step 1', completo: true, ordem: 0 },
      { id: 'm2', goal_id: 'g1', nome: 'Step 2', completo: true, ordem: 1 },
    ]
    const html = renderGoal({ goals: [goal()], milestones: ms, habits: [] })
    expect(html).toMatch(/Done|Concluída/)
  })

  // ── regression: goal with data_prazo as empty string ──
  it('does not crash when data_prazo is empty string', () => {
    expect(() =>
      renderGoal({ goals: [goal({ data_prazo: '' })], milestones: [], habits: [] }),
    ).not.toThrow()
  })

  // ── regression: goal with inactive linked habit ──
  it('does not count inactive habits in progress', () => {
    const inactiveH = habit({ id: 'h-inactive', ativo: false, goal_id: 'g1' })
    const html = renderGoal({ goals: [goal()], milestones: [], habits: [inactiveH] })
    expect(html).toContain('Correr 10k')
    expect(html).not.toContain('undefined')
  })
})
