import { supabase, isConfigured, SUPABASE_URL } from '../lib/supabase.js'
import { useAuth } from '../store/auth.js'
import { base64UrlToUint8Array, detectKeyMismatch } from './pushKeys.js'

export const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || ''

export function pushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    typeof Notification !== 'undefined'
  )
}

/**
 * iOS/iPadOS: notifications require 16.4+ AND the app installed on the Home
 * Screen (standalone display mode). In a Safari tab, push is simply absent.
 */
export function isStandalone() {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator?.standalone === true
  )
}

export function isIOS() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const isIOSUA = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1)
  return isIOSUA && !/CriOS|FxiOS|EdgiOS/.test(ua) // Safari only
}

export function urlBase64ToUint8Array(base64String) {
  return base64UrlToUint8Array(base64String)
}

// ---------------------------------------------------------------------------
// VAPID key provenance: the key used when the current subscription was
// created, recorded in localStorage. Without it, platforms that do not expose
// `subscription.options.applicationServerKey` (iOS Safari) make mismatch
// detection impossible and silently-dead subscriptions linger forever.
// ---------------------------------------------------------------------------
const SUB_KEY_STORAGE = 'grind.push.key'

function getStoredSubKey() {
  try {
    return localStorage.getItem(SUB_KEY_STORAGE) || ''
  } catch {
    return ''
  }
}

function recordSubKey(key) {
  try {
    if (key) localStorage.setItem(SUB_KEY_STORAGE, key)
  } catch {
    /* ignore */
  }
}

function clearStoredSubKey() {
  try {
    localStorage.removeItem(SUB_KEY_STORAGE)
  } catch {
    /* ignore */
  }
}

async function getRegistration() {
  if (!pushSupported()) return null
  try {
    if (import.meta.env.DEV) return await navigator.serviceWorker.getRegistration()
    return await navigator.serviceWorker.ready
  } catch {
    return null
  }
}

/**
 * Subscribe this browser/device to Web Push and register the subscription in
 * `push_subscriptions` (RLS: own rows only). Returns:
 *   { ok: true }                         — subscribed and stored
 *   { ok: false, reason: 'unsupported' } — no push support at all
 *   { ok: false, reason: 'ios-install' } — iOS but not home-screen installed
 *   { ok: false, reason: 'denied' }      — permission not granted
 *   { ok: false, reason: 'error' }       — subscription or storage failure
 */
export async function subscribeToPush() {
  if (!pushSupported()) return { ok: false, reason: 'unsupported' }
  if (!VAPID_PUBLIC_KEY) return { ok: false, reason: 'error' }

  // iOS gate: Safari grants notifications to home-screen web apps only.
  if (isIOS() && !isStandalone()) return { ok: false, reason: 'ios-install' }

  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return { ok: false, reason: 'denied' }

  try {
    const reg = await getRegistration()
    if (!reg?.pushManager) return { ok: false, reason: 'unsupported' }

    // Keep any existing subscription for this origin, otherwise create one.
    // A subscription created with a DIFFERENT applicationServerKey (e.g. after
    // a VAPID key rotation) looks healthy but the push service silently drops
    // every message signed with the current key — recreate it in that case.
    let sub = await reg.pushManager.getSubscription()
    if (
      sub &&
      detectKeyMismatch({
        storedKey: getStoredSubKey(),
        currentKey: VAPID_PUBLIC_KEY,
        optionsKey: sub.options?.applicationServerKey,
      })
    ) {
      clearStoredSubKey()
      try {
        await sub.unsubscribe()
      } catch {
        /* stale subscription disappears eventually; continue */
      }
      sub = null
    }
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      })
    }

    const json = sub.toJSON()
    const endpoint = json.endpoint
    const keys = json.keys || {}
    if (!endpoint || !keys.p256dh || !keys.auth) return { ok: false, reason: 'error' }

    if (!isConfigured() || !supabase) return { ok: false, reason: 'error' }

    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        endpoint,
        user_id: useAuth.getState().user?.id,
        p256dh: keys.p256dh,
        auth: keys.auth,
        user_agent: navigator.userAgent,
      },
      { onConflict: 'endpoint' },
    )
    if (error) return { ok: false, reason: 'error' }
    recordSubKey(VAPID_PUBLIC_KEY)
    return { ok: true }
  } catch {
    return { ok: false, reason: 'error' }
  }
}

/**
 * Re-register the push subscription silently if permission is already
 * granted and notifications are enabled. Keeps the subscriptions table fresh
 * across reloads and browser subscription rotations. Never prompts.
 */
