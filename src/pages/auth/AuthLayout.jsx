import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { isConfigured } from '../../lib/supabase.js'

export const inputCls =
  'w-full rounded-xl border border-line bg-panel2 px-4 py-3 text-base text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-brand-400/70 focus:ring-2 focus:ring-brand-400/20'

export function AuthError({ error }) {
  if (!error) return null
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm font-medium text-rose-300"
    >
      {error}
    </div>
  )
}

export default function AuthLayout({ title, subtitle, children }) {
  const reduce = useReducedMotion()

  useEffect(() => {
    document.title = `${title} — Grind`
  }, [title])

  if (!isConfigured()) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-ink px-6">
        <div className="w-full max-w-md rounded-3xl border border-line bg-panel p-8 text-center">
          <p className="font-display text-sm font-extrabold tracking-[0.3em] text-brand-400">GRIND</p>
          <h1 className="mt-6 text-xl font-extrabold text-zinc-100">Cloud not configured</h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-500">
            Set <code className="rounded bg-panel2 px-1.5 py-0.5 text-xs text-brand-300">VITE_SUPABASE_URL</code> and{' '}
            <code className="rounded bg-panel2 px-1.5 py-0.5 text-xs text-brand-300">VITE_SUPABASE_ANON_KEY</code> to
            enable accounts and sync.
          </p>
          <Link to="/" className="mt-6 inline-block text-sm font-semibold text-brand-300 hover:text-brand-200">
            ← Back to Grind
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex min-h-dvh flex-col bg-ink">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div
          className="absolute left-1/2 top-0 h-[380px] w-[620px] -translate-x-1/2 rounded-full"
          style={{ background: 'radial-gradient(closest-side, rgba(167,139,250,0.07), transparent 70%)' }}
        />
      </div>

      <header className="relative z-10 flex h-16 items-center justify-center">
        <Link to="/" className="font-display text-sm font-extrabold tracking-[0.3em] text-zinc-100">
          GRIND
        </Link>
      </header>

      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-16"
      >
        <div className="w-full max-w-sm">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-zinc-50">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-zinc-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </motion.div>
    </div>
  )
}