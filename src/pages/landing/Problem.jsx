import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { Ghost, MaskLines } from './anim.jsx'

export default function Problem() {
  const reduce = useReducedMotion()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start start'] })
  const headX = useTransform(scrollYProgress, [0, 1], [reduce ? 0 : 70, 0])
  const cardL = useTransform(scrollYProgress, [0, 1], [reduce ? 0 : -44, 0])
  const cardR = useTransform(scrollYProgress, [0, 1], [reduce ? 0 : 44, 0])

  return (
    <section id="problem" ref={ref} className="relative overflow-hidden border-t border-line/60 py-24 sm:py-32">
      <Ghost word="PROBLEM" className="-top-[5vw] left-1/2 hidden -translate-x-1/2 lg:block" />

      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
        <motion.div style={{ x: headX }} className="max-w-3xl will-change-transform">
          <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">01 — The problem</p>
          <h2 className="mt-5 font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-6xl">
            <MaskLines
              lines={[
                'Most apps celebrate the check.',
                { text: 'Grind measures the standard.', className: 'text-zinc-400' },
              ]}
            />
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-400">
            A checkbox tells you what you did. It never tells you whether it was enough. Grind compares what you
            produced against what you committed to — and responds.
          </p>
        </motion.div>

        <div className="mt-14 grid gap-4 sm:grid-cols-2">
          <motion.div style={{ x: cardL }} className="will-change-transform">
            <motion.div
              whileHover={reduce ? undefined : { y: -5 }}
              transition={{ type: 'spring', stiffness: 240, damping: 22 }}
              className="rounded-3xl border border-line bg-panel/60 p-6 transition-colors duration-300 hover:border-zinc-500/50"
            >
              <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">A typical tracker</p>
              <div className="mt-5 flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#34d399] text-black">
                  ✓
                </span>
                <div>
                  <p className="text-base font-semibold text-zinc-200">18 min of 30</p>
                  <p className="text-sm font-bold text-emerald-400">Checked. Celebrated anyway.</p>
                </div>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-zinc-500">
                Anything counts. The number goes up, the streak survives, and the gap between effort and intent quietly
                disappears.
              </p>
            </motion.div>
          </motion.div>

          <motion.div style={{ x: cardR }} className="will-change-transform">
            <motion.div
              whileHover={reduce ? undefined : { y: -5 }}
              transition={{ type: 'spring', stiffness: 240, damping: 22 }}
              className="rounded-3xl border border-gold/25 bg-gold/[0.04] p-6 transition-colors duration-300 hover:border-gold/50"
            >
              <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">Grind</p>
              <div className="mt-5 flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-sm font-extrabold text-gold">
                  18/30
                </span>
                <div>
                  <p className="text-base font-semibold text-zinc-200">18 min of 30</p>
                  <p className="text-sm font-bold text-gold">Below standard. Not hidden.</p>
                </div>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-zinc-500">
                The record stays accurate. Nothing is celebrated that wasn&rsquo;t earned — and the next step is always
                made explicit.
              </p>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
