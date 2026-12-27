import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { isNativeApp } from '../logic/native.js'

export async function lightHaptic() {
  if (!isNativeApp()) return
  try {
    await Haptics.impact({ style: ImpactStyle.Light })
  } catch {
    /* haptics unavailable */
  }
}

export async function successHaptic() {
  if (!isNativeApp()) return
  try {
    await Haptics.notification({ type: NotificationType.Success })
  } catch {
    /* haptics unavailable */
  }
}
