import { motion, useReducedMotion } from 'framer-motion'
import { monthCells, fromKey, monthName, WEEKDAY_KEYS } from '../logic/dates.js'
import { isDayCompleted } from '../logic/streaks.js'

export default function MonthlyGrid({ habit, entries, today, year, month }) {
  const reduce = useReducedMotion()
  const cells = monthCells(`${year}-${String(month + 1).padStart(2, '0')}-01`)
  const meta = habit.meta_atual

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-sm font-bold">{monthName(month)} {year}</span>
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-wide text-muted">
          <span>Menos</span>
          {['#1c1c20', `${habit.cor}44`, `${habit.cor}77`, habit.cor].map((c) => (
            <span key={c} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />
          ))}
          <span>Mais</span>
        </div>
      </div>
      <div className="grid grid-cols-[auto_repeat(7,1fr)] gap-1">
        {['', ...WEEKDAY_KEYS].map((w, i) => (
          <span key={i} className="flex items-center justify-center text-[10px] font-medium text-muted">
            {w}
          </span>
        ))}
        {cells.map((cell, i) => {
          const entry = entries[cell.date]
          const done = isDayCompleted(habit, entry, meta)
          const d = fromKey(cell.date)
          const isToday = cell.date === today
          const opacity = cell.inMonth ? 1 : 0.15
          return (
            <motion.div
              key={cell.date}
              initial={reduce ? false : { scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: cell.inMonth ? 1 : 0.15 }}
              transition={
                reduce
                  ? { duration: 0 }
                  : { delay: 0.015 * i, type: 'spring', stiffness: 300, damping: 20 }
              }
              className="flex aspect-square items-center justify-center rounded-[5px] text-[9px] font-semibold"
              style={{
                background: done ? habit.cor : '#1c1c20',
                opacity,
                boxShadow: done ? `0 0 8px -1px ${habit.cor}77` : 'none',
              }}
              title={`${cell.date}${done ? ' · feito' : ''}`}
            >
              {isToday && <span className="h-1.5 w-1.5 rounded-full bg-black" />}
              <span className={done ? 'hidden' : ''}>{d.getDate()}</span>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}