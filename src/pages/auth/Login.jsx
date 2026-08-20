import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout, { AuthError, inputCls } from './AuthLayout.jsx'
import { useAuth } from '../../store/auth.js'
import { nextStepFor } from '../../logic/nav.js'
import Button from '../../components/ui/Button.jsx'

export default function Login() {
  const navigate = useNavigate()
  const { signIn, clearError, error, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function onSubmit(e) {
    e.preventDefault()
    if (loading) return
    const { ok } = await signIn(email.trim(), password)
    if (ok) {
      const { user, profile } = useAuth.getState()
      navigate(nextStepFor(user, profile), { replace: true })
    }
  }

  return (
    <AuthLayout title="Log in" subtitle="The record is still there. Get back to work.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-zinc-400">
            Email
          </label>
          <input
            id="login-email"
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
          <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-zinc-400">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              clearError()
            }}
            className={inputCls}
            placeholder="••••••••"
          />
        </div>

        <div className="flex justify-end">
          <Link to="/reset-password" className="text-xs font-semibold text-brand-300 hover:text-brand-200">
            Forgot password?
          </Link>
        </div>

        <AuthError error={error} />

        <Button type="submit" size="lg" className="w-full tracking-wide" disabled={loading}>
          {loading ? 'Signing in…' : 'LOG IN'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-500">
        New here?{' '}
        <Link to="/signup" className="font-semibold text-brand-300 hover:text-brand-200">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  )
}