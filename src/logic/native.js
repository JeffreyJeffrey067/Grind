import { Capacitor } from '@capacitor/core'

/** True when the app runs inside the Capacitor native shell (iOS). */
export function isNativeApp() {
  try {
    return !!Capacitor.isNativePlatform()
  } catch {
    return false
  }
}

/** True when the app runs inside the iOS Capacitor shell. */
export function isNativeIOS() {
  try {
    return !!Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios'
  } catch {
    return false
  }
}

/**
 * Major version from a real OS version string ("27.2.1" -> 27).
 * Do not pass a WebView user agent here: WebKit freezes its OS token at 18.x
 * on iOS 26 and later.
 */
export function osMajorVersion(osVersion) {
  if (typeof osVersion !== 'string') return null
  const match = osVersion.trim().match(/^(\d+)/)
  return match ? Number(match[1]) : null
}

/**
 * The native Liquid Glass tab bar only exists on iOS 26+. Pass the real OS
 * version from @capacitor/device, not the user agent.
 */
export function supportsNativeLiquidGlassTabBar(osVersion) {
  return isNativeIOS() && (osMajorVersion(osVersion) || 0) >= 26
}
