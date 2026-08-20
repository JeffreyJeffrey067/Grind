import { describe, it, expect } from 'vitest'
import {
  PRIMARY_GOALS,
  FOCUS_OPTIONS,
  MANTRAS,
  resolvePrimaryGoal,
  buildInitialHabits,
  resolveMantra,
  buildInitialPreferences,
  onboardingSummary,
} from '../src/logic/onboarding.js'

describe('resolvePrimaryGoal', () => {
  it('resolves a preset goal template', () => {
    expect(resolvePrimaryGoal({ id: 'discipline' })).toEqual({
      nome: 'Build discipline',
      icone: '🎯',
      cor: '#facc15',
    })
  })

  it('resolves a custom goal', () => {
    expect(resolvePrimaryGoal({ id: 'personal', customTitle: '  Run 100km  ' })).toEqual({
      nome: 'Run 100km',
      icone: '🎯',
      cor: '#facc15',
    })
  })

  it('returns null for an empty custom goal or unknown id', () => {
    expect(resolvePrimaryGoal({ id: 'personal', customTitle: '   ' })).toBeNull()
    expect(resolvePrimaryGoal({ id: 'nope' })).toBeNull()
    expect(resolvePrimaryGoal(null)).toBeNull()
  })
})

describe('buildInitialHabits', () => {
  it('builds habits from selected focus ids', () => {
    const habits = buildInitialHabits(['training', 'study'])
    expect(habits).toHaveLength(2)
    expect(habits[0]).toMatchObject({ nome: 'Training', icone: '💪', tipo: 'duracao', meta_atual: 45, frequencia: 'diaria', categoria: 'BODY' })
    expect(habits[1]).toMatchObject({ nome: 'Study', categoria: 'MIND' })
  })

  it('caps the initial setup at a small set (max 4)', () => {
    const ids = FOCUS_OPTIONS.map((f) => f.id)
    const habits = buildInitialHabits(ids)
    expect(habits.length).toBeLessThanOrEqual(4)
  })

  it('ignores unknown ids and returns empty for no selection', () => {
    expect(buildInitialHabits(['bogus'])).toEqual([])
    expect(buildInitialHabits([])).toEqual([])
    expect(buildInitialHabits(null)).toEqual([])
  })
})

describe('resolveMantra', () => {
  it('resolves a preset mantra', () => {
    expect(resolveMantra('Do it anyway.')).toBe('Do it anyway.')
  })

  it('prefers a custom mantra over a preset', () => {
    expect(resolveMantra({ preset: 'Do it anyway.', custom: '  Keep going. ' })).toBe('Keep going.')
  })

  it('returns null when nothing is picked', () => {
    expect(resolveMantra('')).toBeNull()
    expect(resolveMantra(null)).toBeNull()
  })
})

describe('buildInitialPreferences', () => {
  it('stores the mantra and default lang', () => {
    expect(buildInitialPreferences('One more day.')).toEqual({ lang: 'en', mantra: 'One more day.' })
  })

  it('stores no mantra when skipped', () => {
    expect(buildInitialPreferences(null)).toEqual({ lang: 'en' })
  })

  it('stores the language chosen during onboarding', () => {
    expect(buildInitialPreferences('One more day.', 'pt')).toEqual({ lang: 'pt', mantra: 'One more day.' })
    expect(buildInitialPreferences(null, 'pt')).toEqual({ lang: 'pt' })
    expect(buildInitialPreferences(null, 'xx')).toEqual({ lang: 'en' })
    expect(buildInitialPreferences(null, undefined)).toEqual({ lang: 'en' })
  })
})

describe('onboardingSummary', () => {
  it('builds the commit summary from all selections', () => {
    const summary = onboardingSummary({
      goal: 'discipline',
      focusIds: ['training', 'study'],
      mantra: 'Do it anyway.',
    })
    expect(summary.goal).toEqual({ nome: 'Build discipline', icone: '🎯', cor: '#facc15' })
    expect(summary.focus.map((f) => f.id)).toEqual(['training', 'study'])
    expect(summary.mantra).toBe('Do it anyway.')
  })

  it('handles a custom goal and custom mantra in the summary', () => {
    const summary = onboardingSummary({
      goal: 'personal',
      customGoal: 'Read 24 books',
      focusIds: ['reading'],
      mantra: '',
      customMantra: 'Show up.',
    })
    expect(summary.goal.nome).toBe('Read 24 books')
    expect(summary.mantra).toBe('Show up.')
  })

  it('PRIMARY_GOALS includes a custom option and MANTRAS are non-empty', () => {
    expect(PRIMARY_GOALS.some((g) => g.custom)).toBe(true)
    expect(MANTRAS.length).toBeGreaterThan(0)
  })
})