import { describe, it, expect } from 'vitest'
import { PRIMARY_GOALS, FOCUS_OPTIONS, MANTRAS, resolveMantra } from '../src/logic/onboarding.js'
import en from '../src/i18n/en.js'
import pt from '../src/i18n/pt.js'

describe('onboarding option display localization', () => {
  it('keeps internal values, ids and stored data unchanged (English)', () => {
    expect(PRIMARY_GOALS.map((g) => g.id)).toEqual(['strength', 'fitness', 'study', 'discipline', 'routine', 'personal'])
    expect(FOCUS_OPTIONS.map((f) => f.id)).toEqual(['training', 'study', 'reading', 'sleep', 'hydration', 'routine'])

    // Stored template names (these become habit names) stay English.
    expect(FOCUS_OPTIONS.find((f) => f.id === 'training').template.nome).toBe('Training')
    expect(FOCUS_OPTIONS.find((f) => f.id === 'study').template.nome).toBe('Study')
    expect(FOCUS_OPTIONS.find((f) => f.id === 'reading').template.nome).toBe('Reading')

    // Mantras stay English at the data level and still resolve.
    expect(MANTRAS).toEqual([
      'Do it anyway.',
      'One more day.',
      'No excuses.',
      'The standard is the standard.',
      'Discipline over mood.',
    ])
    expect(resolveMantra('Do it anyway.')).toBe('Do it anyway.')
  })

  it('maps every goal option id to display labels in both languages', () => {
    for (const g of PRIMARY_GOALS) {
      expect(typeof en.onboarding.goalOptions[g.id]).toBe('string')
      expect(typeof pt.onboarding.goalOptions[g.id]).toBe('string')
      // English display matches the original label exactly.
      expect(en.onboarding.goalOptions[g.id]).toBe(g.label)
    }
    expect(pt.onboarding.goalOptions.strength).toBe('Ficar mais forte')
    expect(pt.onboarding.goalOptions.discipline).toBe('Criar disciplina')
    expect(pt.onboarding.goalOptions.personal).toBe('Personalizado')
  })

  it('maps every focus option id to display labels in both languages', () => {
    for (const f of FOCUS_OPTIONS) {
      expect(typeof en.onboarding.focusOptions[f.id]).toBe('string')
      expect(typeof pt.onboarding.focusOptions[f.id]).toBe('string')
      expect(en.onboarding.focusOptions[f.id]).toBe(f.label)
    }
    expect(pt.onboarding.focusOptions.training).toBe('Treino')
    expect(pt.onboarding.focusOptions.study).toBe('Estudo')
    expect(pt.onboarding.focusOptions.reading).toBe('Leitura')
    expect(pt.onboarding.focusOptions.hydration).toBe('Hidratação')
  })

  it('translates every preset mantra for display', () => {
    for (const m of MANTRAS) {
      // English is a passthrough — stored value is already English.
      expect(en.onboarding.mantraLabel(m)).toBe(m)
      // Portuguese returns a real translated label, never the English value.
      expect(pt.onboarding.mantraLabel(m)).toBeTypeOf('string')
      expect(pt.onboarding.mantraLabel(m)).not.toBe(m)
    }
    expect(pt.onboarding.mantraLabel('Do it anyway.')).toBe('Faz mesmo assim.')
    expect(pt.onboarding.mantraLabel('One more day.')).toBe('Mais um dia.')
  })

  it('falls back to the raw value for unknown/custom mantras', () => {
    const custom = 'O que eu disser'
    expect(en.onboarding.mantraLabel(custom)).toBe(custom)
    expect(pt.onboarding.mantraLabel(custom)).toBe(custom)
    expect(pt.onboarding.mantraLabel('')).toBe('')
  })

  it('Portuguese labels are actually European Portuguese, not the English words', () => {
    const enWords = Object.values(en.onboarding.goalOptions).join(' ').toLowerCase()
    for (const ptLabel of Object.values(pt.onboarding.goalOptions)) {
      expect(enWords).not.toContain(ptLabel.toLowerCase())
    }
  })
})
