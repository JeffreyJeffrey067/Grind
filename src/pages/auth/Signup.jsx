import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout, { AuthError, inputCls } from './AuthLayout.jsx'
import { useAuth } from '../../store/auth.js'
import { nextStepFor } from '../../logic/nav.js'
import Button from '../../components/ui/Button.jsx'

export default function Signup() {
  const navigate = useNavigate()
  const { signUp, clearError, error, loading } = useAuth()
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [pwWarning, setPwWarning] = useState(null)

  function checkPasswordSpaces(val) {
    setPassword(val)
    if (val.length > 0 && val.length !== val.trim().length) {
      setPwWarning('Password has leading or trailing spaces. This may prevent login later.')
    } else {
      setPwWarning(null)
    }
  }

  async function onSubmit(e) {
    e.preventDefault()
    if (loading) return
    const { ok, needsEmailConfirmation } = await signUp(email.trim(), password, displayName.trim())
    if (!ok) return
    if (needsEmailConfirmation) {
      setConfirmed(true)
      return
    }
    const { user, profile } = useAuth.getState()
    navigate(nextStepFor(user, profile), { replace: true })
  }

  if (confirmed) {
    return (
      <AuthLayout title="Check your inbox">
        <div className="rounded-2xl border border-line bg-panel p-6 text-center">
          <p className="text-3xl">✉️</p>
          <p className="mt-4 text-sm leading-relaxed text-zinc-400">
            We sent a confirmation link to <span className="font-semibold text-zinc-200">{email}</span>. Confirm your
            email, then log in.
          </p>
          <Link to="/login" className="mt-5 inline-block text-sm font-semibold text-brand-300 hover:text-brand-200">
            Go to login →
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Create your account" subtitle="No lectures. Just the system.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="signup-name" className="mb-1.5 block text-xs font-semibold text-zinc-400">
            Display name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value)
              clearError()
            }}
            className={inputCls}
            placeholder="Your name"
          />
        </div>
        <div>
          <label htmlFor="signup-email" className="mb-1.5 block text-xs font-semibold text-zinc-400">
            Email
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              clearError()
            }}
            className={inputCls}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <label htmlFor="signup-password" className="mb-1.5 block text-xs font-semibold text-zinc-400">
            Password
          </label>
          <input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => {
              checkPasswordSpaces(e.target.value)
              clearError()
            }}
            className={inputCls}
            placeholder="At least 6 characters"
          />
          {pwWarning && (
            <p className="mt-1.5 text-[11px] font-semibold text-amber-400">{pwWarning}</p>
          )}
        </div>

        <AuthError error={error} />

        <Button type="submit" size="lg" className="w-full tracking-wide" disabled={loading}>
          {loading ? 'Creating…' : 'CREATE ACCOUNT'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-500">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-brand-300 hover:text-brand-200">
          Log in
        </Link>
      </p>
    </AuthLayout>
  )
}