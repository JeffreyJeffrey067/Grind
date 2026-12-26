import { Capacitor } from '@capacitor/core'

/** True when the app runs inside the Capacitor native shell (iOS). */
export function isNativeApp() {
  try {
    return !!Capacitor.isNativePlatform()
  } catch {
    return false
  }
}
