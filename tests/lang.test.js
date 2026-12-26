import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { detectLang, loadLang, useLang } from '../src/i18n/index.js'
import en from '../src/i18n/en.js'
import pt from '../src/i18n/pt.js'

function fakeStorage(init = {}) {
  const map = new Map(Object.entries(init))
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  }
}

function keyTree(o, p = '') {
  return Object.keys(o)
    .sort()
    .flatMap((k) =>
      o[k] !== null && typeof o[k] === 'object' && !Array.isArray(o[k])
        ? keyTree(o[k], `${p}${k}.`)
        : [`${p}${k}`],
    )
}

describe('detectLang (browser/device language detection)', () => {
  it('maps pt-PT to European Portuguese', () => {
    expect(detectLang('pt-PT')).toBe('pt')
  })

  it('maps pt-BR to European Portuguese', () => {
    expect(detectLang('pt-BR')).toBe('pt')
  })

  it('maps any Portuguese locale to pt', () => {
    expect(detectLang('pt')).toBe('pt')
    expect(detectLang('pt-AO')).toBe('pt')
    expect(detectLang('PT')).toBe('pt')
  })

  it('maps English to en', () => {
    expect(detectLang('en')).toBe('en')
    expect(detectLang('en-US')).toBe('en')
    expect(detectLang('en-GB')).toBe('en')
  })

  it('maps unknown languages to en', () => {
    expect(detectLang('fr-FR')).toBe('en')
    expect(detectLang('es')).toBe('en')
    expect(detectLang('de')).toBe('en')
  })

  it('falls back to en for missing input', () => {
    expect(detectLang(undefined)).toBe('en')
    expect(detectLang(null)).toBe('en')
    expect(detectLang('')).toBe('en')
    expect(detectLang([])).toBe('en')
  })

  it('uses the first entry of a language list', () => {
    expect(detectLang(['pt-PT', 'en-US'])).toBe('pt')
    expect(detectLang(['fr', 'pt-BR'])).toBe('en')
  })
})

describe('loadLang (persistence across reloads)', () => {
  it('restores a saved pt selection', () => {
    expect(loadLang(fakeStorage({ 'grind.lang': 'pt' }))).toBe('pt')
  })

  it('restores a saved en selection', () => {
    expect(loadLang(fakeStorage({ 'grind.lang': 'en' }))).toBe('en')
  })

  it('falls back to browser detection when nothing is saved', () => {
    const original = globalThis.navigator
    try {
      Object.defineProperty(globalThis, 'navigator', { value: { language: 'pt-PT' }, configurable: true })
      expect(loadLang(fakeStorage({}))).toBe('pt')
      Object.defineProperty(globalThis, 'navigator', { value: { language: 'en-US' }, configurable: true })
      expect(loadLang(fakeStorage({}))).toBe('en')
    } finally {
      Object.defineProperty(globalThis, 'navigator', { value: original, configurable: true })
    }
  })

  it('ignores invalid stored values and falls back to detection', () => {
    const original = globalThis.navigator
    try {
      Object.defineProperty(globalThis, 'navigator', { value: { language: 'pt-BR' }, configurable: true })
      expect(loadLang(fakeStorage({ 'grind.lang': 'xx' }))).toBe('pt')
      Object.defineProperty(globalThis, 'navigator', { value: { language: 'de-DE' }, configurable: true })
      expect(loadLang(fakeStorage({ 'grind.lang': 'xx' }))).toBe('en')
    } finally {
      Object.defineProperty(globalThis, 'navigator', { value: original, configurable: true })
    }
  })
})

describe('useLang (manual selection + storage)', () => {
  beforeEach(() => {
    globalThis.localStorage = fakeStorage()
  })
  afterEach(() => {
    delete globalThis.localStorage
  })

  it('setLang updates the store and persists', () => {
    useLang.getState().setLang('pt')
    expect(useLang.getState().lang).toBe('pt')
    expect(globalThis.localStorage.getItem('grind.lang')).toBe('pt')

    useLang.getState().setLang('en')
    expect(useLang.getState().lang).toBe('en')
    expect(globalThis.localStorage.getItem('grind.lang')).toBe('en')
  })

  it('a selection made now survives a reload (round-trips through storage)', () => {
    useLang.getState().setLang('pt')
    expect(loadLang(globalThis.localStorage)).toBe('pt')
  })

  it('changing language does not touch the onboarding draft', () => {
    const draft = JSON.stringify({ goal: 'strength', focusIds: ['training'] })
    globalThis.localStorage.setItem('grind.onboarding.draft', draft)

    useLang.getState().setLang('pt')
    expect(globalThis.localStorage.getItem('grind.onboarding.draft')).toBe(draft)

    useLang.getState().setLang('en')
    expect(globalThis.localStorage.getItem('grind.onboarding.draft')).toBe(draft)
  })
})

describe('i18n structure', () => {
  it('en and pt expose the same key tree', () => {
    expect(keyTree(pt)).toEqual(keyTree(en))
  })

  it('keeps both languages free of profanity', () => {
    const bad = /\b(fuck\w*|shit\w*|merda\w*|caralho\w*|porra\w*|foda\w*|foder\w*|puta\w*|bosta\w*)\b/i
    expect(JSON.stringify(en)).not.toMatch(bad)
    expect(JSON.stringify(pt)).not.toMatch(bad)
  })

  it('has the language names and neutral app copy', () => {
    expect(en.settings.portuguese).toBe('Português (Portugal)')
    expect(pt.settings.portuguese).toBe('Português (Portugal)')
    expect(en.app.tabCoach).toBeUndefined()
    expect(en.app.tabHoje).toBe('Today')
    expect(pt.app.tabHoje).toBe('Hoje')
  })
})
