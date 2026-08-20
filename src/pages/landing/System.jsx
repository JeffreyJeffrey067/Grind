import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import Reveal from '../../components/ui/Reveal.jsx'

const STEPS = [
  {
    id: 'goal',
    title: 'Goal',
    num: '01',
    desc: 'One outcome you actually want to change. Not a wish — a target you can be held to.',
    stat: 'What you are changing.',
  },
  {
    id: 'standard',
    title: 'Standard',
    num: '02',
    desc: 'A precise daily requirement that defines what "done" means. No rounding, no vibes.',
    stat: 'The line you hold.',
  },
  {
    id: 'action',
    title: 'Action',
    num: '03',
    desc: 'You execute. A rep, a minute, a page — logged the moment it happens.',
    stat: 'The work, recorded.',
  },
  {
    id: 'evidence',
    title: 'Evidence',
    num: '04',
    desc: 'Every entry becomes a record. Nothing is guessed, padded or celebrated ahead of the facts.',
    stat: 'What you actually produced.',
  },
  {
    id: 'response',
    title: 'Response',
    num: '05',
    desc: 'Grind evaluates the evidence and changes the next demand. The system answers back.',
    stat: 'Cause, then effect.',
  },
]

const RESPONSES = [
  {
    label: 'Standard met',
    tone: 'text-emerald-400',
    border: 'border-emerald-400/20 bg-emerald-400/[0.04]',
    text: 'Held. The demand stays — or steps up once consistency proves it.',
  },
  {
    label: 'Above standard',
    tone: 'text-zinc-100',
    border: 'border-line bg-panel/60',
    text: 'Capacity shown. Progression is earned, never gifted.',
  },
  {
    label: 'Below standard',
    tone: 'text-gold',
    border: 'border-gold/25 bg-gold/[0.04]',
    text: 'Not hidden. The gap is recorded and the repair is made explicit.',
  },
  {
    label: 'Recovery',
    tone: 'text-zinc-400',
    border: 'border-line bg-panel/60',
    text: 'Demand is reduced on purpose. Protect capacity, then return.',
  },
]

export default function System() {
  const reduce = useReducedMotion()
  const [active, setActive] = useState(0)
  const step = STEPS[active]

  return (
    <section id="system" className="relative border-t border-line/60 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">02 — The system</p>
          <h2 className="mt-5 font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-6xl">
            A loop, not a list.
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400">
            Grind turns an intention into a contract. Five steps, one direction — and the last step always changes the
            next one.
          </p>
          <p className="mt-4 max-w-xl font-display text-sm font-bold tracking-wide text-brand-300">
            Your habits don&rsquo;t need more reminders. They need consequences.
          </p>
        </Reveal>

        <div className="mt-14">
          <div className="grid gap-3 sm:grid-cols-5 sm:gap-2">
            {STEPS.map((s, i) => {
              const selected = i === active
              const done = i < active
              return (
                <button
                  key={s.id}
                  onClick={() => setActive(i)}
                  aria-pressed={selected}
                  className={`group relative flex items-center gap-4 rounded-2xl border p-4 text-left transition-all duration-300 sm:flex-col sm:items-start sm:gap-4 sm:p-5 ${
                    selected ? 'border-zinc-500/50 bg-zinc-100/[0.03]' : 'border-line bg-panel/60 hover:border-zinc-600'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="system-active"
                      className="absolute inset-0 rounded-2xl ring-1 ring-zinc-400/30"
                      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30 }}
                    />
                  )}
                  <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-panel2 font-display text-xs font-bold text-zinc-400">
                    {done ? '✓' : s.num}
                  </span>
                  <span className="relative">
                    <span className={`block text-sm font-bold ${selected ? 'text-zinc-50' : 'text-zinc-200'}`}>{s.title}</span>
                    <span className="mt-1 hidden text-xs leading-relaxed text-zinc-500 sm:block">{s.stat}</span>
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-5 min-h-[104px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={step.id}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl border border-line bg-panel p-6 sm:p-8"
              >
                <p className="max-w-3xl text-lg leading-relaxed text-zinc-300">{step.desc}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            {RESPONSES.map((r) => (
              <div key={r.label} className={`rounded-2xl border p-5 ${r.border}`}>
                <p className={`text-[11px] font-bold uppercase tracking-widest ${r.tone}`}>{r.label}</p>
                <p className="mt-2 text-sm leading-relaxed text-zinc-500">{r.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
