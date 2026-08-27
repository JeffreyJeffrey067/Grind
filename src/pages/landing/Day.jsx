import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import ProductMock from './ProductMock.jsx'
import { Ghost, MaskLines, useActiveStep, usePin } from './anim.jsx'

const TIMELINE = [
  { time: 'Morning', label: 'Log habit progress' },
  { time: 'During the day', label: 'Tasks & habits' },
  { time: 'End of day', label: 'Daily progress' },
]

export default function Day() {
  const reduce = useReducedMotion()
  const { ref, scrollYProgress: p, active: pinned, height } = usePin('320vh')
  const act = useActiveStep(p, TIMELINE.length)

  // 3D depth tilt for the phone mock (desktop only).
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const srx = useSpring(rx, { stiffness: 120, damping: 18 })
  const sry = useSpring(ry, { stiffness: 120, damping: 18 })
  const onMove = (e) => {
    if (reduce || !pinned) return
    const r = e.currentTarget.getBoundingClientRect()
    rx.set(((e.clientY - r.top) / r.height - 0.5) * -7)
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 9)
  }
  const onLeave = () => {
    rx.set(0)
    ry.set(0)
  }
  const mockY = useTransform(p, [0, 0.34, 0.67, 1], [0, -18, 18, 0])
  const mockR = useTransform(p, [0, 1], [-4, 4])

  // Environmental layers — keep every frame of the pin alive so the stage is
  // never an empty black screen.
  const driftY = useTransform(p, [0, 1], ['0%', '-18%'])

  const timeline = (
    <div className="mt-10 space-y-0">
      {TIMELINE.map((t, i) => {
        const isActive = i === act
        const isDone = i < act
        return (
          <div key={t.time} className="relative flex gap-5 pb-8">
            {i < TIMELINE.length - 1 && (
              <motion.span
                initial={reduce ? false : { scaleY: 0 }}
                whileInView={reduce ? undefined : { scaleY: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="absolute left-[13px] top-8 h-full w-px origin-top bg-line"
                aria-hidden
              />
            )}
            <motion.span
              initial={reduce ? false : { scale: 0 }}
              whileInView={reduce ? undefined : { scale: 1 }}
              viewport={{ once: true }}
              transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.25 }}
              className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-display text-[11px] font-bold transition-colors duration-300 ${
                isDone
                  ? 'border-brand-400/60 bg-brand-400/15 text-brand-200'
                  : isActive
                    ? 'border-zinc-400/60 bg-panel2 text-zinc-100'
                    : 'border-line bg-panel2 text-zinc-400'
              }`}
            >
              {i + 1}
            </motion.span>
            <div>
              <p
                className={`text-[11px] font-bold uppercase tracking-widest transition-colors duration-300 ${
                  isActive ? 'text-zinc-200' : 'text-zinc-500'
                }`}
              >
                {t.time}
              </p>
              <p
                className={`mt-1 text-base font-semibold transition-colors duration-300 ${
                  isActive ? 'text-zinc-50' : isDone ? 'text-zinc-400' : 'text-zinc-200'
                }`}
              >
                {t.label}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )

  const text = (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">03 — Your day</p>
      <h2 className="mt-5 font-display text-4xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-6xl">
        <MaskLines lines={['Your day, kept simple.']} />
      </h2>
      <p className="mt-6 max-w-md text-lg leading-relaxed text-zinc-400">
        No clutter, no dozens of widgets. Three quiet moments shape the day — and the app gets out of the way.
      </p>
      {timeline}
    </div>
  )

  const mock = (
    <div style={{ perspective: pinned ? '1000px' : undefined }} className="flex items-center justify-center">
      <motion.div
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        style={pinned ? { rotateX: srx, rotateY: sry, y: mockY, rotate: mockR } : undefined}
        className="will-change-transform"
      >
        <motion.div
          animate={reduce ? undefined : { y: [0, -12, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
        >
          <ProductMock />
        </motion.div>
      </motion.div>
    </div>
  )

  return (
    <section id="day" className="relative border-t border-line/60">
      <Ghost word="DAY" className="-top-[5vw] left-1/2 hidden -translate-x-1/2 lg:block" />

      {pinned ? (
        <div ref={ref} className="relative z-10" style={{ height }}>
          <div className="sticky top-0 flex h-screen items-center overflow-hidden">
            {/* The living day — giant background word per step (visible, flooding the stage) */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
              {TIMELINE.map((t, i) => (
                <motion.p
                  key={t.time}
                  animate={{
                    opacity: i === act ? (i === 1 ? 0.075 : 0.11) : 0.05,
                    scale: i === act ? 1 : 0.96,
                  }}
                  transition={{ duration: 0.6 }}
                  className="absolute left-1/2 top-1/2 whitespace-nowrap font-display text-[20vw] font-extrabold uppercase leading-none tracking-tighter text-zinc-50 will-change-transform"
                  style={{ y: driftY, translateX: '-50%', translateY: '-50%' }}
                >
                  {t.time}
                </motion.p>
              ))}
            </div>

            {/* Trailing time ticks — faint vertical scale on the left edge, alive through the pin */}
            <motion.div
              style={{ opacity: 0.5 }}
              aria-hidden
              className="pointer-events-none absolute left-[2vw] top-1/2 hidden -translate-y-1/2 flex-col gap-6 lg:flex"
            >
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className={`block h-px ${i === act ? 'w-8 bg-brand-400/40' : 'w-4 bg-zinc-700'}`} />
                  <span
                    className={`font-mono text-[9px] tabular-nums tracking-widest ${
                      i === act ? 'text-zinc-400' : 'text-zinc-700'
                    }`}
                  >
                    0{i + 1}
                  </span>
                </div>
              ))}
            </motion.div>

            <div className="relative mx-auto w-full max-w-7xl px-5 sm:px-8">
              <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
                <div className="order-2 lg:order-1">{mock}</div>
                <div className="order-1 lg:order-2">{text}</div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div ref={ref} className="relative z-10 py-24 sm:py-32">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
              <div className="order-2 lg:order-1">{mock}</div>
              <div className="order-1 lg:order-2">{text}</div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}