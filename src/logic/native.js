import { Capacitor } from '@capacitor/core'

/** True when the app runs inside the Capacitor native shell (iOS). */
export function isNativeApp() {
  try {
    return !!Capacitor.isNativePlatform()
  } catch {
    return false
  }
}

/** Major iOS version from a WebView user agent; null when not present. */
export function iosMajorVersion(userAgent) {
  if (typeof userAgent !== 'string') return null
  const match = userAgent.match(/OS (\d+)[._]/)
  return match ? Number(match[1]) : null
}

/**
 * The native Liquid Glass tab bar only exists on iOS 26+. Web, Android and
 * earlier iOS keep the web tab bar.
 */
export function supportsNativeLiquidGlassTabBar({ userAgent } = {}) {
  try {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'ios') return false
  } catch {
    return false
  }
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '')
  return (iosMajorVersion(ua) || 0) >= 26
}
