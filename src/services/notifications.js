import { useSettings } from '../store/settings.js'
import { useStore } from '../store/useStore.js'
import { useLang } from '../i18n/index.js'
import en from '../i18n/en.js'
import pt from '../i18n/pt.js'
import { computeDueNotifications } from '../logic/notifications.js'

const NOTIFIED_KEY = 'grind.notified'
const TICK_MS = 60000

let timer = null
let visibilityHandler = null

export function isSupported() {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator
}

export function getPermission() {
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission
}

export async function requestPermission() {
  if (typeof Notification === 'undefined' || typeof Notification.requestPermission !== 'function') return 'unsupported'
  return Notification.requestPermission()
}

async function getRegistration() {
  try {
    if (!('serviceWorker' in navigator)) return null
    return navigator.serviceWorker.getRegistration()
  } catch {
    return null
  }
}

export async function showNotification(title, { body, tag } = {}) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false
  const opts = { body: body || '', tag, icon: '/icon-192.png', badge: '/icon-192.png' }
  try {
    const reg = await getRegistration()
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(title, opts)
      return true
    }
  } catch {
    /* fall back to main-thread Notification */
  }
  try {
    new Notification(title, opts)
    return true
  } catch {
    return false
  }
}

function getFired() {
  try {
    return JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}')
  } catch {
    return {}
  }
}

function firedFor(date, kind) {
  const f = getFired()
  return f.date === date && f[kind] === true
}

function markFired(date, kind) {
  try {
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify({ ...getFired(), date, [kind]: true }))
  } catch {
    /* ignore */
  }
}

function localized(item) {
  const lang = useLang.getState().lang
  const n = (lang === 'pt' ? pt : en).notifications || {}
  if (item.kind === 'daily') return { title: n.dailyTitle, body: n.dailyBody(item.remaining) }
  if (item.kind === 'streak') return { title: n.streakTitle, body: n.streakBody(item.atRisk) }
  return { title: n.overloadTitle, body: n.overloadBody(item.overload) }
}

export function runCheck() {
  if (!isSupported()) return
  const settings = useSettings.getState()
  if (!settings.notificationsEnabled) return
  const { habits, entries, today } = useStore.getState()
  const now = new Date()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const due = computeDueNotifications({ settings, habits, entries, today, nowMinutes })
  for (const item of due) {
    if (firedFor(today, item.kind)) continue
    const { title, body } = localized(item)
    showNotification(title, { body, tag: `grind-${item.kind}` }).then((ok) => {
      if (ok) markFired(today, item.kind)
    })
  }
}

export function startNotificationScheduler() {
  if (timer !== null) return
  runCheck()
  timer = setInterval(runCheck, TICK_MS)
  visibilityHandler = () => {
    if (!document.hidden) runCheck()
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', visibilityHandler)
  }
}

export function stopNotificationScheduler() {
  if (timer !== null) {
    clearInterval(timer)
    timer = null
  }
  if (typeof document !== 'undefined' && visibilityHandler) {
    document.removeEventListener('visibilitychange', visibilityHandler)
    visibilityHandler = null
  }
}