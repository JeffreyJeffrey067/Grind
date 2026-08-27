import { useEffect, useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { useAuth } from '../../store/auth.js'
import { nextStepFor } from '../../logic/nav.js'
import Button from '../../components/ui/Button.jsx'
import HeroVisual from './HeroVisual.jsx'
import { Magnetic, MaskLines, SplitLetters } from './anim.jsx'

export default function Hero() {
  const reduce = useReducedMotion()
  const { user, profile } = useAuth()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 80])
  const dest = nextStepFor(user, profile)

  // Scroll-exit choreography — the wordmark passes through the viewport.
  const titleScale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 1.34])
  const titleY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -110])
  const titleOpacity = useTransform(scrollYProgress, [0, 0.55, 1], [1, 1, 0])
  const copyOpacity = useTransform(scrollYProgress, [0.55, 0.9], [1, 0])
  const copyY = useTransform(scrollYProgress, [0, 0.9], [0, reduce ? 0 : -40])
  const visualY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 140])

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
        <motion.div
          animate={reduce ? undefined : { scale: [1, 1.07, 1], opacity: [0.75, 1, 0.75] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute left-1/2 top-[38%] h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: 'radial-gradient(closest-side, rgba(167,139,250,0.09), transparent 70%)' }}
        />
      </motion.div>

      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-6">
          <div className="text-center lg:text-left">
            <motion.div style={{ opacity: copyOpacity, y: copyY }} className="will-change-transform">
              <MaskLines
                lines={['Standards over streaks']}
                className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-500"
                delay={0.1}
              />

              <h1 className="mt-5 font-display text-[19vw] font-extrabold leading-[0.9] tracking-[-0.04em] text-zinc-50 sm:text-8xl lg:text-[110px]">
                <motion.div
                  style={{ scale: titleScale, y: titleY, opacity: titleOpacity }}
                  className="origin-left will-change-transform"
                >
                  <SplitLetters text="GRIND" delay={0.18} letterDelay={0.09} ariaLabel="GRIND" />
                </motion.div>
              </h1>

              <MaskLines
                lines={[
                  'You don’t need another habit app.',
                  { text: 'You need a standard.', className: 'text-zinc-200' },
                ]}
                className="mx-auto mt-6 max-w-md text-balance text-lg font-medium leading-snug text-zinc-400 lg:mx-0 lg:text-xl"
                delay={0.55}
                stagger={0.12}
              />

              <motion.div
                initial={reduce ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start"
              >
                <Magnetic className="w-full sm:w-auto">
                  <Button to={dest} size="lg" className="w-full tracking-wide sm:w-auto">
                    START GRINDING
                  </Button>
                </Magnetic>
                <Button onClick={scrollToHowItWorks} variant="outline" size="lg" className="w-full sm:w-auto">
                  SEE HOW IT WORKS
                </Button>
              </motion.div>
            </motion.div>
          </div>

          <div className="lg:pl-4">
            <motion.div style={{ y: visualY }} className="will-change-transform">
              <HeroVisual />
            </motion.div>
          </div>
        </div>
      </div>

      <motion.div
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5, duration: 1 }}
        className="absolute inset-x-0 bottom-6 hidden justify-center sm:flex"
      >
        <div className="flex flex-col items-center gap-2.5">
          <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-zinc-600">Scroll</span>
          <motion.span
            aria-hidden
            initial={false}
            animate={reduce ? undefined : { scaleY: [0, 1, 1], opacity: [0, 1, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut', repeatDelay: 0.6 }}
            className="h-9 w-px origin-top bg-zinc-500/80"
          />
        </div>
      </motion.div>
    </section>
  )
}
