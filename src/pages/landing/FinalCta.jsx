import Reveal from '../../components/ui/Reveal.jsx'
import Button from '../../components/ui/Button.jsx'
import { useAuth } from '../../store/auth.js'
import { nextStepFor } from '../../logic/nav.js'

export default function FinalCta() {
  const { user, profile } = useAuth()
  const dest = nextStepFor(user, profile)

  return (
    <section className="relative overflow-hidden border-t border-line/60 py-28 sm:py-40">
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[820px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        aria-hidden
        style={{ background: 'radial-gradient(closest-side, rgba(167,139,250,0.08), transparent 70%)' }}
      />
      <div className="relative mx-auto max-w-3xl px-5 text-center sm:px-8">
        <Reveal>
          <h2 className="font-display text-5xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-7xl">
            Set the standard.
            <br />
            <span className="text-zinc-400">Then fucking hold it.</span>
          </h2>
        </Reveal>
        <Reveal delay={0.15}>
          <p className="mx-auto mt-8 max-w-md text-lg leading-relaxed text-zinc-400">
            Commit to one standard. Meet it. The system answers with what you actually did — not what you intended.
          </p>
        </Reveal>
        <Reveal delay={0.25}>
          <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Button to={dest} size="lg" className="w-full tracking-wide sm:w-auto">
              START GRINDING
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  )
}