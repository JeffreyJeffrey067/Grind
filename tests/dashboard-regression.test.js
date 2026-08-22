import { describe, expect, it, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
import React from 'react'
import { create } from 'zustand'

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
  MotionConfig: ({ children }) => children,
  useReducedMotion: () => false,
  useSpring: () => ({ jump() {}, set() {} }),
  useMotionValueEvent: () => {},
}))

vi.mock('../src/store/auth.js', () => ({
  useAuth: (selector) => selector({ preferences: null }),
}))

vi.mock('../src/store/settings.js', () => ({
  useSettings: (selector) => selector({ reminderTime: '20:00' }),
}))

vi.mock('../src/db/db.js', () => ({
  CATEGORIAS: ['BODY', 'MONEY', 'HEALTH', 'MIND', 'GERAL'],
}))

vi.mock('../src/components/InstallGuide.jsx', () => ({ default: () => null }))
vi.mock('../src/logic/pwa.js', () => ({
  isStandalone: () => false,
  detectPlatform: () => 'desktop',
  getInstallPromptDismissed: () => true,
  setInstallPromptDismissed: () => {},
}))

const { seed } = vi.hoisted(() => ({
  seed: {
    habits: [],
    entries: {},
    adjustments: [],
    goals: [],
    milestones: [],
    today: '2026-08-17',
    toggleToday: vi.fn(),
  },
}))
const today = seed.today

vi.mock('../src/store/useStore.js', () => {
  const store = create(() => seed)
  return { useStore: store }
})

import Dashboard from '../src/pages/Dashboard.jsx'
import { useStore } from '../src/store/useStore.js'

const recurring = {
  id: 'h-recurring',
  nome: 'Treino',
  icone: '💪',
  tipo: 'binario',
  unidade: '',
  meta_atual: 1,
  passo: 1,
  frequencia: 'diaria',
  categoria: 'BODY',
  ativo: true,
  data_criacao: '2026-08-01T00:00:00.000Z',
  data_prazo: null,
}

const oneTime = {
  id: 'h-onetime',
  nome: 'Pagar a fatura',
  icone: '📝',
  tipo: 'onetime',
  unidade: '',
  meta_atual: 1,
  passo: 1,
  frequencia: null,
  categoria: 'GERAL',
  ativo: true,
  data_criacao: '2026-08-01T00:00:00.000Z',
  data_prazo: today,
}

function renderDashboard(habits, entries = {}) {
  seed.habits = habits
  seed.entries = entries
  useStore.setState(seed)
  return renderToString(
    React.createElement(Dashboard, {
      onOpenHabit() {},
      onOpenGoal() {},
      onAddGoal() {},
    }),
  )
}

describe('regressão — Dashboard com hábitos pontuais', () => {
  it('renderiza pontual e recorrente juntos sem crash', () => {
    expect(() => renderDashboard([oneTime, recurring])).not.toThrow()
    const html = renderDashboard([oneTime, recurring])
    expect(html).toContain('Pagar a fatura')
    expect(html).toContain('Treino')
  })

  it('continua a renderizar o pontual depois de completado', () => {
    const html = renderDashboard([oneTime], {
      [oneTime.id]: { [today]: { completo: true, valor: null } },
    })
    expect(html).toContain('Pagar a fatura')
    expect(html).not.toContain('null.length')
  })
})
