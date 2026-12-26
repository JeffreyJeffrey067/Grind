import { motion, useReducedMotion } from 'framer-motion'
import { monthCells, fromKey } from '../logic/dates.js'
import { isDayCompleted } from '../logic/streaks.js'
import { useT } from '../i18n/index.js'

export default function MonthlyGrid({ habit, entries, today, year, month, selected, onSelect }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const cells = monthCells(`${year}-${String(month + 1).padStart(2, '0')}-01`)
  const meta = habit.meta_atual
  const weekdays = tList('weekdays')
  const months = tList('months')

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-sm font-bold">{months[month] || ''} {year}</span>
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-wide text-muted">
          <span>−</span>
          {['#1c1c20', '#a78bfa'].map((c) => (
            <span key={c} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />
          ))}
          <span>+</span>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-0.5 min-w-0">
        {weekdays.map((w, i) => (
          <span key={i} className="flex items-center justify-center text-[10px] font-medium text-muted">
            {w}
          </span>
        ))}
        {cells.map((cell, i) => {
          const entry = entries[cell.date]
          const done = isDayCompleted(habit, entry, meta)
          const hasNote = !!(entry && entry.nota)
          const d = fromKey(cell.date)
          const isToday = cell.date === today
          const isSelected = cell.date === selected
          const opacity = cell.inMonth ? 1 : 0.15
          return (
            <motion.button
              key={cell.date}
              type="button"
              disabled={!cell.inMonth}
              aria-label={`${cell.date}${done ? `, ${t('habitRow.doneToday')}` : ''}`}
              onClick={() => cell.inMonth && onSelect && onSelect(cell.date)}
              initial={reduce ? false : { scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: cell.inMonth ? 1 : 0.15 }}
              transition={
                reduce
                  ? { duration: 0 }
                  : { delay: 0.015 * i, type: 'spring', stiffness: 300, damping: 20 }
              }
              className="relative flex aspect-square items-center justify-center rounded-[5px] text-[9px] font-semibold"
              style={{
                background: done ? '#a78bfa' : '#1c1c20',
                color: done ? '#0a0a0a' : '#a1a1aa',
                opacity,
                boxShadow: isSelected ? '0 0 0 1px #a78bfa' : 'none',
              }}
              title={cell.date}
            >
              {isToday && <span className="absolute left-1 top-1 h-1 w-1 rounded-full bg-zinc-100" />}
              <span className={done ? 'hidden' : ''}>{d.getDate()}</span>
              {hasNote && <span className="absolute bottom-0.5 right-0.5 h-1 w-1 rounded-full bg-white/80" />}
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}