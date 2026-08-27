import { motion, useReducedMotion } from 'framer-motion'

const WEEK = [
  { d: 'M', done: true },
  { d: 'T', done: true },
  { d: 'W', done: true },
  { d: 'T', done: false },
  { d: 'F', done: false },
  { d: 'S', done: false },
  { d: 'S', done: false },
]

export default function HeroVisual() {
  const reduce = useReducedMotion()
  const size = 260
  const stroke = 2.5
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = 78
  const offset = c * (1 - pct / 100)

  return (
    <div className="relative mx-auto flex h-[340px] w-full max-w-[400px] items-center justify-center sm:h-[380px]">
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{ background: 'radial-gradient(closest-side, rgba(167,139,250,0.07), transparent 72%)' }}
      />

      <motion.div
        initial={reduce ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
        className="relative"
      >
        <motion.div
          animate={reduce ? undefined : { y: [0, -10, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut', delay: 1.4 }}
          className="relative"
        >
          <motion.div
            animate={reduce ? undefined : { rotate: 360 }}
            transition={{ duration: 180, repeat: Infinity, ease: 'linear' }}
            className="relative"
          >
          <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1c1c20" strokeWidth={stroke} />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#c4b5fd"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            initial={false}
            animate={{ strokeDashoffset: offset }}
            transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 40, damping: 16, delay: 0.5 }}
          />
          </svg>
          </motion.div>

          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <motion.p
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, duration: 0.6 }}
              className="font-display text-[64px] font-extrabold leading-none tabular-nums tracking-tighter text-zinc-50"
            >
              47
            </motion.p>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.28em] text-zinc-500">day streak</p>
          </div>
        </motion.div>
      </motion.div>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className="absolute bottom-2 left-1/2 w-full max-w-[280px] -translate-x-1/2"
      >
        <motion.div
          whileHover={reduce ? undefined : { y: -4 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        >
        <div className="flex items-center justify-between rounded-2xl border border-line bg-panel/70 px-4 py-3 backdrop-blur">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">This week</p>
            <p className="mt-0.5 text-sm font-bold text-zinc-100">
              3<span className="text-zinc-500">/7 days</span>
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {WEEK.map((day, i) => (
              <motion.span
                key={i}
                initial={reduce ? false : { scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 1.1 + i * 0.08, type: 'spring', stiffness: 300, damping: 22 }}
                className={`flex h-6 w-6 items-center justify-center rounded-md text-[9px] font-bold ${
                  day.done ? 'bg-[#34d399] text-black' : 'bg-[#1c1c20] text-zinc-500'
                }`}
              >
                {day.d ? day.d : '·'}
              </motion.span>
            ))}
          </div>
        </div>
        </motion.div>
      </motion.div>
    </div>
  )
}