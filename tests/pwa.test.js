import { describe, it, expect } from 'vitest'
import { isStandalone, detectPlatform, getInstallPromptDismissed, setInstallPromptDismissed } from '../src/logic/pwa.js'

function storageMock() {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  }
}

describe('isStandalone', () => {
  it('returns false with no browser globals', () => {
    expect(isStandalone({})).toBe(false)
    expect(isStandalone(null)).toBe(false)
  })

  it('detects the display-mode standalone media query', () => {
    const env = { matchMedia: () => ({ matches: true }), navigator: {} }
    expect(isStandalone(env)).toBe(true)
  })

  it('detects iOS navigator.standalone', () => {
    const env = { matchMedia: () => ({ matches: false }), navigator: { standalone: true } }
    expect(isStandalone(env)).toBe(true)
  })

  it('returns false when not installed', () => {
    const env = { matchMedia: () => ({ matches: false }), navigator: {} }
    expect(isStandalone(env)).toBe(false)
  })
})

describe('detectPlatform', () => {
  it('detects iOS, Android and other', () => {
    expect(detectPlatform({ navigator: { userAgent: 'Mozilla iPhone OS' } })).toBe('ios')
    expect(detectPlatform({ navigator: { userAgent: 'Mozilla iPad OS' } })).toBe('ios')
    expect(detectPlatform({ navigator: { userAgent: 'Mozilla Android Chrome' } })).toBe('android')
    expect(detectPlatform({ navigator: { userAgent: 'Mozilla Macintosh' } })).toBe('other')
    expect(detectPlatform({})).toBe('other')
  })
})

describe('install prompt persistence', () => {
  it('round-trips the dismissed flag', () => {
    const storage = storageMock()
    expect(getInstallPromptDismissed(storage)).toBe(false)
    setInstallPromptDismissed(true, storage)
    expect(getInstallPromptDismissed(storage)).toBe(true)
    setInstallPromptDismissed(false, storage)
    expect(getInstallPromptDismissed(storage)).toBe(false)
  })

  it('defaults to false with no storage', () => {
    expect(getInstallPromptDismissed(null)).toBe(false)
  })
})
