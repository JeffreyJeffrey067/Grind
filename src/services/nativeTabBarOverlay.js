import { useEffect, useId, useSyncExternalStore } from 'react'

// A Set keeps overlapping overlays correct: the inner dismiss releases only its
// own hold, so the tab bar stays hidden while an outer overlay is still open.
const holds = new Set()
const subscribers = new Set()

function emit() {
  for (const subscriber of subscribers) subscriber()
}

export function holdNativeTabBar(reason) {
  if (holds.has(reason)) return
  holds.add(reason)
  emit()
}

export function releaseNativeTabBar(reason) {
  if (!holds.delete(reason)) return
  emit()
}

export function hasNativeTabBarHold() {
  return holds.size > 0
}

export function subscribeNativeTabBarHolds(subscriber) {
  subscribers.add(subscriber)
  return () => subscribers.delete(subscriber)
}

/** Hold the native tab bar hidden while `active` is true. */
export function useNativeTabBarHold(active, reason) {
  const id = useId()
  const key = `${reason}:${id}`
  useEffect(() => {
    if (!active) return undefined
    holdNativeTabBar(key)
    return () => releaseNativeTabBar(key)
  }, [active, key])
}

/** True while any overlay or the keyboard holds the native tab bar hidden. */
export function useNativeTabBarHolds() {
  return useSyncExternalStore(subscribeNativeTabBarHolds, hasNativeTabBarHold, () => false)
}
