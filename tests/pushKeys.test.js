import { describe, it, expect } from 'vitest'
import { base64UrlToUint8Array, bufferToBase64Url, detectKeyMismatch } from '../src/services/pushKeys.js'

// Real-shape VAPID P-256 public key: 65 bytes uncompressed EC point, 0x04
// prefix — 87 base64url chars. This one is a deterministic fixture, not a
// production key.
const KEY_A = 'BJ-WUb7tu6VMYQ' + 'A'.repeat(73)
const KEY_B = KEY_A.slice(0, 60) + 'B'.repeat(27)

// The same bytes as KEY_A but as padded standard base64 (some browsers return
// the applicationServerKey in this shape instead of base64url).
const KEY_A_PADDED = KEY_A.replace(/-/g, '+').replace(/_/g, '/') + '='

describe('base64UrlToUint8Array', () => {
  it('decodes base64url to 65 bytes for an 87-char key', () => {
    const bytes = base64UrlToUint8Array(KEY_A)
    expect(bytes).toBeInstanceOf(Uint8Array)
    expect(bytes.length).toBe(65)
    expect(bytes[0]).toBe(0x04) // 0x04 prefix in 'BJ...' base64url
  })

  it('is deterministic', () => {
    const a = base64UrlToUint8Array(KEY_A)
    const b = base64UrlToUint8Array(KEY_A)
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true)
  })

  it('handles empty input without throwing', () => {
    expect(base64UrlToUint8Array('').length).toBe(0)
  })
})

describe('bufferToBase64Url', () => {
  it('round-trips base64url through bytes', () => {
    const round = bufferToBase64Url(base64UrlToUint8Array(KEY_A))
    expect(round).toBe(KEY_A) // unpadded, url-safe
  })

  it('normalizes padded standard base64 to unpadded base64url', () => {
    expect(bufferToBase64Url(KEY_A_PADDED)).toBe(KEY_A)
  })

  it('returns empty string for null/undefined', () => {
    expect(bufferToBase64Url(null)).toBe('')
    expect(bufferToBase64Url(undefined)).toBe('')
  })
})

describe('detectKeyMismatch', () => {
  it('no mismatch when stored key equals current key', () => {
    expect(detectKeyMismatch({ storedKey: KEY_A, currentKey: KEY_A })).toBe(false)
  })

  it('mismatch when stored key differs from current key (rotation)', () => {
    expect(detectKeyMismatch({ storedKey: KEY_B, currentKey: KEY_A })).toBe(true)
  })

  it('normalizes encoding before comparing (padded base64 vs base64url)', () => {
    expect(detectKeyMismatch({ storedKey: KEY_A_PADDED, currentKey: KEY_A })).toBe(false)
    expect(detectKeyMismatch({ storedKey: KEY_A, currentKey: KEY_A_PADDED })).toBe(false)
  })

  it('falls back to options.applicationServerKey when no stored key exists', () => {
    expect(detectKeyMismatch({ currentKey: KEY_A, optionsKey: base64UrlToUint8Array(KEY_A) })).toBe(false)
    expect(detectKeyMismatch({ currentKey: KEY_A, optionsKey: base64UrlToUint8Array(KEY_B) })).toBe(true)
  })

  it('with NO evidence at all, assumes stale and recreates once (self-heal)', () => {
    expect(detectKeyMismatch({ currentKey: KEY_A })).toBe(true)
    expect(detectKeyMismatch({ currentKey: KEY_A, storedKey: '', optionsKey: null })).toBe(true)
  })

  it('trusting stored evidence suppresses a misleading options key', () => {
    // Stored says A (we created it), options lies as B — stored wins.
    expect(detectKeyMismatch({ storedKey: KEY_A, currentKey: KEY_A, optionsKey: base64UrlToUint8Array(KEY_B) })).toBe(false)
  })

  it('returns false when the current key is missing (caller guards that)', () => {
    expect(detectKeyMismatch({ storedKey: KEY_A, currentKey: '' })).toBe(false)
    expect(detectKeyMismatch({})).toBe(false)
  })
})
