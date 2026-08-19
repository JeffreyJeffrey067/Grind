import Reveal from '../../components/ui/Reveal.jsx'
import ProductMock from './ProductMock.jsx'

const TIMELINE = [
  { time: 'Morning', label: 'Log habit progress' },
  { time: 'During the day', label: 'Tasks & habits' },
  { time: 'End of day', label: 'Daily progress' },
]

export default function Day() {
  return (
    <section id="day" className="relative border-t border-line/60 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
          <div className="order-2 lg:order-1">
            <ProductMock />
          </div>

          <div className="order-1 lg:order-2">
            <Reveal>
              <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">03 — Your day</p>
              <h2 className="mt-5 font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-6xl">
                Your day, kept simple.
              </h2>
              <p className="mt-6 max-w-md text-lg leading-relaxed text-zinc-400">
                No clutter, no dozens of widgets. Three quiet moments shape the day — and the app gets out of the way.
              </p>
            </Reveal>

            <div className="mt-10 space-y-0">
              {TIMELINE.map((t, i) => (
                <Reveal key={t.time} delay={0.1 * i}>
                  <div className="relative flex gap-5 pb-8">
                    {i < TIMELINE.length - 1 && (
                      <span className="absolute left-[13px] top-8 h-full w-px bg-line" aria-hidden />
                    )}
                    <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-panel2 font-display text-[11px] font-bold text-zinc-400">
                      {i + 1}
                    </span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">{t.time}</p>
                      <p className="mt-1 text-base font-semibold text-zinc-200">{t.label}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}