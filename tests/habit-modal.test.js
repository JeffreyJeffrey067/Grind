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

import HabitModal from '../src/components/HabitModal.jsx'

const habit = {
  id: 'h1',
  nome: 'Treino',
  icone: '💪',
  cor: '#a78bfa',
  categoria: 'Geral',
  tipo: 'quantidade',
  unidade: 'reps',
  meta_atual: 10,
  passo: 2,
  frequencia: 'diaria',
  dias_sucesso_seguidos: 7,
  falhas_semana: 2,
  goal_id: null,
  data_prazo: '2026-08-20',
}

describe('HabitModal — edição', () => {
  it('renderiza um botão de guardar claro em modo edição', () => {
    const html = renderToString(
      React.createElement(HabitModal, { open: true, onClose() {}, onSubmit() {}, initial: habit }),
    )
    expect(html).toMatch(/Save changes|Guardar alterações/)
  })

  it('preenche o formulário com os valores do hábito em edição', () => {
    const html = renderToString(
      React.createElement(HabitModal, { open: true, onClose() {}, onSubmit() {}, initial: habit }),
    )
    expect(html).toContain('Treino')
    expect(html).toContain('reps')
    expect(html).toContain('10')
  })
})