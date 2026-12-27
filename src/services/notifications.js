import { useSettings } from '../store/settings.js'
import { useStore } from '../store/useStore.js'
import { useLang } from '../i18n/index.js'
import en from '../i18n/en.js'
import pt from '../i18n/pt.js'
import { LocalNotifications } from '@capacitor/local-notifications'
import { computeDueNotifications } from '../logic/notifications.js'
import { isNativeApp } from '../logic/native.js'

const NOTIFIED_KEY = 'grind.notified'
const TICK_MS = 60000
const SW_DB = 'grind-sw'
const SW_STORE = 'kv'
const SNAPSHOT_KEY = 'notify-snapshot'
const PERIODIC_TAG = 'grind-notify'
const SW_READY_TIMEOUT_MS = 2500

let timer = null
let visibilityHandler = null

const DAILY_ID = 1001
const TEST_ID = 1002

function mapNativePermission(display) {
  if (display === 'granted') return 'granted'
  if (display === 'denied') return 'denied'
  return 'default'
}

export function isSupported() {
  if (isNativeApp()) return true
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator
}

export async function getPermission() {
  if (isNativeApp()) {
    try {
      const { display } = await LocalNotifications.checkPermissions()
      return mapNativePermission(display)
    } catch {
      return 'denied'
    }
  }
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission
}

export async function requestPermission() {
  if (isNativeApp()) {
    try {
      const { display } = await LocalNotifications.requestPermissions()
      return mapNativePermission(display)
    } catch {
      return 'denied'
    }
  }
  if (typeof Notification === 'undefined' || typeof Notification.requestPermission !== 'function') return 'unsupported'
  return Notification.requestPermission()
}

function reminderTimeParts(time) {
  const total = parseTimeLocal(time)
  if (total == null) return null
  return { hour: Math.floor(total / 60), minute: total % 60 }
}

/**
 * Schedule (or cancel) the native daily reminder at the time chosen in Settings.
 * Uses @capacitor/local-notifications so it fires even when the app is closed.
 */
export async function syncNativeReminders() {
  if (!isNativeApp()) return
  try {
    await LocalNotifications.cancel({ notifications: [{ id: DAILY_ID }] })
    const settings = useSettings.getState()
    if (!settings.notificationsEnabled || !settings.dailyReminder) return
    const parts = reminderTimeParts(settings.reminderTime) || { hour: 20, minute: 0 }
    const lang = useLang.getState().lang
    const n = (lang === 'pt' ? pt : en).notifications || {}
    await LocalNotifications.schedule({
      notifications: [
        {
          id: DAILY_ID,
          title: n.dailyTitle,
          body: n.nativeBody,
          schedule: {
            on: { hour: parts.hour, minute: parts.minute },
            repeats: true,
            allowWhileIdle: true,
          },
        },
      ],
    })
  } catch {
    /* permission denied or plugin unavailable */
  }
}

// ---------------------------------------------------------------------------
// Raw IndexedDB — the shared store between the page and sw.js (localStorage is
// invisible to the service worker, so fired-marks and the snapshot live here).
// ---------------------------------------------------------------------------

function idb(mode, fn) {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return resolve(undefined)
    let req
    try {
      req = indexedDB.open(SW_DB, 1)
    } catch {
      return resolve(undefined)
    }
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(SW_STORE)) req.result.createObjectStore(SW_STORE)
    }
    req.onerror = () => resolve(undefined)
    req.onsuccess = () => {
      const db = req.result
      try {
        const tx = db.transaction(SW_STORE, mode)
        const out = fn(tx.objectStore(SW_STORE))
        tx.oncomplete = () => {
          db.close()
          resolve(out?.result !== undefined ? out.result : out)
        }
        tx.onerror = () => {
          db.close()
          resolve(undefined)
        }
      } catch {
        db.close()
        resolve(undefined)
      }
    }
  })
}

function idbGet(key) {
  return idb('readonly', (store) => store.get(key)).then((r) => (r instanceof IDBRequest ? r.result : r))
}

function idbSet(key, value) {
  return idb('readwrite', (store) => store.put(value, key)).then(() => undefined)
}

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(null), ms))])
}

async function getRegistration() {
  try {
    if (isNativeApp() || !('serviceWorker' in navigator)) return null
    // sw.js is registered at app start in PROD; wait briefly for it so we can
    // deliver through the SW (the only path that works on Android/iOS PWA).
    if (import.meta.env.DEV) return await navigator.serviceWorker.getRegistration()
    return await withTimeout(navigator.serviceWorker.ready, SW_READY_TIMEOUT_MS)
  } catch {
    return null
  }
}

