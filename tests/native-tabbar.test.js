import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

const capacitor = vi.hoisted(() => ({
  isNativePlatform: vi.fn(() => true),
  getPlatform: vi.fn(() => 'ios'),
}))

vi.mock('@capacitor/core', () => ({ Capacitor: capacitor }))
vi.mock('@capacitor/device', () => ({ Device: { getInfo: vi.fn() } }))
vi.mock('@capgo/capacitor-native-navigation', () => ({ NativeNavigation: {} }))

import { isNativeIOS, osMajorVersion, supportsNativeLiquidGlassTabBar } from '../src/logic/native.js'
import { detectNativeTabBarSupport } from '../src/services/nativeCapability.js'
import {
  FALLBACK_TABBAR_SPACE,
  computeTabBarSpace,
  hasOpenConfirmation,
  createNativeTabBarController,
} from '../src/services/nativeTabBar.js'
import {
  holdNativeTabBar,
  releaseNativeTabBar,
  hasNativeTabBarHold,
} from '../src/services/nativeTabBarOverlay.js'
import { isEditableElement } from '../src/services/keyboardGuard.js'

const TABS = [
  { id: 'hoje', title: 'Today', icon: { ios: { sfSymbol: 'bolt' } } },
  { id: 'stats', title: 'Progress', icon: { ios: { sfSymbol: 'chart.line.uptrend.xyaxis' } } },
  { id: 'habits', title: 'Habits', icon: { ios: { sfSymbol: 'square.grid.2x2' } } },
  { id: 'settings', title: 'Settings', icon: { ios: { sfSymbol: 'slider.horizontal.3' } } },
]

const VISIBLE_INSETS = { top: 0, bottom: 0, left: 0, right: 0, tabbarHeight: 0, systemTabbarHeight: 83 }
const HIDDEN_INSETS = { ...VISIBLE_INSETS }

function createMockPlugin() {
  const listeners = new Map()
  let open = false
  const plugin = {
    listeners,
    getPluginVersion: vi.fn(async () => ({ version: '9.2.4' })),
    configure: vi.fn(async () => ({ insets: { ...VISIBLE_INSETS, systemTabbarHeight: 0 } })),
    setNavbar: vi.fn(async () => ({ insets: { ...VISIBLE_INSETS, systemTabbarHeight: 0 } })),
    setTabbar: vi.fn(async (options) => {
      open = !options?.hidden
      return { insets: open ? VISIBLE_INSETS : HIDDEN_INSETS }
    }),
    addListener: vi.fn(async (name, listener) => {
      listeners.set(name, listener)
      return { remove: vi.fn(async () => listeners.delete(name)) }
    }),
  }
  return plugin
}

describe('native tab bar helpers', () => {
  it('parses the real iOS OS version, not the frozen WebView user agent', () => {
    expect(osMajorVersion('27.2.1')).toBe(27)
    expect(osMajorVersion('26.0')).toBe(26)
    expect(osMajorVersion('18.7')).toBe(18)
    expect(osMajorVersion('')).toBeNull()
    expect(osMajorVersion(null)).toBeNull()

    expect(supportsNativeLiquidGlassTabBar('27.2.1')).toBe(true)
    expect(supportsNativeLiquidGlassTabBar('18.7')).toBe(false)
    capacitor.getPlatform.mockReturnValueOnce('android')
    expect(supportsNativeLiquidGlassTabBar('27.2.1')).toBe(false)
    capacitor.isNativePlatform.mockReturnValueOnce(false)
    expect(supportsNativeLiquidGlassTabBar('27.2.1')).toBe(false)
    expect(isNativeIOS()).toBe(true)
  })

  it('detects iOS 26+ through @capacitor/device version info', async () => {
    const getInfo = vi.fn().mockResolvedValue({ platform: 'ios', operatingSystem: 'ios', osVersion: '27.2.1' })
    expect(await detectNativeTabBarSupport({ getInfo })).toMatchObject({
      supported: true,
      major: 27,
      osVersion: '27.2.1',
    })

    getInfo.mockResolvedValueOnce({ platform: 'ios', operatingSystem: 'ios', osVersion: '18.7' })
    expect(await detectNativeTabBarSupport({ getInfo })).toMatchObject({ supported: false, reason: 'os-too-old' })

    getInfo.mockRejectedValueOnce(new Error('bridge unavailable'))
    expect(await detectNativeTabBarSupport({ getInfo })).toMatchObject({
      supported: false,
      error: 'Device.getInfo: bridge unavailable',
    })

    getInfo.mockResolvedValueOnce({ platform: 'ios', operatingSystem: 'ios', osVersion: '' })
    expect(await detectNativeTabBarSupport({ getInfo })).toMatchObject({
      supported: false,
      error: expect.stringContaining('invalid osVersion'),
    })

    capacitor.isNativePlatform.mockReturnValueOnce(false)
    const skipped = vi.fn()
    expect(await detectNativeTabBarSupport({ getInfo: skipped })).toMatchObject({ supported: false, reason: 'unsupported' })
    expect(skipped).not.toHaveBeenCalled()
  })

  it('reserves the real bar height when the plugin reports 0 overlap', () => {
    expect(computeTabBarSpace(VISIBLE_INSETS)).toBe('83px')
    expect(computeTabBarSpace({ bottom: 108, tabbarHeight: 108, systemTabbarHeight: 108 })).toBe('108px')
    expect(computeTabBarSpace({ bottom: 0, tabbarHeight: 0, systemTabbarHeight: 0 })).toBe(FALLBACK_TABBAR_SPACE)
    expect(FALLBACK_TABBAR_SPACE).toBe('calc(49px + env(safe-area-inset-bottom, 0px))')
    expect(computeTabBarSpace(null)).toBe(FALLBACK_TABBAR_SPACE)
  })

  it('requires a native setTabbar response with insets as open confirmation', () => {
    expect(hasOpenConfirmation({ insets: VISIBLE_INSETS })).toBe(true)
    expect(hasOpenConfirmation({ insets: { bottom: 0, tabbarHeight: 0, systemTabbarHeight: 0 } })).toBe(true)
    expect(hasOpenConfirmation({})).toBe(false)
    expect(hasOpenConfirmation(null)).toBe(false)
  })
})

