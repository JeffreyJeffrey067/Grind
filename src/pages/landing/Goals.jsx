import { useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform, useMotionValueEvent } from 'framer-motion'
import Reveal from '../../components/ui/Reveal.jsx'
import { Count, Ghost, MaskLines } from './anim.jsx'

const FEATURES = [
  {
    icon: '🎯',
    title: 'Targets & deadlines',
    desc: 'Every goal has a number, a date, or a checkpoint you can actually hit.',
  },
  {
    icon: '🧱',
    title: 'Milestones',
    desc: 'Break the work into real steps and watch each one complete.',
  },
  {
    icon: '🔗',
    title: 'Related habits',
    desc: 'Habits attach to goals, so the daily loop feeds the bigger picture.',
  },
  {
    icon: '📊',
    title: 'Measurable progress',
    desc: 'Volume, completion or milestones — a goal always answers "am I closer?"',
  },
]

const MILESTONES = [
  { label: 'Complete 10k run', done: true },
  { label: 'Run 300 km', done: true },
  { label: 'Complete 15k run', done: false },
  { label: 'Sub 2:00 half', done: false },
]

export default function Goals() {
  const reduce = useReducedMotion()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const barWidth = useTransform(scrollYProgress, [0.15, 0.6], ['0%', '68%'])
  const lineScale = useTransform(scrollYProgress, [0.2, 0.62], [0, 1])
  const thresholds = [0, 0, 0.42, 0.56]
  const [milestones, setMilestones] = useState(() => MILESTONES.map((m) => m.done))
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    setMilestones(MILESTONES.map((m, i) => (m.done ? true : v >= thresholds[i])))
  })

  return (
    <section id="goals" ref={ref} className="relative overflow-hidden border-t border-line/60 py-24 sm:py-32">
      <Ghost word="GOALS" className="right-[-2vw] top-[-5vw] hidden lg:block" />

      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">05 — Goals</p>
          <h2 className="mt-5 font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-6xl">
            <MaskLines lines={['More than checking boxes.']} />
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400">
            A habit keeps you consistent. A goal keeps you honest about where it&rsquo;s all going. Grind connects the
            two so progress is never abstract.
          </p>
        </div>

        <div className="mt-14 grid gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <div className="rounded-3xl border border-line bg-panel/70 p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-full text-xl"
                    style={{ background: '#a78bfa22', boxShadow: 'inset 0 0 0 1px #a78bfa44' }}
                  >
                    🏋️
                  </span>
                  <div>
                    <p className="text-base font-bold text-zinc-100">Run a half marathon</p>
                    <p className="text-[10px] font-semibold text-zinc-500">by Dec 20 · 4 days left</p>
                  </div>
                </div>
                <p className="font-display text-2xl font-extrabold tabular-nums text-brand-200">68%</p>
              </div>

              <div className="mt-5 h-2 overflow-hidden rounded-full bg-panel2">
                <motion.div style={{ width: barWidth }} className="h-full rounded-full bg-brand-400" />
              </div>
              <p className="mt-2 text-[11px] font-semibold text-zinc-500">
                <Count to={340} suffix=" / 500 km" />
              </p>

              <div className="relative mt-5">
                <motion.span
                  style={{ scaleY: lineScale }}
                  className="absolute bottom-2 left-5 top-2 w-px origin-top bg-brand-400/40"
                  aria-hidden
                />
                <div className="space-y-2">
                {MILESTONES.map((m, i) => {
                  const isDone = milestones[i]
                  return (
                    <motion.div
                      key={m.label}
                      initial={reduce ? false : { opacity: 0, x: -10 }}
                      whileInView={reduce ? undefined : { opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.5, delay: 0.45 + i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                      className="flex items-center gap-2.5 rounded-xl bg-panel2 px-3 py-2"
                    >
                      <motion.span
                        initial={reduce ? false : { scale: 0 }}
                        whileInView={reduce ? undefined : { scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ type: 'spring', stiffness: 320, damping: 20, delay: 0.55 + i * 0.1 }}
                        className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold transition-colors duration-500 ${
                          isDone ? 'bg-[#34d399] text-black' : 'border border-line bg-transparent text-transparent'
                        }`}
                      >
                        ✓
                      </motion.span>
                      <span
                        className={`text-xs font-semibold transition-colors duration-500 ${
                          isDone ? 'text-zinc-300 line-through opacity-60' : 'text-zinc-400'
                        }`}
                      >
                        {m.label}
                      </span>
                    </motion.div>
                  )
                })}
                </div>
              </div>
            </div>
          </Reveal>

          <div className="flex flex-col justify-center gap-4">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                initial={reduce ? false : { opacity: 0, x: i % 2 === 0 ? 32 : -32 }}
                whileInView={reduce ? undefined : { opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.08 * i, ease: [0.22, 1, 0.36, 1] }}
                whileHover={reduce ? undefined : { x: 6 }}
                className="flex items-start gap-4 rounded-2xl border border-line bg-panel/60 p-5 transition-colors duration-300 hover:border-zinc-500/50"
              >
                <span className="mt-5 hidden h-px w-8 shrink-0 self-center bg-brand-400/30 lg:block" aria-hidden />
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-panel2 text-lg">
                  {f.icon}
                </span>
                <div>
                  <p className="text-sm font-bold text-zinc-100">{f.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-zinc-500">{f.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
