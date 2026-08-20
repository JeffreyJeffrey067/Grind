import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'

export default function LegalLayout({ title, updated, children }) {
  const reduce = useReducedMotion()

  useEffect(() => {
    document.title = `${title} — Grind`
  }, [title])

  return (
    <div className="min-h-dvh bg-ink text-zinc-300 antialiased">
      <header className="border-b border-line/60">
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-5">
          <Link to="/" className="font-display text-sm font-extrabold tracking-[0.28em] text-zinc-100">
            GRIND
          </Link>
          <Link to="/" className="text-xs font-semibold text-zinc-500 transition hover:text-zinc-200">
            ← Back
          </Link>
        </div>
      </header>

      <motion.article
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-2xl px-5 py-12 sm:py-16"
      >
        <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">Grind</p>
        <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-zinc-50 sm:text-4xl">
          {title}
        </h1>
        {updated && <p className="mt-3 text-sm text-zinc-500">Last updated: {updated}</p>}
        <div className="mt-10 space-y-10">{children}</div>
      </motion.article>

      <footer className="border-t border-line/40">
        <div className="mx-auto max-w-2xl px-5 py-8">
          <p className="text-xs text-zinc-600">© {new Date().getFullYear()} Grind.</p>
        </div>
      </footer>
    </div>
  )
}

export function Section({ heading, children }) {
  return (
    <section>
      <h2 className="font-display text-lg font-bold tracking-tight text-zinc-100">{heading}</h2>
      <div className="mt-3 space-y-4 text-[15px] leading-relaxed text-zinc-400">{children}</div>
    </section>
  )
}

export function P({ children }) {
  return <p>{children}</p>
}

export function UL({ items }) {
  return (
    <ul className="list-disc space-y-2 pl-5">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  )
}

export function Ph({ value, label }) {
  if (value) return <span className="font-semibold text-zinc-200">{value}</span>
  return (
    <span className="whitespace-nowrap rounded-md border border-dashed border-gold/40 bg-gold/[0.06] px-1.5 py-0.5 font-semibold text-gold">
      [{label}]
    </span>
  )
}
