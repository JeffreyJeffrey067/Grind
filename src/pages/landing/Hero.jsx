import { useEffect, useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useAuth } from '../../store/auth.js'
import { nextStepFor } from '../../logic/nav.js'
import Button from '../../components/ui/Button.jsx'
import HeroVisual from './HeroVisual.jsx'

export default function Hero() {
  const reduce = useReducedMotion()
  const { user, profile } = useAuth()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 80])
  const dest = nextStepFor(user, profile)

  useEffect(() => {
    document.title = 'Grind — Set the standard.'
  }, [])

  const scrollToHowItWorks = (e) => {
    e.preventDefault()
    document.getElementById('system')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <section ref={ref} className="relative flex min-h-dvh flex-col justify-center overflow-hidden pt-24 pb-16">
      <motion.div
        style={{ y }}
        className="pointer-events-none absolute inset-0"
        aria-hidden
      >
        <div
          className="absolute left-1/2 top-[38%] h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: 'radial-gradient(closest-side, rgba(167,139,250,0.09), transparent 70%)' }}
        />
      </motion.div>

      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-6">
          <div className="text-center lg:text-left">
            <motion.p
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-500"
            >
              Standards over streaks
            </motion.p>

            <motion.h1
              initial={reduce ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="mt-5 font-display text-[19vw] font-extrabold leading-[0.9] tracking-[-0.04em] text-zinc-50 sm:text-8xl lg:text-[110px]"
            >
              GRIND
            </motion.h1>

            <motion.p
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto mt-6 max-w-md text-balance text-lg font-medium leading-snug text-zinc-400 lg:mx-0 lg:text-xl"
            >
              You don&rsquo;t need another habit app.
              <br />
              <span className="text-zinc-200">You need a standard.</span>
            </motion.p>

            <motion.div
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start"
            >
              <Button to={dest} size="lg" className="w-full tracking-wide sm:w-auto">
                START GRINDING
              </Button>
              <Button onClick={scrollToHowItWorks} variant="outline" size="lg" className="w-full sm:w-auto">
                SEE HOW IT WORKS
              </Button>
            </motion.div>
          </div>

          <div className="lg:pl-4">
            <HeroVisual />
          </div>
        </div>
      </div>

      <motion.div
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4, duration: 1 }}
        className="absolute inset-x-0 bottom-6 hidden justify-center sm:flex"
      >
        <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-zinc-600">Scroll</span>
      </motion.div>
    </section>
  )
}