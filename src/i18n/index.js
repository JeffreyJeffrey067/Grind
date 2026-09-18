import { createContext, createElement, useContext } from 'react'
import { create } from 'zustand'
import en from './en.js'
import pt from './pt.js'

const DICTS = { en, pt }
const LANG_KEY = 'grind.lang'

/**
 * Map a browser/device language to a Grind language.
 * Any Portuguese locale (pt-PT, pt-BR, pt-AO…) maps to 'pt' (European
 * Portuguese); everything else — including unknown languages — maps to 'en'.
 */
export function detectLang(browserLang) {
  const first = Array.isArray(browserLang) ? browserLang[0] : browserLang
  if (typeof first !== 'string' || !first.trim()) return 'en'
  return first.trim().toLowerCase().startsWith('pt') ? 'pt' : 'en'
}

function browserLang() {
  if (typeof navigator === 'undefined') return undefined
  if (typeof navigator.language === 'string' && navigator.language) return navigator.language
  if (Array.isArray(navigator.languages) && navigator.languages.length) return navigator.languages[0]
  return undefined
}

/**
 * Resolve the stored language, falling back to browser detection.
 * Accepts an explicit `storage` so the resolution is testable; defaults to
 * the real localStorage when available.
 */
export function loadLang(storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null)
  try {
    const v = store && typeof store.getItem === 'function' ? store.getItem(LANG_KEY) : null
    if (v === 'pt' || v === 'en') return v
  } catch {
    /* fall through to detection */
  }
  return detectLang(browserLang())
}

const LangContext = createContext(null)

/** Render the subtree in a fixed language regardless of the app setting. */
export function ForceLang({ lang, children }) {
  return createElement(LangContext.Provider, { value: lang }, children)
}

export const useLang = create((set) => ({
  lang: loadLang(),
  setLang(lang) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(LANG_KEY, lang)
    } catch {
      /* ignore */
    }
    set({ lang })
  },
}))

export function useT() {
  const ctxLang = useContext(LangContext)
  const appLang = useLang((s) => s.lang)
  // Landing mock components reuse app UI (HabitRow, MonthlyGrid) but sit on
  // English-only landing copy — letting them follow the app language produces
  // mixed-language output. ForceLang pins them to English via context.
  const lang = ctxLang || appLang
  const dict = DICTS[lang] || en
  return {
    t: (key, ...args) => {
      const v = resolve(dict, key)
      if (typeof v === 'function') return v(...args)
      return v ?? key
    },
    tList: (key) => resolve(dict, key) || [],
    lang,
  }
}

function resolve(obj, key) {
  let v = obj
  for (const part of key.split('.')) {
    if (v == null) return undefined
    v = v[part]
  }
  return v
}
