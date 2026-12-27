import { Device } from '@capacitor/device'
import { isNativeIOS, osMajorVersion, supportsNativeLiquidGlassTabBar } from '../logic/native.js'

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Detect native tab bar support from the real iOS version reported by
 * @capacitor/device. The WebView user agent cannot be used: WebKit freezes
 * its OS token at 18.x on iOS 26+.
 *
 * Returns { supported, osVersion?, major?, reason?, error? }.
 */
export async function detectNativeTabBarSupport({ getInfo = () => Device.getInfo() } = {}) {
  if (!isNativeIOS()) return { supported: false, reason: 'unsupported' }
  let info
  try {
    info = await getInfo()
  } catch (error) {
    return { supported: false, error: `Device.getInfo: ${errorMessage(error)}` }
  }
  if (!info || info.platform !== 'ios') return { supported: false, reason: 'unsupported' }
  const major = osMajorVersion(info.osVersion)
  if (major == null) {
    return { supported: false, error: `Device.getInfo: invalid osVersion "${info.osVersion ?? ''}"` }
  }
  const supported = supportsNativeLiquidGlassTabBar(info.osVersion)
  return { supported, osVersion: info.osVersion, major, reason: supported ? 'supported' : 'os-too-old' }
}
