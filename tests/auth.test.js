import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import 'fake-indexeddb/auto'

let configured = true
let signInBehavior = 'ok'
let signUpBehavior = 'session'

const mockSupabase = {
  auth: {
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: () => {} } } })),
    getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
    signInWithPassword: vi.fn(async ({ email, password }) => {
      if (signInBehavior === 'error') {
        return { data: { user: null }, error: { message: 'Invalid login credentials' } }
      }
      return { data: { user: { id: 'u1', email } }, error: null }
    }),
    signUp: vi.fn(async ({ email, password }) => {
      if (signUpBehavior === 'confirm') {
        return { data: { user: { id: 'u2', email }, session: null }, error: null }
      }
      return { data: { user: { id: 'u2', email }, session: { user: { id: 'u2' } } }, error: null }
    }),
    signOut: vi.fn(async () => ({ error: null })),
    resetPasswordForEmail: vi.fn(async () => ({ error: null })),
    updateUser: vi.fn(async () => ({ error: null })),
  },
  from(table) {
    const rows =
      table === 'profiles'
        ? [{ id: 'u1', display_name: 'Ana', onboarding_completed: false }]
        : [{ user_id: 'u1', mantra: 'Do it anyway.' }]
    const q = {
      then: (resolve) => resolve({ data: rows, error: null }),
      maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
      single: async () => ({ data: rows[0] ?? null, error: null }),
    }
    return {
      select: () => ({ eq: () => q }),
      upsert: async (row) => ({ data: [row], error: null }),
      update: () => ({ eq: async () => ({ error: null }) }),
    }
  },
}

vi.mock('../src/lib/supabase.js', () => ({
  supabase: mockSupabase,
  isConfigured: () => configured,
}))

const { useAuth } = await import('../src/store/auth.js')

async function reset() {
  configured = true
  signInBehavior = 'ok'
  signUpBehavior = 'session'
  try { localStorage && localStorage.removeItem('grind.onboarding_completed') } catch { /* ignore */ }
  mockSupabase.auth.onAuthStateChange.mockClear()
  mockSupabase.auth.signInWithPassword.mockClear()
  mockSupabase.auth.signUp.mockClear()
  mockSupabase.auth.signOut.mockClear()
  useAuth.getState().__resetBoot()
  useAuth.setState({
    user: null,
    profile: null,
    preferences: null,
    session: null,
    initializing: true,
    loading: false,
    error: null,
    localMode: false,
  })
}

describe('auth store — sign in', () => {
  beforeEach(reset)

  it('signs in and loads the profile', async () => {
    const res = await useAuth.getState().signIn('ana@grind.app', 'secret123')
    expect(res.ok).toBe(true)
    expect(useAuth.getState().user.id).toBe('u1')
    expect(useAuth.getState().profile).toMatchObject({ id: 'u1', onboarding_completed: false })
    expect(useAuth.getState().preferences.mantra).toBe('Do it anyway.')
  })

  it('surfaces a friendly error for invalid credentials', async () => {
    signInBehavior = 'error'
    const res = await useAuth.getState().signIn('ana@grind.app', 'wrong')
    expect(res.ok).toBe(false)
    expect(useAuth.getState().error).toBe('Invalid email or password.')
    expect(useAuth.getState().user).toBeNull()
  })

  it('exposes the mantra via the mantra() helper', async () => {
    await useAuth.getState().signIn('ana@grind.app', 'secret123')
    expect(useAuth.getState().mantra()).toBe('Do it anyway.')
  })
})

describe('auth store — sign up', () => {
  beforeEach(reset)

  it('creates an account and proceeds when a session is returned', async () => {
    const res = await useAuth.getState().signUp('b@grind.app', 'secret123', 'Bia')
    expect(res.ok).toBe(true)
    expect(res.needsEmailConfirmation).toBe(false)
    expect(useAuth.getState().user.id).toBe('u2')
    expect(mockSupabase.auth.signUp).toHaveBeenCalledWith({
      email: 'b@grind.app',
      password: 'secret123',
      options: { data: { display_name: 'Bia' } },
    })
  })

  it('reports when email confirmation is required', async () => {
    signUpBehavior = 'confirm'
    const res = await useAuth.getState().signUp('b@grind.app', 'secret123', 'Bia')
    expect(res.ok).toBe(true)
    expect(res.needsEmailConfirmation).toBe(true)
  })
})

describe('auth store — local development mode', () => {
  beforeEach(reset)

  it('boots into a local-only session when cloud is not configured', async () => {
    configured = false
    // Simulate first-time user (no onboarding cache)
    await useAuth.getState().init()
    const s = useAuth.getState()
    expect(s.localMode).toBe(true)
    expect(s.user.id).toBe('local-dev')
    // Without prior cache, onboarding_completed is false in DEV
    expect(s.profile.onboarding_completed).toBe(false)
    expect(s.initializing).toBe(false)
  })

  it('signs out and clears the session', async () => {
    useAuth.setState({
      user: { id: 'local-dev' },
      profile: { id: 'local-dev', display_name: 'Local', onboarding_completed: true },
      preferences: { mantra: 'Do it anyway.' },
      localMode: true,
    })
    await useAuth.getState().signOut()
    expect(useAuth.getState().user).toBeNull()
    expect(useAuth.getState().profile).toBeNull()
    expect(useAuth.getState().localMode).toBe(false)
  })

  it('clears the local session even when remote logout fails', async () => {
    useAuth.setState({
      user: { id: 'u1' },
      profile: { id: 'u1', onboarding_completed: true },
      preferences: { mantra: 'Do it anyway.' },
      localMode: false,
    })
    mockSupabase.auth.signOut.mockRejectedValueOnce(new Error('offline'))

    await expect(useAuth.getState().signOut()).rejects.toThrow('offline')
    expect(useAuth.getState().user).toBeNull()
    expect(useAuth.getState().profile).toBeNull()
    expect(useAuth.getState().preferences).toBeNull()
  })
})

