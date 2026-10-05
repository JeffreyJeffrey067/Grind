/**
 * Pure Web Push key helpers — no imports, no DOM/app dependencies, so they can
 * be unit-tested in Node and reused by both the page (push.js) and tests.
 *
 * Why this exists: push subscriptions are bound to the applicationServerKey
 * (VAPID public key) they were created with. If that key rotates (or a deploy
 * ships a different one), push services silently DROP messages signed with the
 * current key while the browser keeps reporting a perfectly healthy
 * subscription. Reusing such a subscription is the classic "row exists in
 * push_subscriptions and the server logs successful sends, but the phone never
 * shows anything" failure mode (observed on iOS).
 */

/** Decode a base64url (RFC 4648 §5, unpadded) string into bytes. */
export function base64UrlToUint8Array(base64String) {
  const padding = '='.repeat((4 - ((base64String || '').length % 4)) % 4)
  const base64 = (base64String || '').replace(/-/g, '+').replace(/_/g, '/') + padding
  let raw
  if (typeof atob === 'function') {
    raw = atob(base64)
  } else if (typeof Buffer !== 'undefined') {
    raw = Buffer.from(base64, 'base64').toString('binary')
  } else {
    throw new Error('No base64 decoder available')
  }
  const output = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i)
  return output
}

/**
 * Canonical base64url (unpadded) form of bytes, an ArrayBuffer view, or an
 * already-encoded string (normalized). Empty string when not encodable.
 */
export function bufferToBase64Url(value) {
  try {
    if (value == null) return ''
    if (typeof value === 'string') {
      return value.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    }
    const bytes = value instanceof Uint8Array ? value : new Uint8Array(value)
    let base64
    if (typeof btoa === 'function') {
      let binary = ''
      for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i])
      base64 = btoa(binary)
    } else if (typeof Buffer !== 'undefined') {
      base64 = Buffer.from(bytes).toString('base64')
    } else {
      return ''
    }
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  } catch {
    return ''
  }
}

/**
 * Decide whether an existing push subscription must be recreated because it
 * was bound to a different VAPID public key than the one this deploy signs
 * with. Evidence, in order of trust:
 *   1. the key recorded (localStorage) when the subscription was created;
 *   2. the applicationServerKey exposed by the platform on sub.options.
 * With NO evidence at all we assume stale and recreate once — that is what
 * self-heals devices whose subscriptions predate key tracking (the observed
 * iOS bug: server sends, Apple accepts, phone silently discards).
 * A missing currentKey yields false — callers guard that case themselves.
 */
export function detectKeyMismatch({ storedKey, currentKey, optionsKey } = {}) {
  const current = bufferToBase64Url(currentKey || '')
  if (!current) return false
  const stored = bufferToBase64Url(storedKey || '')
  if (stored) return stored !== current
  const opts = optionsKey ? bufferToBase64Url(optionsKey) : ''
  if (opts) return opts !== current
  return true
}
