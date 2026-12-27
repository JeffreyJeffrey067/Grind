import { create } from 'zustand'

const KEY = 'grind.settings'

function defaults() {
  return {
    reminderTime: '20:00',
    notificationsEnabled: false,
    dailyReminder: true,
    streakWarnings: true,
    overloadReminders: true,
    soundEnabled: false,
  }
}

function load() {
  const base = defaults()
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}')
    return {
      reminderTime: raw.reminderTime || base.reminderTime,
      notificationsEnabled: raw.notificationsEnabled === true,
      dailyReminder: raw.dailyReminder !== false,
      streakWarnings: raw.streakWarnings !== false,
      overloadReminders: raw.overloadReminders !== false,
      soundEnabled: raw.soundEnabled === true,
    }
  } catch {
    return base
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
  soundEnabled: load().soundEnabled,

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
  setSoundEnabled(value) {
    set({ soundEnabled: !!value })
    persist(get())
  },
}))