import { create } from 'zustand'
import { supabase, isConfigured } from '../lib/supabase.js'
import { syncWithCloud } from '../services/sync.js'
import { useStore } from './useStore.js'

const LOCAL_USER = { id: 'local-dev', email: 'local@grind.local', app_metadata: {} }
const ONBOARDING_KEY = 'grind.onboarding_completed'

let bootStarted = false

function safeLocalStorage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch { /* vitest environment */ }
  return null
}

function getOnboardingCache() {
  const ls = safeLocalStorage()
  if (!ls) return false
  try {
    return ls.getItem(ONBOARDING_KEY) === 'true'
  } catch {
    return false
  }
}

function setOnboardingCache(completed) {
  const ls = safeLocalStorage()
  if (!ls) return
  try {
    if (completed) {
      ls.setItem(ONBOARDING_KEY, 'true')
    } else {
      ls.removeItem(ONBOARDING_KEY)
    }
  } catch {
    /* ignore */
  }
}

function logAuthEvent(event, meta = {}) {
  try {
    const safe = { event }
    if (meta.pwLen !== undefined) safe.pwLen = meta.pwLen
    if (meta.hasLeadingSpace !== undefined) safe.hasLeadingSpace = meta.hasLeadingSpace
    if (meta.hasTrailingSpace !== undefined) safe.hasTrailingSpace = meta.hasTrailingSpace
    if (meta.emailDomain !== undefined) safe.emailDomain = meta.emailDomain
    if (meta.result !== undefined) safe.result = meta.result
    if (meta.errorCode !== undefined) safe.errorCode = meta.errorCode
    if (meta.errorMsg !== undefined) safe.errorMsg = meta.errorMsg
    console.error(JSON.stringify(safe))
  } catch { /* never let logging break auth */ }
}

export function friendlyAuthError(err) {
  if (!err) return null
  const msg = String(err.message || '').toLowerCase()
  // Network-level failures surface as browser-specific fetch errors
  // (Chrome: "Failed to fetch", Safari: "Load failed", Firefox: "NetworkError…",
  // supabase-js: "Fetch Error"). Translate instead of showing the raw message.
  if (
    msg.includes('failed to fetch') ||
    msg.includes('load failed') ||
    msg.includes('fetch failed') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    (msg.includes('fetch') && msg.includes('error'))
  ) {
    return "Can't reach the server. Check your connection and try again — if it persists, the backend may be temporarily unavailable."
  }
  if (msg.includes('invalid login credentials')) return 'Invalid email or password.'
  if (msg.includes('already registered')) return 'An account with this email already exists.'
  if (msg.includes('password should be at least')) return 'Password must be at least 6 characters.'
  if (msg.includes('email not confirmed')) return 'Confirm your email before signing in.'
  if (msg.includes('user not found')) return 'No account found for this email.'
  if (msg.includes('rate limit')) return 'Too many attempts. Please wait a moment.'
  return err.message || 'Something went wrong. Please try again.'
}

function todayTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export const useAuth = create((set, get) => ({
  user: null,
  profile: null,
  preferences: null,
  session: null,
  initializing: true,
  loading: false,
  error: null,
  localMode: false,

  async init() {
    if (bootStarted) return
    bootStarted = true

    if (!isConfigured() || !supabase) {
      if (import.meta.env.DEV) {
        const onboardingDone = getOnboardingCache()
        set({
          user: LOCAL_USER,
          profile: { id: LOCAL_USER.id, display_name: 'Local', onboarding_completed: onboardingDone },
          preferences: { mantra: 'Do it anyway.' },
          localMode: true,
          initializing: false,
        })
      } else {
        const onboardingDone = getOnboardingCache()
        set({ localMode: false, initializing: false, profile: onboardingDone ? { id: 'local', onboarding_completed: true } : null })
      }
      return
    }

    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        set({ user: null, profile: null, preferences: null, session: null, initializing: false })
        return
      }
      if (session) {
        set({ session, user: session.user })
        get().loadProfile(session.user.id)
      } else if (event === 'INITIAL_SESSION') {
        set({ initializing: false })
      }
    })

    try {
      const { data } = await supabase.auth.getSession()
      if (data.session) {
        set({ session: data.session, user: data.session.user })
        await get().loadProfile(data.session.user.id)
      }
    } catch {
      /* auth boot must never hang: the app keeps working with a null user */
    } finally {
      set({ initializing: false })
    }
  },

  async loadProfile(userId) {
    try {
      let { data: profile } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
      if (!profile) {
        const { data: created } = await supabase
          .from('profiles')
          .upsert({ id: userId, onboarding_completed: false }, { onConflict: 'id' })
          .select()
          .single()
        profile = created
      }

      let { data: preferences } = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle()
      if (!preferences) {
        const { data: created } = await supabase
          .from('user_preferences')
          .upsert({ user_id: userId, mantra: 'Do it anyway.', timezone: todayTimezone() }, { onConflict: 'user_id' })
          .select()
          .single()
        preferences = created
      }

      set({ profile, preferences })
      if (profile && profile.onboarding_completed) {
        setOnboardingCache(true)
      }
      const sync = await syncWithCloud(userId)
      await useStore.getState().refresh()
      set({ lastSync: sync })
    } catch {
      /* profile/cloud availability is best effort; local app keeps working */
    }
  },

  async signIn(email, password) {
    if (!isConfigured() || !supabase) {
      set({ error: 'Cloud accounts are not configured on this build.' })
      return { ok: false }
    }
    logAuthEvent('signin-attempt', {
      pwLen: password.length,
      hasLeadingSpace: password.length > 0 && (password[0] === ' ' || password[0] === '\n' || password[0] === '\r'),
      hasTrailingSpace: password.length > 0 && (password[password.length - 1] === ' ' || password[password.length - 1] === '\n' || password[password.length - 1] === '\r'),
      emailDomain: (email || '').split('@')[1] || 'none',
    })
    set({ loading: true, error: null })
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    logAuthEvent('signin-result', {
      result: error ? 'fail' : 'ok',
      errorCode: error ? 'supabase-error' : undefined,
      errorMsg: error ? String(error.message || '') : undefined,
    })
    if (error || !data.user) {
      set({ loading: false, error: friendlyAuthError(error) })
      return { ok: false }
    }
    set({ session: data.session, user: data.user })
    await get().loadProfile(data.user.id)
    set({ loading: false })
    return { ok: true }
  },

  async signUp(email, password, displayName) {
    if (!isConfigured() || !supabase) {
      set({ error: 'Cloud accounts are not configured on this build.' })
      return { ok: false }
    }
    logAuthEvent('signup-attempt', {
      pwLen: password.length,
      hasLeadingSpace: password.length > 0 && (password[0] === ' ' || password[0] === '\n' || password[0] === '\r'),
      hasTrailingSpace: password.length > 0 && (password[password.length - 1] === ' ' || password[password.length - 1] === '\n' || password[password.length - 1] === '\r'),
      emailDomain: (email || '').split('@')[1] || 'none',
    })
    set({ loading: true, error: null })
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    })
    logAuthEvent('signup-result', {
      result: error ? 'fail' : 'ok',
      errorCode: error ? 'supabase-error' : undefined,
      errorMsg: error ? String(error.message || '') : undefined,
    })
    if (error) {
      set({ loading: false, error: friendlyAuthError(error) })
      return { ok: false }
    }
    if (data.session) {
      set({ session: data.session, user: data.user })
      await get().loadProfile(data.user.id)
      set({ loading: false })
      return { ok: true, needsEmailConfirmation: false }
    }
    set({ loading: false })
    return { ok: true, needsEmailConfirmation: true }
  },

  async resetPassword(email) {
    if (!isConfigured() || !supabase) return { ok: false }
    logAuthEvent('reset-password-attempt', {
      emailDomain: (email || '').split('@')[1] || 'none',
    })
    set({ loading: true, error: null })
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/update-password` : undefined
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
    logAuthEvent('reset-password-result', {
      result: error ? 'fail' : 'ok',
      errorCode: error ? 'supabase-error' : undefined,
      errorMsg: error ? String(error.message || '') : undefined,
    })
    set({ loading: false })
    if (error) set({ error: friendlyAuthError(error) })
    return { ok: !error }
  },

  async updatePassword(newPassword) {
    if (!isConfigured() || !supabase) return { ok: false }
    logAuthEvent('update-password-attempt', {
      pwLen: newPassword.length,
      hasLeadingSpace: newPassword.length > 0 && (newPassword[0] === ' ' || newPassword[0] === '\n' || newPassword[0] === '\r'),
      hasTrailingSpace: newPassword.length > 0 && (newPassword[newPassword.length - 1] === ' ' || newPassword[newPassword.length - 1] === '\n' || newPassword[newPassword.length - 1] === '\r'),
    })
    set({ loading: true, error: null })
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    logAuthEvent('update-password-result', {
      result: error ? 'fail' : 'ok',
      errorCode: error ? 'supabase-error' : undefined,
      errorMsg: error ? String(error.message || '') : undefined,
    })
    set({ loading: false })
    if (error) set({ error: friendlyAuthError(error) })
    return { ok: !error }
  },

  async signOut() {
    try {
      if (isConfigured() && supabase) await supabase.auth.signOut()
    } finally {
      set({ user: null, profile: null, preferences: null, session: null, localMode: false })
    }
  },

  async updateProfile(patch) {
    const { user, profile } = get()
    const merged = profile ? { ...profile, ...patch } : { id: user?.id || LOCAL_USER.id, ...patch }
    if ('onboarding_completed' in patch) {
      setOnboardingCache(patch.onboarding_completed)
    }
    if (!user || !isConfigured() || !supabase) {
      set({ profile: merged })
      return { ok: true }
    }
    const { error } = await supabase
      .from('profiles')
      .update({ ...patch, id: user.id })
      .eq('id', user.id)
    if (error) return { ok: false, error }
    set({ profile: merged })
    return { ok: true }
  },

  async updatePreferences(patch) {
    const { user, preferences } = get()
    if (!user || !isConfigured() || !supabase) {
      set({ preferences: { ...(preferences || {}), ...patch } })
      return { ok: true }
    }
    const { error } = await supabase
      .from('user_preferences')
      .upsert({ user_id: user.id, ...patch }, { onConflict: 'user_id' })
    if (error) return { ok: false, error }
    set({ preferences: { ...(preferences || {}), ...patch } })
    return { ok: true }
  },

  mantra() {
    const prefs = get().preferences
    return (prefs && prefs.mantra) || null
  },

  clearError() {
    set({ error: null })
  },

  __resetBoot() {
    bootStarted = false
  },
}))