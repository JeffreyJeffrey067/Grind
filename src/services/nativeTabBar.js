import { NativeNavigation } from '@capgo/capacitor-native-navigation'

// The iOS system tab bar is 49pt tall before the home-indicator inset. When the
// plugin reports no usable height, reserve 49px + env(safe-area-inset-bottom)
// (83px on an iPhone with a 34pt home indicator), not only the inset.
export const FALLBACK_TABBAR_BAR_PX = 49
export const FALLBACK_TABBAR_SPACE = `calc(${FALLBACK_TABBAR_BAR_PX}px + env(safe-area-inset-bottom, 0px))`

const MAX_RETRIES = 5

function formatError(error) {
  return error instanceof Error ? error.message : String(error)
}

async function runStage(stage, fn) {
  try {
    return await fn()
  } catch (error) {
    throw new Error(`${stage}: ${formatError(error)}`)
  }
}

function positive(value) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * Space to keep clear under the content when the native tab bar is visible.
 * Prefer the plugin's overlap inset; under the iOS 26 system-hosted tab bar
 * that inset is 0, so use `systemTabbarHeight` (bar + home indicator). If all
 * values are 0, reserve the system bar height plus the safe-area inset.
 */
export function computeTabBarSpace(insets) {
  const overlap = Math.max(positive(insets?.tabbarHeight), positive(insets?.bottom))
  if (overlap > 0) return `${overlap}px`
  const system = positive(insets?.systemTabbarHeight)
  if (system > 0) return `${system}px`
  return FALLBACK_TABBAR_SPACE
}

/** A successful native setTabbar response confirms the bar opened. */
export function hasOpenConfirmation(response) {
  return !!response && typeof response === 'object' && !!response.insets && typeof response.insets === 'object'
}

function snapshot(value) {
  if (!value) return null
  return {
    tabs: value.tabs || [],
    selectedId: value.selectedId,
    hidden: !!value.hidden,
  }
}

function sameState(a, b) {
  if (!a || !b) return false
  return a.hidden === b.hidden && a.selectedId === b.selectedId && JSON.stringify(a.tabs) === JSON.stringify(b.tabs)
}

/**
 * Owns the native iOS tab bar lifecycle. The bar is only shown after the
 * native plugin confirms it opened; the web tab bar stays until then.
 */
