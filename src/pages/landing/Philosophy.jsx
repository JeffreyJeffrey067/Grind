import Reveal, { RevealText } from '../../components/ui/Reveal.jsx'

const LINES = [
  'Set the standard.',
  'Hold the line.',
  'Repeat.',
]

export default function Philosophy() {
  return (
    <section id="philosophy" className="relative overflow-hidden border-t border-line/60 py-28 sm:py-40">
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        aria-hidden
        style={{ background: 'radial-gradient(closest-side, rgba(167,139,250,0.06), transparent 70%)' }}
      />
      <div className="relative mx-auto max-w-4xl px-5 text-center sm:px-8">
        <Reveal>
          <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">06 — The philosophy</p>
        </Reveal>

        <h2 className="mt-10 font-display text-6xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-8xl">
          {LINES.map((line, i) => (
            <RevealText key={line} delay={0.08 * i}>
              {line}
            </RevealText>
          ))}
        </h2>

        <Reveal delay={0.35}>
          <p className="mx-auto mt-10 max-w-xl text-lg leading-relaxed text-zinc-400">
            Grind isn&rsquo;t louder. It&rsquo;s quieter. It doesn&rsquo;t chase your attention — it earns your
            consistency, one unremarkable day at a time.
          </p>
        </Reveal>
      </div>
    </section>
  )
}