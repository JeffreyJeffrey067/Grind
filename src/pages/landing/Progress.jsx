import { motion, useReducedMotion } from 'framer-motion'
import Reveal from '../../components/ui/Reveal.jsx'
import ProgressRing from '../../components/ProgressRing.jsx'

const WEEK = [
  { d: 'M', pct: 100 },
  { d: 'T', pct: 100 },
  { d: 'W', pct: 66 },
  { d: 'T', pct: 100 },
  { d: 'F', pct: 100 },
  { d: 'S', pct: 0 },
  { d: 'S', pct: 100 },
]

export default function Progress() {
  const reduce = useReducedMotion()

  return (
    <section id="progress" className="relative border-t border-line/60 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid gap-14 lg:grid-cols-2 lg:gap-24">
          <Reveal className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">04 — Progress</p>
            <h2 className="mt-5 font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-6xl">
              Numbers that mean something.
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400">
              Grind tracks daily progress, streaks, volume and goals — and slowly pushes your target up as you prove
              you can handle it. Nothing is guessed; everything is derived from what you actually did.
            </p>
            <p className="mt-4 font-display text-sm font-bold tracking-wide text-brand-300">
              Stop collecting streaks. Start building evidence.
            </p>

            <div className="mt-10 grid grid-cols-3 gap-3">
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
          </Reveal>

          <Reveal delay={0.15}>
            <div className="flex h-full flex-col justify-center gap-5">
              <div className="flex items-center justify-center gap-8 rounded-3xl border border-line bg-panel/70 p-8">
                <ProgressRing pct={86} color="#a78bfa" size={150} stroke={11}>
                  <div className="text-center">
                    <p className="font-display text-4xl font-extrabold leading-none tabular-nums text-zinc-50">86%</p>
                    <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-500">this week</p>
                  </div>
                </ProgressRing>
                <div className="space-y-3">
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

              <div className="rounded-3xl border border-line bg-panel/70 p-6">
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
                          whileInView={{ height: w.pct > 0 ? `${Math.max(6, w.pct * 0.6)}%` : '4px' }}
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
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}