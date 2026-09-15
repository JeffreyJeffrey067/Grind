import { supabase, isConfigured, SUPABASE_URL } from '../lib/supabase.js'
import { useAuth } from '../store/auth.js'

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
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String || '').replace(/-/g, '+').replace(/_/g, '/') + padding
  const raw = atob(base64)
  const output = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i)
  return output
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
    let sub = await reg.pushManager.getSubscription()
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

export { SUPABASE_URL }
