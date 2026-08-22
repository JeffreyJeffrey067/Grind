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

// HabitModal imports db constants only; the real db module instantiates Dexie
// (IndexedDB), which is not available in the node test runner.
vi.mock('../src/db/db.js', () => ({
  HABIT_TYPES: [
    { value: 'binario' },
    { value: 'quantidade' },
    { value: 'duracao' },
    { value: 'onetime' },
  ],
  PALETTE: ['#a3e635'],
  ICONS: ['💪', '🏃'],
  CATEGORIAS: ['BODY', 'MONEY', 'HEALTH', 'MIND', 'GERAL'],
}))

import HabitModal from '../src/components/HabitModal.jsx'

const habit = (over = {}) => ({
  id: 'h1',
  nome: 'Treino',
  icone: '💪',
  cor: '#a78bfa',
  tipo: 'quantidade',
  meta_atual: 10,
  unidade: '',
  passo: 5,
  frequencia: 'diaria',
  categoria: 'BODY',
  dias_sucesso_seguidos: 7,
  falhas_semana: 2,
  goal_id: null,
  data_prazo: null,
  ...over,
})

function renderModal(initial) {
  return renderToString(
    React.createElement(HabitModal, {
      open: true,
      onClose() {},
      onSubmit() {},
      initial,
      goals: [],
    }),
  )
}

describe('HabitModal — editing imperfect habit records (regressão black screen)', () => {
  it('renders a normal edit form', () => {
    expect(() => renderModal(habit())).not.toThrow()
  })

  it('does not crash when a non-onetime habit has null frequencia', () => {
    expect(() => renderModal(habit({ frequencia: null }))).not.toThrow()
  })

  it('does not crash when a non-onetime habit has undefined frequencia', () => {
    expect(() => renderModal(habit({ frequencia: undefined }))).not.toThrow()
  })

  it('does not crash when categoria is a non-string', () => {
    expect(() => renderModal(habit({ categoria: 42 }))).not.toThrow()
  })

  it('does not crash when editing a onetime habit without data_prazo', () => {
    expect(() => renderModal(habit({ tipo: 'onetime', frequencia: null, data_prazo: null }))).not.toThrow()
  })
})