export async function showNotification(title, { body, tag } = {}) {
  if (isNativeApp()) {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: TEST_ID,
            title,
            body: body || '',
            schedule: { at: new Date(Date.now() + 500) },
          },
        ],
      })
      return true
    } catch {
      return false
    }
  }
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
    // Works on desktop browsers; on Android/iOS this throws (only SW
    // notifications are allowed) and the catch below reports failure.
    new Notification(title, opts)
    return true
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// Fired-marks: written to BOTH localStorage (fast sync path for the page) and
// IndexedDB (the source of truth the service worker checks), so the page and
// the SW never show the same notification twice.
// ---------------------------------------------------------------------------

function getFired() {
  try {
    return JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}')
  } catch {
    return {}
  }
}

function firedForLocal(date, kind) {
  const f = getFired()
  return f.date === date && f[kind] === true
}

function markFiredLocal(date, kind) {
  try {
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify({ ...getFired(), date, [kind]: true }))
  } catch {
    /* ignore */
  }
}

async function firedFor(date, kind) {
  if (firedForLocal(date, kind)) return true
  try {
    const f = await idbGet('notified')
    return !!(f && f.date === date && f.kinds?.[kind] === true)
  } catch {
    return false
  }
}

async function markFired(date, kind) {
  markFiredLocal(date, kind)
  try {
    const f = (await idbGet('notified')) || {}
    const kinds = f.date === date ? f.kinds || {} : {}
    kinds[kind] = true
    await idbSet('notified', { date, kinds })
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

/**
 * Write the "what should the service worker notify" snapshot for sw.js.
 * Covers the rest of today: the daily reminder, streak-at-risk and overload
 * nudges, all time-gated to the user's reminder time. The SW re-shows items
 * whose time has passed and that have not been fired yet (per-kind marks).
 */
export async function writeSnapshot(today) {
  try {
    const settings = useSettings.getState()
    if (!settings.notificationsEnabled || !isSupported()) return
    const { habits, entries } = useStore.getState()
    const due = computeDueNotifications({ settings, habits, entries, today, nowMinutes: 24 * 60 })
    if (due.length === 0) return

    const reminderMin = parseTimeLocal(settings.reminderTime) ?? 20 * 60
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes()
    const whenMin = Math.max(reminderMin, nowMin)
    const when = new Date()
    when.setHours(Math.floor(whenMin / 60), whenMin % 60, 0, 0)

    const items = []
    for (const item of due) {
      const { title, body } = localized(item)
      if (!title) continue
      items.push({ kind: item.kind, title, body, tag: `grind-${item.kind}`, when: when.toISOString() })
    }
    if (items.length > 0) {
      await idbSet(SNAPSHOT_KEY, { date: today, items, savedAt: new Date().toISOString() })
    }
  } catch {
    /* snapshot is best-effort */
  }
}

function parseTimeLocal(time) {
  if (typeof time !== 'string') return null
  const m = time.match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

export async function runCheck() {
  if (isNativeApp()) {
    await syncNativeReminders()
    return
  }
  if (!isSupported()) return
  const settings = useSettings.getState()
  if (!settings.notificationsEnabled) return
  const { habits, entries, today } = useStore.getState()
  resetFiredForToday(today)
  const now = new Date()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const due = computeDueNotifications({ settings, habits, entries, today, nowMinutes })
  for (const item of due) {
    // eslint-disable-next-line no-await-in-loop
    if (await firedFor(today, item.kind)) continue
    const { title, body } = localized(item)
    // eslint-disable-next-line no-await-in-loop
    const ok = await showNotification(title, { body, tag: `grind-${item.kind}` })
    if (ok) await markFired(today, item.kind)
  }
  await writeSnapshot(today)
}

/**
 * Register Periodic Background Sync (installed PWAs on Chromium). The browser
 * wakes sw.js roughly twice a day to deliver anything due from the snapshot
 * even when the app is closed. Silently unsupported elsewhere.
 */
export async function registerPeriodicSync() {
  try {
    if (!isSupported() || !('PeriodicSyncManager' in window)) return
    const reg = await withTimeout(navigator.serviceWorker.ready, SW_READY_TIMEOUT_MS)
    if (!reg || typeof reg.periodicSync?.register !== 'function') return
    const status = await navigator.permissions.query({ name: 'periodic-background-sync' }).catch(() => null)
    if (status && status.state !== 'granted') return
    await reg.periodicSync.register(PERIODIC_TAG, { minInterval: 12 * 60 * 60 * 1000 })
  } catch {
    /* not installed / not granted — local scheduling still applies */
  }
}

export function startNotificationScheduler() {
  if (isNativeApp()) {
    syncNativeReminders()
    return
  }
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

/**
 * Clear the "fired" state for today so notifications reset after midnight.
 * Also prevents duplicate notifications from stale localStorage across reloads.
 */
export function resetFiredForToday(today) {
  try {
    const f = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}')
    if (f.date !== today) {
      localStorage.setItem(NOTIFIED_KEY, JSON.stringify({ date: today }))
    }
  } catch {
    /* ignore */
  }
}
