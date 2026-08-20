const DISMISS_KEY = 'grind.installPromptDismissed'

/**
 * True when the app is already running as an installed PWA.
 * Covers both the standard `display-mode: standalone` media query and iOS Safari's
 * legacy `navigator.standalone` flag. Falls back to `false` when detection is unavailable.
 */
export function isStandalone(env = globalThis) {
  if (!env) return false
  try {
    if (typeof env.matchMedia === 'function' && env.matchMedia('(display-mode: standalone)').matches) {
      return true
    }
  } catch {
    /* ignore */
  }
  const nav = env.navigator
  if (nav && nav.standalone === true) return true
  return false
}

/** Coarse platform detection for showing the right install instructions. */
export function detectPlatform(env = globalThis) {
  const ua = (env && env.navigator && env.navigator.userAgent) || ''
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'other'
}

export function getInstallPromptDismissed(storage = globalThis.localStorage) {
  try {
    return !!(storage && storage.getItem(DISMISS_KEY) === '1')
  } catch {
    return false
  }
}

export function setInstallPromptDismissed(value, storage = globalThis.localStorage) {
  try {
    if (storage) storage.setItem(DISMISS_KEY, value ? '1' : '0')
  } catch {
    /* ignore */
  }
}
