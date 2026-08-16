import { motion, useReducedMotion } from 'framer-motion'

const MESSAGES = [
  { icon: '🧱', text: 'Nada aqui ainda. Adiciona um hábito e começa a construir.' },
  { icon: '🔥', text: 'Sem hábitos, sem grind. Cria o primeiro agora.' },
  { icon: '⚡', text: 'A preguiça está a ganhar. Larga-lhe o primeiro hábito.' },
]

export default function EmptyState({ onAction, actionLabel, variant = 0 }) {
  const reduce = useReducedMotion()
  const msg = MESSAGES[variant % MESSAGES.length]
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="card flex flex-col items-center gap-4 py-10 text-center"
    >
      <motion.span
        className="animate-float-slow text-5xl"
        animate={reduce ? {} : { scale: [1, 1.08, 1] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
      >
        {msg.icon}
      </motion.span>
      <p className="max-w-[260px] text-sm font-medium text-zinc-400">{msg.text}</p>
      {onAction && (
        <button className="btn-primary" onClick={onAction}>
          {actionLabel || 'Adicionar hábito'}
        </button>
      )}
    </motion.div>
  )
}