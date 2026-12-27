import { create } from 'zustand'

/** Native tab bar state shown in Settings when opening fails. */
export const useNativeTabBarStatus = create((set) => ({
  status: 'idle',
  error: null,
  setStatus(status, error = null) {
    set({ status, error })
  },
}))
