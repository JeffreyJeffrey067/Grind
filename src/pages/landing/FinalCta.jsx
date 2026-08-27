import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import Reveal from '../../components/ui/Reveal.jsx'
import Button from '../../components/ui/Button.jsx'
import { useAuth } from '../../store/auth.js'
import { nextStepFor } from '../../logic/nav.js'
import { Ghost, Magnetic, MaskLines } from './anim.jsx'

export default function FinalCta() {
  const reduce = useReducedMotion()
  const { user, profile } = useAuth()
  const dest = nextStepFor(user, profile)
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const scale = useTransform(scrollYProgress, [0.05, 0.35], [reduce ? 1 : 0.92, 1])
  const opacity = useTransform(scrollYProgress, [0.05, 0.3], [0, 1])

  return (
    <section id="standard" ref={ref} className="relative overflow-hidden border-t border-line/60 py-28 sm:py-40">
      <Ghost word="STANDARD" className="bottom-[-6vw] left-1/2 hidden -translate-x-1/2 lg:block" />
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[820px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        aria-hidden
        style={{ background: 'radial-gradient(closest-side, rgba(167,139,250,0.08), transparent 70%)' }}
      />
      <div className="relative z-10 mx-auto max-w-3xl px-5 text-center sm:px-8">
        <motion.div style={{ scale, opacity }} className="will-change-transform">
          <h2 className="font-display text-[13vw] font-extrabold leading-[0.95] tracking-tighter text-zinc-50 sm:text-8xl">
            <MaskLines
              lines={['Set the standard.', { text: 'Then fucking hold it.', className: 'text-zinc-400' }]}
            />
          </h2>
        </motion.div>
        <Reveal delay={0.15}>
          <p className="mx-auto mt-8 max-w-md text-lg leading-relaxed text-zinc-400">
            Commit to one standard. Meet it. The system answers with what you actually did — not what you intended.
          </p>
        </Reveal>
        <Reveal delay={0.25}>
          <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Magnetic className="w-full sm:w-auto">
              <Button to={dest} size="lg" className="w-full tracking-wide sm:w-auto">
                START GRINDING
              </Button>
            </Magnetic>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
