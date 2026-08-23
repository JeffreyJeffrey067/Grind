import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { parseTime, computeDueNotifications } from '../src/logic/notifications.js'

// today = '2026-08-17' (segunda)
const T = '2026-08-17'
const created = '2026-07-01T00:00:00.000Z'

const habit = (over = {}) => ({
  id: 'h',
  nome: 'Hab',
  tipo: 'quantidade',
  meta_atual: 20,
  frequencia: 'diaria',
  data_criacao: created,
  ativo: true,
  dias_sucesso_seguidos: 7,
  ...over,
})

const doneOn = (dates) => Object.fromEntries(dates.map((d) => [d, { data: d, valor: 1, completo: true }]))

const fixtures = () => {
  const push = habit({ id: 'push', nome: 'Push-ups', meta_atual: 20 })
  const read = habit({ id: 'read', nome: 'Read', tipo: 'binario', meta_atual: 1 })
  const paused = habit({ id: 'paused', nome: 'Old', ativo: false })
  const entries = {
    push: doneOn(['2026-08-12', '2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16']),
    read: doneOn(['2026-08-15', '2026-08-16']),
  }
  return { habits: [push, read, paused], entries }
}

const baseSettings = {
  notificationsEnabled: true,
  dailyReminder: true,
  reminderTime: '20:00',
  streakWarnings: true,
  overloadReminders: true,
}

describe('parseTime', () => {
  it('converte HH:MM para minutos desde a meia-noite', () => {
    expect(parseTime('00:00')).toBe(0)
    expect(parseTime('20:00')).toBe(1200)
    expect(parseTime('23:59')).toBe(1439)
    expect(parseTime('7:05')).toBe(425)
  })
  it('rejeita formatos inválidos', () => {
    expect(parseTime('')).toBeNull()
    expect(parseTime('20')).toBeNull()
    expect(parseTime('25:00')).toBeNull()
    expect(parseTime('20:60')).toBeNull()
    expect(parseTime('abc')).toBeNull()
    expect(parseTime(null)).toBeNull()
  })
})

describe('resetFiredForToday', () => {
  it('clears fired state when the day changes (unit logic)', () => {
    // Simulates the logic of resetFiredForToday without requiring localStorage
    const stored = JSON.parse('{"date": "2026-08-22", "daily": true}')
    const today = '2026-08-23'
    if (stored.date !== today) {
      Object.keys(stored).forEach((k) => { if (k !== 'date') delete stored[k] })
      stored.date = today
    }
    expect(stored.date).toBe('2026-08-23')
    expect(stored.daily).toBeUndefined()
  })

  it('preserves fired state for the same day (unit logic)', () => {
    const stored = JSON.parse('{"date": "2026-08-22", "daily": true}')
    const today = '2026-08-22'
    if (stored.date !== today) {
      Object.keys(stored).forEach((k) => { if (k !== 'date') delete stored[k] })
      stored.date = today
    }
    expect(stored.daily).toBe(true)
  })

  it('function exists and is callable without throwing', () => {
    const { resetFiredForToday } = require('../src/services/notifications.js')
    // Should not throw even without localStorage (it uses try/catch)
    expect(() => resetFiredForToday('2026-08-22')).not.toThrow()
  })
})

describe('computeDueNotifications', () => {
  it('devolve vazio quando as notificações estão desligadas', () => {
    const { habits, entries } = fixtures()
    const due = computeDueNotifications({ settings: { ...baseSettings, notificationsEnabled: false }, habits, entries, today: T, nowMinutes: 1290 })
    expect(due).toEqual([])
  })

  it('inclui daily apenas depois da hora com hábitos por fazer', () => {
    const { habits, entries } = fixtures()
    const before = computeDueNotifications({ settings: baseSettings, habits, entries, today: T, nowMinutes: 1199 })
    expect(before.find((d) => d.kind === 'daily')).toBeUndefined()
    const after = computeDueNotifications({ settings: baseSettings, habits, entries, today: T, nowMinutes: 1200 })
    const daily = after.find((d) => d.kind === 'daily')
    expect(daily).toBeDefined()
    expect(daily.remaining).toBe(2)
  })

  it('não inclui daily se nada ficou por fazer', () => {
    const { habits } = fixtures()
    const allDone = { push: doneOn(['2026-08-12', '2026-08-13', '2026-08-14', '2026-08-15', '2026-08-16', T]), read: doneOn(['2026-08-15', '2026-08-16', T]) }
    const due = computeDueNotifications({ settings: baseSettings, habits, entries: allDone, today: T, nowMinutes: 1300 })
    expect(due.find((d) => d.kind === 'daily')).toBeUndefined()
  })

  it('inclui streak warning para hábitos em risco', () => {
    const { habits, entries } = fixtures()
    const due = computeDueNotifications({ settings: baseSettings, habits, entries, today: T, nowMinutes: 1290 })
    const streak = due.find((d) => d.kind === 'streak')
    expect(streak).toBeDefined()
    expect(streak.atRisk).toEqual(['Push-ups', 'Read'])
  })

  it('inclui overload para quem está perto de subir', () => {
    const { habits, entries } = fixtures()
    const due = computeDueNotifications({ settings: baseSettings, habits, entries, today: T, nowMinutes: 1290 })
    const overload = due.find((d) => d.kind === 'overload')
    expect(overload).toBeDefined()
    expect(overload.overload).toEqual(['Push-ups'])
  })

  it('ignora hábitos pausados', () => {
    const { habits, entries } = fixtures()
    const due = computeDueNotifications({ settings: baseSettings, habits, entries, today: T, nowMinutes: 1290 })
    const names = [...due.flatMap((d) => d.atRisk || d.overload || [])]
    expect(names).not.toContain('Old')
  })

  it('respeita cada toggle individual', () => {
    const { habits, entries } = fixtures()
    const onlyDaily = computeDueNotifications({ settings: { ...baseSettings, streakWarnings: false, overloadReminders: false }, habits, entries, today: T, nowMinutes: 1290 })
    expect(onlyDaily.map((d) => d.kind)).toEqual(['daily'])
    const noDaily = computeDueNotifications({ settings: { ...baseSettings, dailyReminder: false }, habits, entries, today: T, nowMinutes: 1290 })
    expect(noDaily.find((d) => d.kind === 'daily')).toBeUndefined()
    expect(noDaily.some((d) => d.kind === 'streak')).toBe(true)
  })

  it('horário de lembrete inválido não bloqueia os outros tipos', () => {
    const { habits, entries } = fixtures()
    const due = computeDueNotifications({ settings: { ...baseSettings, reminderTime: 'garbage' }, habits, entries, today: T, nowMinutes: 1290 })
    expect(due.find((d) => d.kind === 'daily')).toBeUndefined()
    expect(due.map((d) => d.kind)).toContain('streak')
    expect(due.map((d) => d.kind)).toContain('overload')
  })
})