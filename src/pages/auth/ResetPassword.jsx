import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout, { AuthError, inputCls } from './AuthLayout.jsx'
import { useAuth } from '../../store/auth.js'
import Button from '../../components/ui/Button.jsx'

export default function ResetPassword() {
  const { resetPassword, clearError, error, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    if (loading) return
    const { ok } = await resetPassword(email.trim())
    if (ok) setSent(true)
  }

  return (
    <AuthLayout title="Reset password" subtitle="We'll email you a secure link.">
      {sent ? (
        <div className="rounded-2xl border border-line bg-panel p-6 text-center">
          <p className="text-3xl">📬</p>
          <p className="mt-4 text-sm leading-relaxed text-zinc-400">
            If an account exists for <span className="font-semibold text-zinc-200">{email}</span>, a reset link is on
            its way.
          </p>
          <Link to="/login" className="mt-5 inline-block text-sm font-semibold text-brand-300 hover:text-brand-200">
            Back to login →
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="reset-email" className="mb-1.5 block text-xs font-semibold text-zinc-400">
              Email
            </label>
            <input
              id="reset-email"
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
          <AuthError error={error} />
          <Button type="submit" size="lg" className="w-full tracking-wide" disabled={loading}>
            {loading ? 'Sending…' : 'SEND RESET LINK'}
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}