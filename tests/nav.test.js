import { describe, it, expect, beforeEach } from 'vitest'
import { nextStepFor } from '../src/logic/nav.js'

describe('nextStepFor — routing decisions', () => {
  it('redirects an unauthenticated visitor to login', () => {
    expect(nextStepFor(null, null)).toBe('/login')
    expect(nextStepFor(undefined, undefined)).toBe('/login')
  })

  it('sends a user with incomplete onboarding to onboarding', () => {
    const user = { id: 'u1' }
    expect(nextStepFor(user, { id: 'u1', onboarding_completed: false })).toBe('/onboarding')
    expect(nextStepFor(user, null)).toBe('/onboarding')
  })

  it('sends a completed user straight to the dashboard', () => {
    const user = { id: 'u1' }
    expect(nextStepFor(user, { id: 'u1', onboarding_completed: true })).toBe('/app')
  })

  it('never routes back to onboarding once completed', () => {
    const user = { id: 'u1' }
    const profile = { id: 'u1', onboarding_completed: true }
    const first = nextStepFor(user, profile)
    const second = nextStepFor(user, profile)
    expect(first).toBe('/app')
    expect(second).toBe('/app')
  })
})

describe('friendlyAuthError mapping', () => {
  const { friendlyAuthError } = require('../src/store/auth.js')
  it('maps common supabase errors to friendly messages', () => {
    expect(friendlyAuthError({ message: 'Invalid login credentials' })).toBe('Invalid email or password.')
    expect(friendlyAuthError({ message: 'User already registered' })).toContain('already exists')
    expect(friendlyAuthError({ message: 'Password should be at least 6 characters.' })).toContain('6 characters')
    expect(friendlyAuthError({ message: 'Email not confirmed' })).toContain('Confirm your email')
  })

  it('falls back to the raw message', () => {
    expect(friendlyAuthError({ message: 'Network error' })).toBe('Network error')
    expect(friendlyAuthError(null)).toBeNull()
  })
})