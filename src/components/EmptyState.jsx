import { motion, useReducedMotion } from 'framer-motion'
import { useT } from '../i18n/index.js'

export default function EmptyState({ onAction, actionLabel, variant = 0 }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const list = tList('empty.list')
  const msg = list[variant % list.length] || list[0]
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center gap-4 px-6 py-16 text-center"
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
          {actionLabel || t('empty.action')}
        </button>
      )}
    </motion.div>
  )
}