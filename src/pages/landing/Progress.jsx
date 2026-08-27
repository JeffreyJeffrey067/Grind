import { motion, useReducedMotion, useTransform } from 'framer-motion'
import ProgressRing from '../../components/ProgressRing.jsx'
import { Ghost, MaskLines, ScrollNumber, usePin } from './anim.jsx'

const WEEK = [
  { d: 'M', pct: 100 },
  { d: 'T', pct: 100 },
  { d: 'W', pct: 66 },
  { d: 'T', pct: 100 },
  { d: 'F', pct: 100 },
  { d: 'S', pct: 0 },
  { d: 'S', pct: 100 },
]

const STREAM = ['47', '1,240', '+5', '86%', '340', '500', '92.3', '68', '12.5', '4/5', '2', '100', '45', '30', '20', '18/30', '+12%', 'LOCAL', '0ms', '47']

function DataStream() {
  const reduce = useReducedMotion()
  const doubled = [...STREAM, ...STREAM]
  return (
    <div className="pointer-events-none absolute left-[3vw] top-1/2 hidden -translate-y-1/2 sm:block" aria-hidden>
      <div className="flex flex-col items-end gap-3 overflow-hidden" style={{ height: '42vh' }}>
        <motion.div
          animate={reduce ? undefined : { y: ['0%', '-50%'] }}
          transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
          className="flex flex-col items-end gap-3 will-change-transform"
        >
          {doubled.map((it, i) => (
            <span key={i} className="font-mono text-[10px] tabular-nums tracking-widest text-zinc-600">
              {it}
            </span>
          ))}
        </motion.div>
      </div>
    </div>
  )
}

