import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../store/auth.js'
import LoadingScreen from './LoadingScreen.jsx'

function isOnboardingDone() {
  try {
    return localStorage.getItem('grind.onboarding_completed') === 'true'
  } catch {
    return false
  }
}

export function RequireAuth({ children }) {
  const { user, initializing } = useAuth()
  const location = useLocation()
  if (initializing) return <LoadingScreen />
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  return children
}

export function RequireGuest({ children }) {
  const { user, initializing } = useAuth()
  if (initializing) return <LoadingScreen />
  if (user) return <Navigate to="/app" replace />
  return children
}

export function OnboardingGate({ children }) {
  const { user, profile, initializing } = useAuth()
  if (initializing) return <LoadingScreen />
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.onboarding_completed) return <Navigate to="/app" replace />
  if (isOnboardingDone()) return <Navigate to="/app" replace />
  return children
}

export function AppGate({ children }) {
  const { user, profile, initializing } = useAuth()
  if (initializing) return <LoadingScreen />
  if (!user) return <Navigate to="/login" replace />
  if (profile && profile.onboarding_completed) return children
  if (isOnboardingDone()) return children
  return <Navigate to="/onboarding" replace />
}