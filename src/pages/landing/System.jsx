import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion, useTransform } from 'framer-motion'
import { Ghost, MaskLines, useActiveStep, usePin } from './anim.jsx'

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

// The mechanism: five nodes arranged in a V across the viewport, spread out so
// the entire plane of the pin is engaged (no dead black corners).
const NODE_LEFT = [3, 26, 49, 72, 97]
const NODE_TOP = [66, 46, 32, 46, 66]

export default function System() {
  const reduce = useReducedMotion()
  const { ref, scrollYProgress: p, active: pinned, height } = usePin('340vh')

  // Scroll drives the loop on desktop; clicks override until the next scroll.
  const scrollStep = useActiveStep(p, STEPS.length)
  const [over, setOver] = useState(null)
  useEffect(() => {
    if (over == null) return undefined
    const t = setTimeout(() => setOver(null), 2400)
    return () => clearTimeout(t)
  }, [over])
  const active = over ?? (pinned ? scrollStep : 0)
  const step = STEPS[active]

  const lineProgress = useTransform(p, [0.02, 0.92], [0, 1])

  // Persistent environmental fill — keeps every frame of the pin alive.
  const ghostW = useTransform(p, [0, 1], ['2vw', '-12vw'])
  const tickY = useTransform(p, [0, 1], ['0%', '100%'])

  const responses = (
    <div className="grid gap-3 sm:grid-cols-4">
      {RESPONSES.map((r) => (
        <motion.div
          key={r.label}
          whileHover={reduce ? undefined : { y: -3 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className={`rounded-2xl border p-4 ${r.border}`}
        >
          <p className={`text-[11px] font-bold uppercase tracking-widest ${r.tone}`}>{r.label}</p>
          <p className="mt-2 text-sm leading-relaxed text-zinc-500">{r.text}</p>
        </motion.div>
      ))}
    </div>
  )

  const stage = (
    <div className="relative h-full w-full">
      {/* Oversized active-step ghost — fills the void behind the mechanism */}
      <motion.p
        style={{ x: ghostW, translateX: '-50%', translateY: '-50%' }}
        className="pointer-events-none absolute left-1/2 top-[56%] select-none whitespace-nowrap font-display text-[22vw] font-extrabold uppercase leading-none tracking-tighter text-zinc-800/25"
        aria-hidden
      >
        {step.title}
      </motion.p>

      {/* Left-edge loop trace — travels the pin so the left band is never empty */}
      <motion.div style={{ opacity: 0.5 }} aria-hidden className="pointer-events-none absolute left-[2.4vw] top-[16vh] bottom-[16vh] hidden lg:block">
        <div className="relative h-full w-px bg-line">
          <motion.span style={{ top: tickY }} className="absolute -left-[2px] h-[6px] w-[6px] rounded-full bg-brand-400/50" />
        </div>
      </motion.div>

      {/* Chapter header — top left */}
      <div className="absolute left-[4vw] top-[6vh] max-w-sm">
        <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">02 — The system</p>
        <h2 className="mt-3 font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-5xl">
          <MaskLines lines={['A loop, not a list.']} />
        </h2>
        <p className="mt-3 hidden max-w-xs text-sm leading-relaxed text-zinc-500 lg:block">
          Grind turns an intention into a contract. Five steps, one direction — and the last step always changes the
          next one.
        </p>
      </div>

      {/* Loop readout — top right */}
      <div className="absolute right-[4vw] top-[6vh] text-right">
        <p className="font-display text-[11px] font-bold tabular-nums tracking-widest text-zinc-500">
          LOOP 0{active + 1} / 05
        </p>
        <div className="mt-2 flex justify-end gap-1" aria-hidden>
          {STEPS.map((s, i) => (
            <span
              key={s.id}
              className={`h-1 w-1 rounded-full transition-colors duration-300 ${
                i <= active ? 'bg-brand-400' : 'bg-zinc-700'
              }`}
            />
          ))}
        </div>
      </div>

      {/* The mechanism — connecting line */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <motion.path
          d="M3 66 L26 46 L49 32 L72 46 L97 66"
          fill="none"
          stroke="rgba(167,139,250,0.35)"
          strokeWidth="0.22"
          vectorEffect="non-scaling-stroke"
          initial={false}
          style={{ pathLength: lineProgress }}
        />
      </svg>

      {/* Nodes */}
      {STEPS.map((s, i) => {
        const selected = i === active
        const done = i < active
        return (
          <button
            key={s.id}
            onClick={() => setOver(i)}
            aria-pressed={selected}
            style={{ left: `${NODE_LEFT[i]}%`, top: `${NODE_TOP[i]}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-400"
          >
            <span
              className={`relative mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 font-display text-lg font-extrabold transition-colors duration-300 ${
                selected
                  ? 'border-brand-400 text-brand-200'
                  : done
                    ? 'border-brand-400/40 bg-brand-400/10 text-brand-200'
                    : 'border-zinc-700 text-zinc-400'
              }`}
            >
              {done ? '✓' : s.num}
              {selected && (
                <motion.span
                  layoutId="system-node-active"
                  className="absolute inset-0 rounded-full ring-2 ring-brand-400/40"
                  transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 24 }}
                />
              )}
            </span>
            <span className={`mt-2 block font-display text-sm font-bold ${selected ? 'text-zinc-100' : 'text-zinc-500'}`}>
              {s.title}
            </span>
            <span className="mt-1 hidden max-w-[130px] text-[10px] leading-tight text-zinc-600 sm:block">{s.stat}</span>
          </button>
        )
      })}

      {/* The active concept — giant word + description. All steps stay mounted and
          crossfade (no wait-mode exit/enter) so the centre of the stage is never
          empty while scrolling through the pin. */}
      <div className="pointer-events-none absolute inset-x-0 top-[68%] flex flex-col items-center px-5 text-center">
        <div className="relative flex flex-col items-center">
          {/* sizing anchor — the tallest pair keeps the stack height stable */}
          <div className="invisible flex flex-col items-center" aria-hidden>
            <p className="font-display text-[8vw] font-extrabold uppercase leading-[0.9] tracking-tighter text-zinc-50 lg:text-[6.5vw]">
              Response
            </p>
            <p className="mt-4 max-w-md text-base leading-relaxed text-zinc-400">
              Grind evaluates the evidence and changes the next demand. The system answers back.
            </p>
          </div>
          {STEPS.map((s, i) => (
            <motion.div
              key={s.id}
              animate={{
                opacity: i === active ? 1 : 0,
                y: i === active ? 0 : 18,
                scale: i === active ? 1 : 0.96,
              }}
              transition={reduce ? { duration: 0 } : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 flex flex-col items-center will-change-transform"
              aria-hidden={i !== active}
            >
              <p className="whitespace-nowrap font-display text-[8vw] font-extrabold uppercase leading-[0.9] tracking-tighter text-zinc-50 lg:text-[6.5vw]">
                {s.title}
              </p>
              <p className="mt-4 max-w-md text-base leading-relaxed text-zinc-400">{s.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Emphasis — bottom left */}
      <p className="absolute bottom-[5vh] left-[4vw] max-w-[220px] font-display text-sm font-bold tracking-wide text-brand-300">
        Your habits don&rsquo;t need more reminders. They need consequences.
      </p>
    </div>
  )

  const flow = (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <div className="flex flex-col gap-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">02 — The system</p>
          <h2 className="mt-3 font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-5xl">
            <MaskLines lines={['A loop, not a list.']} />
          </h2>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-zinc-400 sm:text-lg">
            Grind turns an intention into a contract. Five steps, one direction — and the last step always changes the
            next one.
          </p>
          <p className="mt-1 font-display text-sm font-bold tracking-wide text-brand-300">
            Your habits don&rsquo;t need more reminders. They need consequences.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-5 sm:gap-2">
          {STEPS.map((s, i) => {
            const selected = i === active
            const done = i < active
            return (
              <button
                key={s.id}
                onClick={() => setOver(i)}
                aria-pressed={selected}
                className={`group relative flex items-center gap-3 rounded-2xl border p-3 text-left transition-all duration-300 sm:flex-col sm:items-start sm:gap-3 sm:p-4 ${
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
                  <span className={`block text-sm font-bold ${selected ? 'text-zinc-50' : 'text-zinc-200'}`}>
                    {s.title}
                  </span>
                  <span className="mt-0.5 hidden text-[11px] leading-relaxed text-zinc-500 sm:block">{s.stat}</span>
                </span>
              </button>
            )
          })}
        </div>

        <div>
          <div className="h-px w-full bg-line" aria-hidden>
            <motion.div
              animate={{ width: `${((active + 1) / STEPS.length) * 100}%` }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 140, damping: 22 }}
              className="h-full bg-brand-400/70"
            />
          </div>
          <p className="mt-2 text-right font-display text-[11px] font-bold tabular-nums tracking-widest text-zinc-500">
            LOOP 0{active + 1} / 0{STEPS.length}
          </p>
        </div>

        <div className="min-h-[96px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={step.id}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-2xl border border-line bg-panel p-5 sm:p-6"
            >
              <p className="max-w-3xl text-base leading-relaxed text-zinc-300 sm:text-lg">{step.desc}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        {responses}
      </div>
    </div>
  )

  return (
    <section id="system" className="relative border-t border-line/60">
      <Ghost word="SYSTEM" className="right-[-3vw] top-[-5vw] hidden lg:block" />

      {pinned ? (
        <>
          <div ref={ref} className="relative z-10" style={{ height }}>
            <div className="sticky top-0 flex h-screen items-center overflow-hidden">{stage}</div>
          </div>
          <div className="relative z-10 mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-28">{responses}</div>
        </>
      ) : (
        <div ref={ref} className="relative z-10 py-24 sm:py-32">
          {flow}
        </div>
      )}
    </section>
  )
}