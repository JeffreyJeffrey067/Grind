export function nextStepFor(user, profile) {
  if (!user) return '/login'
  if (!profile || !profile.onboarding_completed) return '/onboarding'
  return '/app'
}