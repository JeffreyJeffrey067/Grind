import { create } from 'zustand'

const KEY = 'grind.settings'

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}')
    return {
      reminderTime: raw.reminderTime || '20:00',
      notificationsEnabled: raw.notificationsEnabled === true,
      dailyReminder: raw.dailyReminder !== false,
      streakWarnings: raw.streakWarnings !== false,
      overloadReminders: raw.overloadReminders !== false,
    }
  } catch {
    return { reminderTime: '20:00' }
  }
}

function persist(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* ignore */
  }
}

export const useSettings = create((set, get) => ({
  reminderTime: load().reminderTime,
  notificationsEnabled: load().notificationsEnabled,
  dailyReminder: load().dailyReminder,
  streakWarnings: load().streakWarnings,
  overloadReminders: load().overloadReminders,

  setReminderTime(time) {
    set({ reminderTime: time })
    persist(get())
  },
  setNotificationsEnabled(value) {
    set({ notificationsEnabled: !!value })
    persist(get())
  },
  setDailyReminder(value) {
    set({ dailyReminder: !!value })
    persist(get())
  },
  setStreakWarnings(value) {
    set({ streakWarnings: !!value })
    persist(get())
  },
  setOverloadReminders(value) {
    set({ overloadReminders: !!value })
    persist(get())
  },
}))