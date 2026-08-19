import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import Reveal from '../../components/ui/Reveal.jsx'

const STEPS = [
  {
    id: 'habit',
    title: 'Habit',
    num: '01',
    desc: 'A single action you commit to — daily, weekly, or a one-time task. Nothing more.',
    stat: 'One habit. One clear target.',
  },
  {
    id: 'progress',
    title: 'Progress',
    num: '02',
    desc: 'Log it. Every rep, minute, or box checked becomes data instead of a vague memory.',
    stat: 'Every day recorded automatically.',
  },
  {
    id: 'consistency',
    title: 'Consistency',
    num: '03',
    desc: 'Streaks and completion rates show the truth about your week — not your intentions.',
    stat: 'Streaks that survive the hard days.',
  },
  {
    id: 'overload',
    title: 'Progressive overload',
    num: '04',
    desc: 'Grind raises your target as you improve and eases it when you are overloaded. The bar always fits you.',
    stat: 'The bar always fits you.',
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
            A loop, not a to-do list.
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400">
            The Grind engine turns intentions into a repeatable loop. Four steps, one direction.
          </p>
        </Reveal>

        <div className="mt-14">
          <div className="relative grid gap-3 sm:grid-cols-4 sm:gap-2">
            {STEPS.map((s, i) => {
              const selected = i === active
              const done = i < active
              return (
                <button
                  key={s.id}
                  onClick={() => setActive(i)}
                  aria-pressed={selected}
                  className={`group relative flex items-center gap-4 rounded-2xl border p-5 text-left transition-all duration-300 sm:flex-col sm:items-start sm:gap-5 sm:p-6 ${
                    selected
                      ? 'border-brand-400/40 bg-brand-400/[0.06]'
                      : 'border-line bg-panel/60 hover:border-zinc-600'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="system-active"
                      className="absolute inset-0 rounded-2xl ring-1 ring-brand-400/30"
                      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30 }}
                    />
                  )}
                  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-panel2 font-display text-sm font-bold text-zinc-400">
                    {done ? '✓' : s.num}
                  </span>
                  <span className="relative">
                    <span className={`block text-sm font-bold ${selected ? 'text-brand-200' : 'text-zinc-200'}`}>
                      {s.title}
                    </span>
                    <span className="mt-1 hidden text-xs leading-relaxed text-zinc-500 sm:block">
                      {s.stat}
                    </span>
                  </span>
                  {i < STEPS.length - 1 && (
                    <span
                      className="absolute right-2 top-1/2 hidden -translate-y-1/2 text-lg text-zinc-700 sm:block"
                      aria-hidden
                    >
                      →
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div className="mt-5 min-h-[110px]">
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
        </div>
      </div>
    </section>
  )
}