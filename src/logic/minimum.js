export const MINIMUM_VERSION_MAX = 40

/** Short free text for the optional minimum version. */
export function normalizeMinimumVersion(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function minimumVersionText(habit) {
  return normalizeMinimumVersion(habit?.versao_minima)
}

export function hasMinimumVersion(habit) {
  return minimumVersionText(habit).length > 0
}

/**
 * A minimum day stores `completo: true` plus `minimo: true`, so all existing
 * "day done" checks keep working while full completions stay distinguishable.
 * Legacy entries have no `minimo` field and are therefore full completions.
 */
export function isMinimumEntry(entry) {
  return !!entry?.completo && entry?.minimo === true
}

export function isFullCompletion(entry) {
  return !!entry?.completo && entry?.minimo !== true
}

/** Add the new fields with safe defaults when exporting/importing records. */
export function normalizeHabitRecord(habit) {
  return { ...habit, versao_minima: normalizeMinimumVersion(habit?.versao_minima) }
}

export function normalizeEntryRecord(entry) {
  const minimo = entry?.minimo === true
  return {
    ...entry,
    completo: entry?.completo === true || minimo,
    minimo,
    nota: entry?.nota !== undefined ? entry.nota : null,
  }
}