export function createNativeTabBarController({ plugin = NativeNavigation, onTabSelect, onReady, onSpace, onHealthy, onError } = {}) {
  let disposed = false
  let started = false
  let failed = false
  let ready = false
  let desired = null
  let applied = null
  let handles = []
  let listenersAttached = false
  let queue = Promise.resolve()
  let retryTimer = null
  let retries = 0

  function reportError(error) {
    if (onError) onError(error)
    else console.warn('[native-tabbar]', error)
  }

  function emitSpace(value) {
    if (onSpace) onSpace(value)
  }

  function emitReady(value) {
    if (ready === value) return
    ready = value
    if (onReady) onReady(value)
  }

  function emitHealthy() {
    if (onHealthy) onHealthy()
  }

  function detachListeners() {
    listenersAttached = false
    const list = handles
    handles = []
    for (const handle of list) {
      try {
        const result = handle?.remove?.()
        if (result && typeof result.catch === 'function') result.catch(() => {})
      } catch {
        /* listener already gone */
      }
    }
  }

  function enqueue(task) {
    queue = queue.then(task).catch((error) => reportError(error))
    return queue
  }

  async function attachListeners() {
    if (listenersAttached) return
    listenersAttached = true
    handles.push(
      await plugin.addListener('tabSelect', (event) => {
        const id = event?.id
        if (!id || disposed) return
        // The native bar already selected this tab. Keep the controller state
        // in sync so the React re-render does not send a redundant setTabbar.
        if (desired && desired.selectedId !== id) desired = { ...desired, selectedId: id }
        if (applied && applied.selectedId !== id) applied = { ...applied, selectedId: id }
        if (onTabSelect) onTabSelect(id)
      }),
    )
    handles.push(
      await plugin.addListener('safeAreaChanged', (event) => {
        if (disposed || !ready || !desired || desired.hidden) return
        if (!applied || applied.hidden) return
        emitSpace(computeTabBarSpace(event?.insets))
      }),
    )
  }

  function fallBackToWebBar() {
    if (failed) return
    failed = true
    detachListeners()
    emitSpace('0px')
    emitReady(false)
    try {
      const result = plugin.setTabbar({ tabs: desired?.tabs || [], selectedId: desired?.selectedId, hidden: true, animated: false })
      if (result && typeof result.catch === 'function') result.catch(() => {})
    } catch {
      /* the web tab bar is still available */
    }
  }

  function scheduleRetry() {
    if (retryTimer || disposed || failed) return
    if (retries >= MAX_RETRIES) {
      fallBackToWebBar()
      return
    }
    const delay = Math.min(2000, 300 * 2 ** retries)
    retries += 1
    retryTimer = setTimeout(() => {
      retryTimer = null
      enqueue(sync)
    }, delay)
  }

  async function sync() {
    if (disposed || failed || !ready || !desired) return
    if (sameState(desired, applied)) return
    const want = snapshot(desired)
    const wasHidden = applied ? applied.hidden : true
    const options = { tabs: want.tabs, selectedId: want.selectedId, hidden: want.hidden }
    // Soft-hide/show with animation so the iOS 26 tab controller and hosted
    // WebView stay mounted; also keep repeated hidden updates in that mode.
    if (want.hidden || wasHidden) options.animated = true
    try {
      const result = await runStage('setTabbar', () => plugin.setTabbar(options))
      if (disposed || failed) return
      applied = want
      retries = 0
      emitHealthy()
      if (want.hidden) emitSpace('0px')
      else emitSpace(computeTabBarSpace(result?.insets))
      if (!sameState(desired, applied)) enqueue(sync)
    } catch (error) {
      reportError(error)
      if (!disposed && !failed && desired && !sameState(desired, applied)) scheduleRetry()
    }
  }

  function start(initial) {
    desired = snapshot(initial) || desired
    if (started || disposed || failed) return queue
    started = true
    enqueue(async () => {
      try {
        const version = await runStage('getPluginVersion', () => plugin.getPluginVersion())
        if (!version || !version.version || version.version === 'web') {
          throw new Error('getPluginVersion: native navigation plugin is not available')
        }
        // No colors, glass or background hints: the bar uses the system look.
        await runStage('configure', () => plugin.configure({ contentInsetMode: 'css' }))
        await runStage('setNavbar', () => plugin.setNavbar({ hidden: true }))
        await runStage('addListener', () => attachListeners())
        if (disposed) return
        const base = snapshot(desired) || { tabs: [], selectedId: undefined, hidden: false }
        const result = await runStage('setTabbar', () =>
          plugin.setTabbar({ tabs: base.tabs, selectedId: base.selectedId }),
        )
        if (disposed) return
        if (!hasOpenConfirmation(result)) {
          throw new Error('setTabbar: native tab bar did not confirm it opened')
        }
        applied = { tabs: base.tabs, selectedId: base.selectedId, hidden: false }
        emitReady(true)
        emitSpace(computeTabBarSpace(result?.insets))
        emitHealthy()
        if (!sameState(desired, applied)) await sync()
      } catch (error) {
        reportError(error)
        failed = true
        detachListeners()
        emitSpace('0px')
        emitReady(false)
        try {
          const result = plugin.setTabbar({ tabs: desired?.tabs || [], selectedId: desired?.selectedId, hidden: true, animated: false })
          if (result && typeof result.catch === 'function') result.catch(() => {})
        } catch {
          /* plugin unavailable: keep the web tab bar */
        }
      }
    })
    return queue
  }

  function update(next) {
    desired = snapshot(next)
    if (disposed || failed || !started) return undefined
    if (!ready) return undefined
    return enqueue(sync)
  }

  function dispose() {
    disposed = true
    if (retryTimer) clearTimeout(retryTimer)
    retryTimer = null
    detachListeners()
  }

  return { start, update, dispose }
}
