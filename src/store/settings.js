import { create } from 'zustand'

const KEY = 'grind.settings'

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { reminderTime: raw.reminderTime || '20:00' }
  } catch {
    return { reminderTime: '20:00' }
  }
}

export const useSettings = create((set) => ({
  reminderTime: load().reminderTime,
  setReminderTime(time) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ reminderTime: time }))
    } catch {
      /* ignore */
    }
    set({ reminderTime: time })
  },
}))