import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout, { AuthError, inputCls } from './AuthLayout.jsx'
import { useAuth } from '../../store/auth.js'
import Button from '../../components/ui/Button.jsx'

export default function UpdatePassword() {
  const navigate = useNavigate()
  const { updatePassword, clearError, error, loading, user } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [mismatch, setMismatch] = useState(null)
  const [pwWarning, setPwWarning] = useState(null)

  function checkPasswordSpaces(val) {
    setPassword(val)
    if (val.length > 0 && val.length !== val.trim().length) {
      setPwWarning('Password has leading or trailing spaces. This may prevent login later.')
    } else {
      setPwWarning(null)
    }
  }

  if (!user) {
    return (
      <AuthLayout title="Link expired">
        <p className="text-sm leading-relaxed text-zinc-500">
          This password link isn&rsquo;t active. Request a new one to continue.
        </p>
        <Link to="/reset-password" className="mt-5 inline-block text-sm font-semibold text-brand-300 hover:text-brand-200">
          Request a new link →
        </Link>
      </AuthLayout>
    )
  }

  async function onSubmit(e) {
    e.preventDefault()
    setMismatch(null)
    if (password.length < 6) {
      setMismatch('Password must be at least 6 characters.')
      return
    }
    if (password !== confirm) {
      setMismatch('Passwords do not match.')
      return
    }
    const { ok } = await updatePassword(password)
    if (ok) navigate('/app', { replace: true })
  }

  return (
    <AuthLayout title="Set a new password" subtitle="Choose something you'll remember.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="new-password" className="mb-1.5 block text-xs font-semibold text-zinc-400">
            New password
          </label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => {
              checkPasswordSpaces(e.target.value)
              clearError()
              setMismatch(null)
            }}
            className={inputCls}
            placeholder="At least 6 characters"
          />
          {pwWarning && (
            <p className="mt-1.5 text-[11px] font-semibold text-amber-400">{pwWarning}</p>
          )}
        </div>
        <div>
          <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-semibold text-zinc-400">
            Confirm password
          </label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value)
              clearError()
              setMismatch(null)
            }}
            className={inputCls}
            placeholder="Repeat it"
          />
        </div>
        <AuthError error={error || mismatch} />
        <Button type="submit" size="lg" className="w-full tracking-wide" disabled={loading}>
          {loading ? 'Updating…' : 'UPDATE PASSWORD'}
        </Button>
      </form>
    </AuthLayout>
  )
}