describe('native tab bar holds', () => {
  afterEach(() => {
    releaseNativeTabBar('outer')
    releaseNativeTabBar('inner')
  })

  it('stays held until the last overlay releases', () => {
    expect(hasNativeTabBarHold()).toBe(false)
    holdNativeTabBar('outer')
    holdNativeTabBar('inner')
    expect(hasNativeTabBarHold()).toBe(true)
    releaseNativeTabBar('inner')
    expect(hasNativeTabBarHold()).toBe(true)
    releaseNativeTabBar('outer')
    expect(hasNativeTabBarHold()).toBe(false)
  })
})

describe('keyboard guard', () => {
  it('treats text fields as keyboard targets and ignores controls', () => {
    expect(isEditableElement({ nodeType: 1, tagName: 'INPUT', type: 'text' })).toBe(true)
    expect(isEditableElement({ nodeType: 1, tagName: 'TEXTAREA' })).toBe(true)
    expect(isEditableElement({ nodeType: 1, tagName: 'INPUT', type: 'range' })).toBe(false)
    expect(isEditableElement({ nodeType: 1, tagName: 'BUTTON' })).toBe(false)
    expect(isEditableElement({ nodeType: 1, tagName: 'DIV', isContentEditable: true })).toBe(true)
  })
})

describe('native tab bar controller', () => {
  let controller

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    controller?.dispose()
    controller = null
  })

  it('waits for native confirmation before reporting ready', async () => {
    const plugin = createMockPlugin()
    let resolveOpen
    plugin.setTabbar.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOpen = resolve
        }),
    )
    const ready = []
    const spaces = []
    controller = createNativeTabBarController({
      plugin,
      onReady: (value) => ready.push(value),
      onSpace: (value) => spaces.push(value),
    })

    const started = controller.start({ tabs: TABS, selectedId: 'hoje', hidden: false })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(ready).toEqual([])

    resolveOpen({ insets: VISIBLE_INSETS })
    await started

    expect(plugin.configure).toHaveBeenCalledWith({ contentInsetMode: 'css' })
    expect(plugin.setNavbar).toHaveBeenCalledWith({ hidden: true })
    expect(plugin.setTabbar).toHaveBeenNthCalledWith(1, { tabs: TABS, selectedId: 'hoje' })
    expect(ready).toEqual([true])
    expect(spaces.at(-1)).toBe('83px')
  })

  it('reserves the fallback bar height when the plugin reports zero insets', async () => {
    const plugin = createMockPlugin()
    plugin.setTabbar.mockImplementation(async (options) => ({
      insets: options?.hidden
        ? { bottom: 0, tabbarHeight: 0, systemTabbarHeight: 0 }
        : { bottom: 0, tabbarHeight: 0, systemTabbarHeight: 0 },
    }))
    const ready = []
    const spaces = []
    controller = createNativeTabBarController({
      plugin,
      onReady: (value) => ready.push(value),
      onSpace: (value) => spaces.push(value),
    })

    await controller.start({ tabs: TABS, selectedId: 'hoje', hidden: false })

    expect(ready).toEqual([true])
    expect(spaces.at(-1)).toBe(FALLBACK_TABBAR_SPACE)
  })

  it('keeps the web bar when the native plugin fails to open', async () => {
    const plugin = createMockPlugin()
    plugin.setTabbar.mockRejectedValueOnce(new Error('cannot open'))
    const ready = []
    controller = createNativeTabBarController({ plugin, onReady: (value) => ready.push(value), onError: () => {} })

    await controller.start({ tabs: TABS, selectedId: 'hoje', hidden: false })

    expect(ready).toEqual([])
    expect(plugin.setTabbar).toHaveBeenLastCalledWith({ tabs: TABS, selectedId: 'hoje', hidden: true, animated: false })
  })

  it('soft-hides and restores the bar with the same tabs and selectedId', async () => {
    const plugin = createMockPlugin()
    const spaces = []
    controller = createNativeTabBarController({ plugin, onSpace: (value) => spaces.push(value) })
    await controller.start({ tabs: TABS, selectedId: 'hoje', hidden: false })

    await controller.update({ tabs: TABS, selectedId: 'hoje', hidden: true })
    expect(plugin.setTabbar).toHaveBeenLastCalledWith({ tabs: TABS, selectedId: 'hoje', hidden: true, animated: true })
    expect(spaces.at(-1)).toBe('0px')

    await controller.update({ tabs: TABS, selectedId: 'hoje', hidden: false })
    expect(plugin.setTabbar).toHaveBeenLastCalledWith({ tabs: TABS, selectedId: 'hoje', hidden: false, animated: true })
    expect(spaces.at(-1)).toBe('83px')
  })

  it('updates the selected tab from native tabSelect without sending a redundant setTabbar', async () => {
    const plugin = createMockPlugin()
    const selected = []
    controller = createNativeTabBarController({ plugin, onTabSelect: (id) => selected.push(id) })
    await controller.start({ tabs: TABS, selectedId: 'hoje', hidden: false })
    const callsBefore = plugin.setTabbar.mock.calls.length

    plugin.listeners.get('tabSelect')?.({ id: 'stats', index: 1, title: 'Progress' })
    await controller.update({ tabs: TABS, selectedId: 'stats', hidden: false })

    expect(selected).toEqual(['stats'])
    expect(plugin.setTabbar.mock.calls.length).toBe(callsBefore)
  })

  it('reports a configure failure with its stage and keeps the web bar', async () => {
    const plugin = createMockPlugin()
    plugin.configure.mockRejectedValueOnce(new Error('bad mode'))
    const errors = []
    const ready = []
    controller = createNativeTabBarController({
      plugin,
      onReady: (value) => ready.push(value),
      onError: (error) => errors.push(error),
    })

    await controller.start({ tabs: TABS, selectedId: 'hoje', hidden: false })

    expect(errors[0].message).toBe('configure: bad mode')
    expect(ready).toEqual([])
    expect(plugin.setTabbar).toHaveBeenLastCalledWith({ tabs: TABS, selectedId: 'hoje', hidden: true, animated: false })
  })

  it('restores the bar after an error when the overlay closes', async () => {
    const plugin = createMockPlugin()
    const spaces = []
    const errors = []
    let healthy = 0
    controller = createNativeTabBarController({
      plugin,
      onSpace: (value) => spaces.push(value),
      onHealthy: () => {
        healthy += 1
      },
      onError: (error) => errors.push(error),
    })
    await controller.start({ tabs: TABS, selectedId: 'hoje', hidden: false })
    await controller.update({ tabs: TABS, selectedId: 'hoje', hidden: true })
    const healthyBefore = healthy

    const realSetTabbar = plugin.setTabbar.getMockImplementation()
    plugin.setTabbar.mockImplementationOnce(async () => {
      throw new Error('bridge busy')
    })
    await controller.update({ tabs: TABS, selectedId: 'hoje', hidden: false })
    expect(errors).toHaveLength(1)
    expect(errors[0].message).toBe('setTabbar: bridge busy')
    expect(spaces.at(-1)).toBe('0px')

    plugin.setTabbar.mockImplementation(realSetTabbar)
    await new Promise((resolve) => setTimeout(resolve, 400))

    expect(plugin.setTabbar).toHaveBeenLastCalledWith({ tabs: TABS, selectedId: 'hoje', hidden: false, animated: true })
    expect(spaces.at(-1)).toBe('83px')
    expect(healthy).toBeGreaterThan(healthyBefore)
  })
})
