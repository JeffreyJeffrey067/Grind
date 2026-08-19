import Reveal from '../../components/ui/Reveal.jsx'

export default function Problem() {
  return (
    <section id="problem" className="relative border-t border-line/60 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-24">
          <div>
            <Reveal>
              <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">01 — The problem</p>
              <h2 className="mt-5 font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-6xl">
                Motivation isn&rsquo;t a system.
              </h2>
            </Reveal>
          </div>

          <Reveal delay={0.15}>
            <div className="flex h-full flex-col justify-center gap-6">
              <p className="max-w-md text-lg leading-relaxed text-zinc-400">
                Motivation is a feeling. It peaks, it fades, and it never arrives on the days you need it most. Relying
                on it is a gamble you lose every week.
              </p>
              <p className="max-w-md text-lg leading-relaxed text-zinc-400">
                Grind replaces feelings with a system — a daily loop you follow regardless of how you woke up.
              </p>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:max-w-md">
                <div className="rounded-2xl border border-line bg-panel p-4">
                  <p className="font-display text-2xl font-extrabold tabular-nums text-zinc-600">2 hrs</p>
                  <p className="mt-1 text-xs font-medium text-zinc-500">Motivation lasts</p>
                </div>
                <div className="rounded-2xl border border-brand-400/20 bg-brand-400/5 p-4">
                  <p className="font-display text-2xl font-extrabold tabular-nums text-brand-200">Years</p>
                  <p className="mt-1 text-xs font-medium text-zinc-500">A system compounds</p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}