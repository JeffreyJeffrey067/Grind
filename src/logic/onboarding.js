export const PRIMARY_GOALS = [
  { id: 'strength', label: 'Get stronger', emoji: '💪', goal: { nome: 'Get stronger', icone: '💪', cor: '#a78bfa' } },
  { id: 'fitness', label: 'Improve fitness', emoji: '🏃', goal: { nome: 'Improve fitness', icone: '🏃', cor: '#34d399' } },
  { id: 'study', label: 'Study consistently', emoji: '📖', goal: { nome: 'Study consistently', icone: '📖', cor: '#38bdf8' } },
  { id: 'discipline', label: 'Build discipline', emoji: '🎯', goal: { nome: 'Build discipline', icone: '🎯', cor: '#facc15' } },
  { id: 'routine', label: 'Build a better routine', emoji: '📈', goal: { nome: 'Build a better routine', icone: '📈', cor: '#fb923c' } },
  { id: 'personal', label: 'Custom', emoji: '🎯', custom: true },
]

export const FOCUS_OPTIONS = [
  {
    id: 'training',
    label: 'Training',
    emoji: '💪',
    template: { nome: 'Training', icone: '💪', cor: '#a78bfa', tipo: 'duracao', meta_atual: 45, unidade: 'min', passo: 5, categoria: 'BODY' },
  },
  {
    id: 'study',
    label: 'Study',
    emoji: '📖',
    template: { nome: 'Study', icone: '📖', cor: '#38bdf8', tipo: 'duracao', meta_atual: 30, unidade: 'min', passo: 10, categoria: 'MIND' },
  },
  {
    id: 'reading',
    label: 'Reading',
    emoji: '📚',
    template: { nome: 'Reading', icone: '📚', cor: '#a78bfa', tipo: 'duracao', meta_atual: 20, unidade: 'min', passo: 5, categoria: 'MIND' },
  },
  {
    id: 'sleep',
    label: 'Sleep',
    emoji: '😴',
    template: { nome: 'Sleep', icone: '😴', cor: '#22d3ee', tipo: 'duracao', meta_atual: 480, unidade: 'min', passo: 15, categoria: 'HEALTH' },
  },
  {
    id: 'hydration',
    label: 'Hydration',
    emoji: '💧',
    template: { nome: 'Hydration', icone: '💧', cor: '#38bdf8', tipo: 'quantidade', meta_atual: 8, unidade: 'glasses', passo: 1, categoria: 'HEALTH' },
  },
  {
    id: 'routine',
    label: 'Daily routine',
    emoji: '🗓️',
    template: { nome: 'Daily routine', icone: '🗓️', cor: '#facc15', tipo: 'binario', meta_atual: 1, unidade: '', passo: 1, categoria: 'GERAL' },
  },
]

export const MANTRAS = [
  'Do it anyway.',
  'One more day.',
  'No excuses.',
  'The standard is the standard.',
  'Discipline over mood.',
]

export function resolvePrimaryGoal(selection) {
  if (!selection) return null
  const found = PRIMARY_GOALS.find((g) => g.id === selection.id)
  if (!found) return null
  if (found.custom) {
    const customTitle = (selection.customTitle || '').trim()
    if (!customTitle) return null
    return { nome: customTitle, icone: '🎯', cor: '#facc15' }
  }
  return { ...found.goal }
}

export function buildInitialHabits(focusIds) {
  if (!Array.isArray(focusIds)) return []
  return focusIds
    .map((id) => FOCUS_OPTIONS.find((f) => f.id === id))
    .filter(Boolean)
    .slice(0, 4)
    .map((f) => ({
      ...f.template,
      frequencia: 'diaria',
      dias_sucesso_seguidos: 7,
      falhas_semana: 2,
      meta_atual: f.template.meta_atual,
    }))
}

export function resolveMantra(selection) {
  const preset = selection && typeof selection === 'string' ? selection : selection?.preset
  const custom = selection && typeof selection === 'object' && selection.custom
  if (custom && custom.trim()) return custom.trim()
  if (MANTRAS.includes(preset)) return preset
  return null
}

export function buildInitialPreferences(selection, lang = 'en') {
  const mantra = resolveMantra(selection)
  const prefs = { lang: lang === 'pt' ? 'pt' : 'en' }
  if (mantra) prefs.mantra = mantra
  return prefs
}

export function onboardingSummary({ goal, focusIds, mantra, customGoal, customMantra }) {
  const resolvedGoal = goal
    ? resolvePrimaryGoal({ id: goal, customTitle: customGoal })
    : null
  const focus = (focusIds || []).map((id) => FOCUS_OPTIONS.find((f) => f.id === id)).filter(Boolean)
  const mantraValue = resolveMantra({ preset: mantra || undefined, custom: customMantra })
  return {
    goal: resolvedGoal,
    focus: focus.map((f) => ({ id: f.id, label: f.label, emoji: f.emoji })),
    mantra: mantraValue,
  }
}