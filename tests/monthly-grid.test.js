import { describe, it, expect } from 'vitest'
import { renderToString } from 'react-dom/server'
import React from 'react'
import { monthCells, fromKey } from '../src/logic/dates.js'
import MonthlyGrid from '../src/components/MonthlyGrid.jsx'

describe('MonthlyGrid — 7 colunas, cada data no dia da semana certo', () => {
  it('26/12/2026 é sábado e aparece na coluna de sábado (índice 6)', () => {
    const cells = monthCells('2026-12-01')
    const idx = cells.findIndex((c) => c.date === '2026-12-26')
    expect(idx).toBeGreaterThanOrEqual(0)
    expect(fromKey('2026-12-26').getDay()).toBe(6)
    expect(idx % 7).toBe(6)
  })

  it('todas as células caem no dia da semana da sua coluna', () => {
    for (const key of ['2026-12-01', '2026-08-01', '2027-02-01']) {
      const cells = monthCells(key)
      cells.forEach((cell, i) => {
        expect(i % 7).toBe(fromKey(cell.date).getDay())
      })
    }
  })

  it('dezembro de 2026 começa no domingo 29 de novembro', () => {
    const cells = monthCells('2026-12-01')
    expect(cells[0].date).toBe('2026-11-29')
    expect(cells[0].inMonth).toBe(false)
    expect(fromKey(cells[0].date).getDay()).toBe(0)
    expect(cells.length % 7).toBe(0)
  })

  it('renderiza 7 colunas e 7 cabeçalhos de dia da semana', () => {
    const habit = { id: 'h', nome: 'H', meta_atual: 1, tipo: 'binario' }
    const html = renderToString(
      React.createElement(MonthlyGrid, {
        habit,
        entries: {},
        today: '2026-12-26',
        year: 2026,
        month: 11,
        selected: '2026-12-26',
        onSelect() {},
      }),
    )
    expect(html).toContain('grid-cols-7')
    const cells = monthCells('2026-12-01')
    expect(html.match(/aria-label="\d{4}-\d{2}-\d{2}/g) || []).toHaveLength(cells.length)
    expect(html).toContain('aria-label="2026-12-26"')
  })

  it('mostra o número num dia cumprido com cor de contraste (não escondido)', () => {
    const habit = { id: 'h', nome: 'H', meta_atual: 1, tipo: 'binario' }
    const html = renderToString(
      React.createElement(MonthlyGrid, {
        habit,
        entries: { '2026-12-26': { completo: true, valor: null } },
        today: '2026-12-27',
        year: 2026,
        month: 11,
        selected: '2026-12-27',
        onSelect() {},
      }),
    )
    const cell = html.match(/<button[^>]*aria-label="2026-12-26[^"]*"[\s\S]*?<\/button>/)?.[0] || ''
    expect(cell).toContain('>26<')
    expect(cell).not.toContain('hidden')
    expect(cell).toContain('rgb(var(--bg))')
  })
})