describe('auth store — password helpers', () => {
  beforeEach(reset)

  it('requests a password reset for an email', async () => {
    const res = await useAuth.getState().resetPassword('ana@grind.app')
    expect(res.ok).toBe(true)
  })

  it('updates the password', async () => {
    const res = await useAuth.getState().updatePassword('newsecret123')
    expect(res.ok).toBe(true)
  })

  it('updates profile and preferences locally', async () => {
    await useAuth.getState().signIn('ana@grind.app', 'secret123')
    await useAuth.getState().updateProfile({ display_name: 'Ana Costa' })
    expect(useAuth.getState().profile.display_name).toBe('Ana Costa')
    await useAuth.getState().updatePreferences({ mantra: 'One more day.' })
    expect(useAuth.getState().preferences.mantra).toBe('One more day.')
  })
})

describe('onboarding persistence regression', () => {
  beforeEach(reset)

  it('updateProfile sets onboarding_completed correctly in local mode', async () => {
    configured = false
    await useAuth.getState().init()
    expect(useAuth.getState().profile.onboarding_completed).toBe(false)
    await useAuth.getState().updateProfile({ display_name: 'Test', onboarding_completed: true })
    expect(useAuth.getState().profile.onboarding_completed).toBe(true)
    // The updateProfile function also calls setOnboardingCache internally
    // which is the key to persistence across reloads
  })

  it('init starts with onboarding_completed=false when no cache exists', async () => {
    configured = false
    await useAuth.getState().init()
    expect(useAuth.getState().profile).not.toBeNull()
    expect(useAuth.getState().profile.onboarding_completed).toBe(false)
  })
})

// ── REGRESSION: password space detection & safe logging ──

describe('auth store — safe logging never exposes password', () => {
  let logs
  let origError
  beforeEach(async () => {
    await reset()
    logs = []
    origError = console.error
    console.error = (s) => logs.push(String(s))
  })
  afterEach(() => {
    console.error = origError
  })

  it('signIn logs pwLen and space flags but never the password itself', async () => {
    await useAuth.getState().signIn('ana@grind.app', ' secret123 ')
    const joined = logs.join(' ')
    expect(joined).not.toContain('secret123')
    expect(joined).not.toContain(' secret123')
    expect(joined).toContain('"pwLen":11')
    expect(joined).toContain('"hasLeadingSpace":true')
    expect(joined).toContain('"hasTrailingSpace":true')
    expect(joined).toContain('"emailDomain":"grind.app"')
  })

  it('signUp logs pwLen and space flags but never the password', async () => {
    await useAuth.getState().signUp('c@grind.app', 'mysecret', 'Carlos')
    const joined = logs.join(' ')
    expect(joined).not.toContain('mysecret')
    expect(joined).toContain('"signup-attempt"')
    expect(joined).toContain('"pwLen":8')
    expect(joined).toContain('"hasLeadingSpace":false')
    expect(joined).toContain('"hasTrailingSpace":false')
  })

  it('updatePassword logs pwLen and space flags but never the actual password', async () => {
    await useAuth.getState().updatePassword('  p@ss  ')
    const joined = logs.join(' ')
    expect(joined).not.toContain('p@ss')
    expect(joined).not.toContain('  p@ss  ')
    expect(joined).toContain('"pwLen":8')
    expect(joined).toContain('"hasLeadingSpace":true')
    expect(joined).toContain('"hasTrailingSpace":true')
  })

  it('resetPassword never logs the email address, only the domain', async () => {
    await useAuth.getState().resetPassword('someone@gmail.com')
    const joined = logs.join(' ')
    expect(joined).not.toContain('someone')
    expect(joined).not.toContain('someone@gmail.com')
    expect(joined).toContain('"emailDomain":"gmail.com"')
  })

  it('signIn with trailing space logs both space flags correctly', async () => {
    // Simulate password copied from clipboard with trailing newline
    await useAuth.getState().signIn('ana@grind.app', 'correcthorse\n')
    const joined = logs.join(' ')
    expect(joined).toContain('"hasTrailingSpace":true')
    expect(joined).not.toContain('correcthorse')
  })

  it('updatePassword result logs success/failure without exposing credentials', async () => {
    await useAuth.getState().updatePassword('a-good-password')
    const joined = logs.join(' ')
    expect(joined).toContain('"event":"update-password-result"')
    expect(joined).toContain('"result":"ok"')
    expect(joined).not.toContain('a-good-password')
  })
})