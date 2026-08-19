import { motion, useReducedMotion } from 'framer-motion'

export default function LoadingScreen({ label = 'GRIND' }) {
  const reduce = useReducedMotion()
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-3 bg-ink">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
        <div
          className="absolute rounded-full"
          style={{
            top: '-140px',
            left: '-120px',
            width: 'min(70vw, 420px)',
            height: 'min(70vw, 420px)',
            background: 'radial-gradient(closest-side, rgba(167,139,250,0.14), transparent 70%)',
          }}
        />
      </div>
      <motion.span
        className="relative z-10 text-4xl"
        animate={reduce ? {} : { scale: [1, 1.12, 1] }}
        transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
      >
        💪
      </motion.span>
      <p className="relative z-10 font-display text-sm font-extrabold tracking-[0.3em] text-brand-400">
        {label}
      </p>
    </div>
  )
}