export async function resubscribePush() {
  try {
    if (!pushSupported() || Notification.permission !== 'granted') return
    const { useSettings } = await import('../store/settings.js')
    if (!useSettings.getState().notificationsEnabled) return
    const reg = await getRegistration()
    if (!reg?.pushManager) return
    const existing = await reg.pushManager.getSubscription()
    if (existing) {
      // Repair subscriptions bound to an outdated VAPID key: without this, a
      // rotated key means the server "sends" forever and nothing ever shows.
      if (
        detectKeyMismatch({
          storedKey: getStoredSubKey(),
          currentKey: VAPID_PUBLIC_KEY,
          optionsKey: existing.options?.applicationServerKey,
        })
      ) {
        clearStoredSubKey()
        try {
          await existing.unsubscribe()
        } catch {
          /* ignore */
        }
        if (isConfigured() && supabase) {
          await supabase.from('push_subscriptions').delete().eq('endpoint', existing.endpoint)
        }
        await subscribeToPush()
        return
      }
      // Ensure the row still exists in the cloud (e.g. after DB restore).
      const json = existing.toJSON()
      const keys = json.keys || {}
      if (isConfigured() && supabase && keys.p256dh && keys.auth && useAuth.getState().user) {
        await supabase
          .from('push_subscriptions')
          .upsert(
            {
              endpoint: json.endpoint,
              user_id: useAuth.getState().user.id,
              p256dh: keys.p256dh,
              auth: keys.auth,
              user_agent: navigator.userAgent,
            },
            { onConflict: 'endpoint' },
          )
      }
      return
    }
    await subscribeToPush()
  } catch {
    /* best effort */
  }
}

export async function unsubscribeFromPush() {
  try {
    const reg = await getRegistration()
    const sub = await reg?.pushManager?.getSubscription()
    if (sub) {
      const endpoint = sub.endpoint
      await sub.unsubscribe()
      clearStoredSubKey()
      if (isConfigured() && supabase && useAuth.getState().user) {
        await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint)
      }
    }
    return { ok: true }
  } catch {
    return { ok: false, reason: 'error' }
  }
}

/**
 * Push reminder settings live in `user_preferences` (cloud) so the scheduled
 * sender can compute what is due per user timezone. Local toggles stay local.
 */
export async function syncPushPreferences(patch) {
  const user = useAuth.getState().user
  if (!user || !isConfigured() || !supabase) return { ok: false, skipped: true }
  try {
    const { error } = await supabase
      .from('user_preferences')
      .upsert(
        { user_id: user.id, ...patch, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' },
        { onConflict: 'user_id' },
      )
    return { ok: !error }
  } catch {
    return { ok: false, reason: 'error' }
  }
}

/**
 * sw.js re-subscribes on `pushsubscriptionchange` and posts the new endpoint
 * to any open window (type 'grind:push-subscription'). This listener makes the
 * page actually persist that rotated subscription — previously the message was
 * sent and nobody handled it, so the rotated subscription never reached the
 * `push_subscriptions` table. Idempotent; call once at app start.
 */
export function listenForPushSubscriptionChanges() {
  try {
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker.addEventListener('message', async (event) => {
      try {
        if (event.data?.type !== 'grind:push-subscription') return
        const reg = await getRegistration()
        const sub = await reg?.pushManager?.getSubscription()
        const json = sub?.toJSON()
        const keys = json?.keys || {}
        if (!json?.endpoint || !keys.p256dh || !keys.auth) return
        if (!isConfigured() || !supabase || !useAuth.getState().user) return
        await supabase.from('push_subscriptions').upsert(
          {
            endpoint: json.endpoint,
            user_id: useAuth.getState().user.id,
            p256dh: keys.p256dh,
            auth: keys.auth,
            user_agent: navigator.userAgent,
          },
          { onConflict: 'endpoint' },
        )
      } catch {
        /* best effort */
      }
    })
  } catch {
    /* best effort */
  }
}

/**
 * Push the current VAPID public key down to the service worker (IDB kv key
 * `vapid-public`). sw.js needs it to re-subscribe from `pushsubscriptionchange`
 * with the right key — an SW-side subscribe WITHOUT the key is exactly how a
 * device ends up with a subscription bound to a stale/undefined key.
 */
export async function shareVapidKeyWithSW() {
  try {
    if (!VAPID_PUBLIC_KEY || !('serviceWorker' in navigator)) return
    const reg = await navigator.serviceWorker.ready
    reg.active?.postMessage({ type: 'grind:vapid-key', key: VAPID_PUBLIC_KEY })
  } catch {
    /* best effort */
  }
}

export { SUPABASE_URL }