export default function Progress() {
  const reduce = useReducedMotion()
  const { ref, scrollYProgress: p, active: pinned, height } = usePin('360vh')

  // Intro
  const intro = useTransform(p, [0, 0.06, 0.12, 0.17], [0, 1, 1, 0])
  const introS = useTransform(p, [0, 0.06], [0.95, 1])
  // Number segments — envelopes OVERLAP so the sequence never has a gap.
  const aOp = useTransform(p, [0.02, 0.05, 0.24, 0.3], [0, 1, 1, 0])
  const aS = useTransform(p, [0.02, 0.05], [0.9, 1])
  const bOp = useTransform(p, [0.26, 0.3, 0.48, 0.54], [0, 1, 1, 0])
  const bS = useTransform(p, [0.26, 0.3], [0.9, 1])
  const cOp = useTransform(p, [0.5, 0.54, 0.66, 0.72], [0, 1, 1, 0])
  const cS = useTransform(p, [0.5, 0.54], [0.9, 1])
  const dOp = useTransform(p, [0.68, 0.74, 0.96], [0, 1, 1])
  const dS = useTransform(p, [0.68, 0.74], [0.94, 1])

  const dotY = useTransform(p, [0, 1], ['0%', '100%'])

  // The engine crosshair — a persistent technical field across the whole stage.
  const ringRotate = useTransform(p, [0, 1], [0, 90])

  const centerCls = pinned
    ? 'absolute inset-0 flex flex-col items-center justify-center px-5 text-center'
    : 'flex flex-col items-center justify-center px-5 py-12 text-center'
  const env = (o, s) => (pinned ? { opacity: o, scale: s } : undefined)

  const bars = (
    <div className="mx-auto max-w-3xl rounded-3xl border border-line bg-panel/70 p-6">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">Completion — last 7 days</p>
        <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">+12% vs last</span>
      </div>
      <div className="mt-5 flex h-28 items-end gap-2.5">
        {WEEK.map((w, i) => (
          <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
            <div className="relative flex w-full flex-1 items-end">
              <motion.div
                initial={reduce ? false : { height: 0 }}
                whileInView={reduce ? undefined : { height: w.pct > 0 ? `${Math.max(6, w.pct * 0.6)}%` : '4px' }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 + i * 0.08, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className={`w-full rounded-md ${w.pct >= 100 ? 'bg-[#34d399]' : w.pct > 0 ? 'bg-brand-400/70' : 'bg-[#1c1c20]'}`}
              />
            </div>
            <span className="text-[9px] font-bold text-zinc-600">{w.d}</span>
          </div>
        ))}
      </div>
    </div>
  )

  const stage = (
    <div className="relative mx-auto w-full max-w-7xl px-5 sm:px-8">
      {/* The engine — breathing crosshair field, alive across the whole pin */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        {/* Crosshair axes */}
        <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-zinc-800/70 to-transparent" />
        <div className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-gradient-to-r from-transparent via-zinc-800/70 to-transparent" />
        {/* Rotating rings (lightened so they read against void) — centering lives on the
            outer shell, rotation on the inner layer so framer never overrides the translate */}
        <div className="absolute left-1/2 top-1/2 h-[58vw] w-[58vw] -translate-x-1/2 -translate-y-1/2 sm:h-[44vw] sm:w-[44vw]">
          <motion.div
            animate={reduce ? undefined : { rotate: 360 }}
            transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0"
          >
            <motion.span style={{ rotate: ringRotate }} className="absolute inset-0 rounded-full border border-zinc-700/60" />
            <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-400/70" />
            <motion.span
              animate={reduce ? undefined : { rotate: -360 }}
              transition={{ duration: 44, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-[8%] rounded-full border border-dashed border-zinc-700/60"
            />
            <motion.span style={{ rotate: ringRotate }} className="absolute inset-[16%] rounded-full border border-transparent">
              {Array.from({ length: 12 }).map((_, i) => (
                <span
                  key={i}
                  className="absolute left-1/2 top-0 h-1.5 w-1.5 rounded-full bg-brand-400/50"
                  style={{ transform: `rotate(${(i * 360) / 12}deg) translateY(-50%)`, transformOrigin: '50% 0' }}
                />
              ))}
            </motion.span>
          </motion.div>
        </div>
      </div>

      <DataStream />

      {/* Intro */}
      <motion.div style={env(intro, introS)} className={centerCls}>
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">04 — Progress</p>
          <h2 className="mt-5 font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-6xl">
            <MaskLines lines={['Numbers that mean something.']} />
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400">
            Grind tracks daily progress, streaks, volume and goals — and slowly pushes your target up as you prove you
            can handle it. Nothing is guessed; everything is derived from what you actually did.
          </p>
        </div>
      </motion.div>

      {/* 47 — day streak */}
      <motion.div style={env(aOp, aS)} className={centerCls}>
        <p className="font-display text-[30vw] font-extrabold leading-[0.82] tracking-tighter text-zinc-50 sm:text-[17vw]">
          <ScrollNumber to={47} progress={p} range={[0.02, 0.28]} />
        </p>
        <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-500">day streak</p>
      </motion.div>

      {/* 47 → 1,240 — min volume (continuous climb) */}
      <motion.div style={env(bOp, bS)} className={centerCls}>
        <p className="font-display text-[30vw] font-extrabold leading-[0.82] tracking-tighter text-zinc-50 sm:text-[17vw]">
          <ScrollNumber to={1240} from={47} progress={p} range={[0.28, 0.52]} />
        </p>
        <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-500">min volume</p>
      </motion.div>

      {/* +5 — target raised */}
      <motion.div style={env(cOp, cS)} className={centerCls}>
        <p className="font-display text-[30vw] font-extrabold leading-[0.82] tracking-tighter text-brand-200 sm:text-[17vw]">
          <ScrollNumber to={5} prefix="+" progress={p} range={[0.52, 0.7]} />
        </p>
        <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-500">target raised</p>
      </motion.div>

      {/* 86% — this week */}
      <motion.div style={env(dOp, dS)} className={centerCls}>
        <div className="flex flex-col items-center gap-8">
          <div className="flex items-center gap-8">
            <ProgressRing pct={86} color="#a78bfa" size={150} stroke={11}>
              <div className="text-center">
                <p className="font-display text-4xl font-extrabold leading-none text-zinc-50">
                  <ScrollNumber to={86} suffix="%" progress={p} range={[0.7, 0.94]} />
                </p>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-500">this week</p>
              </div>
            </ProgressRing>
            <div className="space-y-4 text-left">
              <div>
                <p className="font-display text-2xl font-extrabold leading-none text-emerald-400">4/5</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-zinc-500">full days</p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold leading-none text-zinc-100">2</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-zinc-500">left today</p>
              </div>
            </div>
          </div>
          <p className="font-display text-sm font-bold tracking-wide text-brand-300">
            Stop collecting streaks. Start building evidence.
          </p>
        </div>
      </motion.div>

      {/* Scroll rail */}
      {pinned && (
        <div className="pointer-events-none absolute right-1 top-1/2 hidden -translate-y-1/2 lg:block">
          <div className="relative h-40 w-px bg-line">
            <motion.span
              style={{ top: dotY }}
              className="absolute -left-[2.5px] h-[6px] w-[6px] rounded-full bg-brand-400"
            />
          </div>
        </div>
      )}
    </div>
  )

  const flow = (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <div className="max-w-2xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">04 — Progress</p>
        <h2 className="mt-5 font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-6xl">
          <MaskLines lines={['Numbers that mean something.']} />
        </h2>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400">
          Grind tracks daily progress, streaks, volume and goals — and slowly pushes your target up as you prove you
          can handle it. Nothing is guessed; everything is derived from what you actually did.
        </p>
      </div>

      <div className="mt-14 grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-line bg-panel p-4">
          <p className="font-display text-3xl font-extrabold tabular-nums text-zinc-50">47</p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-zinc-500">day streak</p>
        </div>
        <div className="rounded-2xl border border-line bg-panel p-4">
          <p className="font-display text-3xl font-extrabold tabular-nums text-zinc-50">1,240</p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-zinc-500">min volume</p>
        </div>
        <div className="rounded-2xl border border-brand-400/20 bg-brand-400/5 p-4">
          <p className="font-display text-3xl font-extrabold tabular-nums text-brand-200">+5</p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-zinc-500">target raised</p>
        </div>
      </div>

      <div className="mt-14 flex flex-col items-center gap-8">
        <div className="flex items-center gap-8">
          <ProgressRing pct={86} color="#a78bfa" size={150} stroke={11}>
            <div className="text-center">
              <p className="font-display text-4xl font-extrabold leading-none tabular-nums text-zinc-50">86%</p>
              <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-500">this week</p>
            </div>
          </ProgressRing>
          <div className="space-y-4">
            <div>
              <p className="font-display text-2xl font-extrabold tabular-nums leading-none text-emerald-400">4/5</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-zinc-500">full days</p>
            </div>
            <div>
              <p className="font-display text-2xl font-extrabold tabular-nums leading-none text-zinc-100">2</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-zinc-500">left today</p>
            </div>
          </div>
        </div>
        <p className="font-display text-sm font-bold tracking-wide text-brand-300">
          Stop collecting streaks. Start building evidence.
        </p>
      </div>

      <div className="mt-14">{bars}</div>
    </div>
  )

  return (
    <section id="progress" className="relative border-t border-line/60">
      <Ghost word="PROGRESS" className="left-1/2 top-2 hidden -translate-x-1/2 lg:block" />

      {pinned ? (
        <>
          <div ref={ref} className="relative z-10" style={{ height }}>
            <div className="sticky top-0 flex h-screen items-center overflow-hidden">{stage}</div>
          </div>
          <div className="relative z-10 mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32">{bars}</div>
        </>
      ) : (
        <div ref={ref} className="relative z-10 py-24 sm:py-32">
          {flow}
        </div>
      )}
    </section>
  )
}