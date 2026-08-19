import Reveal from '../../components/ui/Reveal.jsx'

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

export default function Goals() {
  return (
    <section id="goals" className="relative border-t border-line/60 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">05 — Goals</p>
          <h2 className="mt-5 font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-6xl">
            More than checking boxes.
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400">
            A habit keeps you consistent. A goal keeps you honest about where it&rsquo;s all going. Grind connects the
            two so progress is never abstract.
          </p>
        </Reveal>

        <div className="mt-14 grid gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <div className="rounded-3xl border border-line bg-panel/70 p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full text-xl" style={{ background: '#a78bfa22', boxShadow: 'inset 0 0 0 1px #a78bfa44' }}>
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
                <div className="h-full rounded-full bg-brand-400" style={{ width: '68%' }} />
              </div>
              <p className="mt-2 text-[11px] font-semibold tabular-nums text-zinc-500">340 / 500 km</p>

              <div className="mt-5 space-y-2">
                {[
                  { label: 'Complete 10k run', done: true },
                  { label: 'Run 300 km', done: true },
                  { label: 'Complete 15k run', done: false },
                  { label: 'Sub 2:00 half', done: false },
                ].map((m) => (
                  <div key={m.label} className="flex items-center gap-2.5 rounded-xl bg-panel2 px-3 py-2">
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${
                        m.done ? 'bg-[#34d399] text-black' : 'border border-line bg-transparent text-transparent'
                      }`}
                    >
                      ✓
                    </span>
                    <span className={`text-xs font-semibold ${m.done ? 'text-zinc-300 line-through opacity-60' : 'text-zinc-400'}`}>
                      {m.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>

          <div className="flex flex-col justify-center gap-4">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={0.08 * i}>
                <div className="flex items-start gap-4 rounded-2xl border border-line bg-panel/60 p-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-panel2 text-lg">
                    {f.icon}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-zinc-100">{f.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-500">{f.desc}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}