import { create } from 'zustand'
import en from './en.js'
import pt from './pt.js'

const DICTS = { en, pt }
const LANG_KEY = 'grind.lang'

function loadLang() {
  try {
    const v = localStorage.getItem(LANG_KEY)
    return v === 'pt' ? 'pt' : 'en'
  } catch {
    return 'en'
  }
}

export const useLang = create((set) => ({
  lang: loadLang(),
  setLang(lang) {
    try {
      localStorage.setItem(LANG_KEY, lang)
    } catch {
      /* ignore */
    }
    set({ lang })
  },
}))

export function useT() {
  const lang = useLang((s) => s.lang)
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