import { motion, useReducedMotion, useTransform } from 'framer-motion'
import { usePin } from './anim.jsx'

const LINES = ['Set the standard.', 'Hold the line.', 'Repeat.']

export default function Philosophy() {
  const reduce = useReducedMotion()
  const { ref, scrollYProgress: p, active: pinned, height } = usePin('360vh')

  // Kicker fades out as the sequence begins.
  const kOp = useTransform(p, [0, 0.04, 0.1], [1, 1, 0])
  // Each line takes its turn scaling through the viewport. Lines are sized to
  // overflow the screen so they flood the stage instead of floating as a thin
  // band in the middle of a black void.
  const s1 = useTransform(p, [0.045, 0.24], [0.82, 1.18])
  const y1 = useTransform(p, [0.045, 0.24], [34, -8])
  const o1 = useTransform(p, [0.05, 0.12, 0.24, 0.31], [0, 1, 1, 0])
  const s2 = useTransform(p, [0.27, 0.48], [0.82, 1.18])
  const y2 = useTransform(p, [0.27, 0.48], [34, -8])
  const o2 = useTransform(p, [0.28, 0.36, 0.48, 0.55], [0, 1, 1, 0])
  const s3 = useTransform(p, [0.52, 0.74], [0.82, 1.18])
  const y3 = useTransform(p, [0.52, 0.74], [34, -8])
  const o3 = useTransform(p, [0.53, 0.61, 0.74, 0.81], [0, 1, 1, 0])
  const pOp = useTransform(p, [0.78, 0.9], [0, 1])
  const pY = useTransform(p, [0.78, 0.9], [24, 0])

  // Persistent live elements — a trailing scan line, an inset frame with brand
  // tick marks and a faint ghost. These keep every frame of the pin alive so the
  // stage never reads as an empty black screen.
  const scanX = useTransform(p, [0, 1], ['-12%', '112%'])
  const scanOp = useTransform(p, [0, 0.14, 0.82, 1], [0, 1, 1, 0])
  const ghostOp = useTransform(p, [0.1, 0.3, 0.76, 0.9], [0, 0.5, 0.5, 0])
  const ghostY = useTransform(p, [0, 1], [46, -36])
  const frameOp = useTransform(p, [0.06, 0.2, 0.84, 1], [0.25, 0.8, 0.8, 0.25])

  return (
    <section id="philosophy" className="relative border-t border-line/60">
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[120vw] w-[120vw] -translate-x-1/2 -translate-y-1/2 rounded-full md:h-[86vw] md:w-[86vw]"
        aria-hidden
        style={{ background: 'radial-gradient(closest-side, rgba(167,139,250,0.05), transparent 70%)' }}
      />

      {pinned ? (
        <div ref={ref} className="relative z-10" style={{ height }}>
          <div className="sticky top-0 flex h-screen items-center justify-center overflow-hidden">
            {/* Trailing scan line — the stage stays alive across the whole pin */}
            <motion.div
              style={{ left: scanX, opacity: scanOp }}
              className="pointer-events-none absolute top-0 hidden h-full w-px bg-gradient-to-b from-transparent via-brand-400/30 to-transparent sm:block"
              aria-hidden
            />
            {/* Inset frame with brand tick marks — persistent through the sequence */}
            <motion.div
              style={{ opacity: frameOp }}
              className="pointer-events-none absolute inset-x-[5vw] inset-y-[9vh] hidden border border-line/60 sm:block"
              aria-hidden
            >
              <span className="absolute -top-px left-0 h-px w-10 bg-brand-400/50" />
              <span className="absolute -top-px right-0 h-px w-10 bg-brand-400/50" />
              <span className="absolute -bottom-px left-0 h-px w-10 bg-brand-400/50" />
              <span className="absolute -bottom-px right-0 h-px w-10 bg-brand-400/50" />
            </motion.div>
            {/* Ghost REPEAT — fills the vertical band behind the active line */}
            <motion.p
              style={{ opacity: ghostOp, y: ghostY, translateX: '-50%', translateY: '-50%' }}
              className="pointer-events-none absolute left-1/2 top-1/2 select-none whitespace-nowrap font-display text-[24vw] font-extrabold uppercase leading-none tracking-tighter text-zinc-800/30 md:text-[18vw]"
              aria-hidden
            >
              REPEAT
            </motion.p>

            <div className="relative mx-auto w-full max-w-6xl px-5 text-center sm:px-8">
              <motion.div style={{ opacity: kOp }} className="mb-10">
                <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">06 — The philosophy</p>
              </motion.div>

              <div className="relative h-[20vh]">
                {LINES.map((line, i) => {
                  const s = [s1, s2, s3][i]
                  const o = [o1, o2, o3][i]
                  const y = [y1, y2, y3][i]
                  return (
                    <motion.p
                      key={line}
                      style={{ opacity: o, scale: s, y }}
                      className="absolute inset-x-0 top-0 whitespace-nowrap font-display text-[16vw] font-extrabold leading-[1.02] tracking-tighter text-zinc-50 will-change-transform md:text-[15vw]"
                    >
                      {line}
                    </motion.p>
                  )
                })}
              </div>

              <motion.p style={{ opacity: pOp, y: pY }} className="mx-auto mt-12 max-w-xl text-lg leading-relaxed text-zinc-300 sm:text-xl">
                Grind isn&rsquo;t louder. It&rsquo;s quieter. It doesn&rsquo;t chase your attention — it earns your
                consistency, one unremarkable day at a time.
              </motion.p>
            </div>
          </div>
        </div>
      ) : (
        <div ref={ref} className="relative z-10 mx-auto max-w-4xl px-5 py-28 text-center sm:px-8 sm:py-40">
          <p className="text-[11px] font-bold uppercase tracking-[0.34em] text-zinc-600">06 — The philosophy</p>
          <h2 className="mt-10 font-display text-6xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-8xl">
            {LINES.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h2>
          <p className="mx-auto mt-10 max-w-xl text-lg leading-relaxed text-zinc-400">
            Grind isn&rsquo;t louder. It&rsquo;s quieter. It doesn&rsquo;t chase your attention — it earns your
            consistency, one unremarkable day at a time.
          </p>
        </div>
      )}
    </section>
  )
}