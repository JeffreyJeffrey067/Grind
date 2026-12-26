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
  useSpring: () => ({ jump() {}, set() {} }),
  useMotionValueEvent: () => {},
}))

vi.mock('../src/i18n/index.js', () => ({
  useT: () => ({
    t: (key, ...args) =>
      ({
        'detail.goal': 'Goal',
        'detail.done': 'done',
        'detail.pending': 'Pending',
      })[key] || (args.length ? `${key}:${args.join(',')}` : key),
    tList: (key) =>
      key === 'weekdays'
        ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
        : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  }),
}))

const habit = {
  id: 'h1',
  nome: 'Correr',
  icone: '🏃',
  cor: '#a78bfa',
  tipo: 'binario',
  unidade: '',
  meta_atual: 1,
  passo: 1,
  frequencia: 'diaria',
  dias_sucesso_seguidos: 7,
  falhas_semana: 2,
  data_criacao: '2026-12-01T00:00:00.000Z',
  ativo: true,
  data_prazo: null,
}

let entries = {}

vi.mock('../src/store/useStore.js', () => ({
  useStore: (selector) =>
    selector({
      habits: [habit],
      entries,
      adjustments: [],
      today: '2026-12-26',
      setValue() {},
      toggleToday() {},
      setNote() {},
    }),
}))

import HabitDetail from '../src/pages/HabitDetail.jsx'

describe('HabitDetail — estado de hábito binário', () => {
  it('não mostra "Goal done" num hábito binário por cumprir', () => {
    entries = {}
    const html = renderToString(React.createElement(HabitDetail, { habitId: 'h1', onClose() {}, onEdit() {} }))
    expect(html).not.toContain('Goal done')
    expect(html).toContain('Pending')
  })
})
