import { useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import ProgressRing from '../components/ProgressRing.jsx'
import MonthlyGrid from '../components/MonthlyGrid.jsx'
import CountUp from '../components/CountUp.jsx'
import { fmtShort } from '../logic/dates.js'
import { computeStreaks } from '../logic/streaks.js'
import { weekProgress } from '../logic/stats.js'

export default function HabitDetail({ habitId, onClose, onEdit }) {
  const reduce = useReducedMotion()
  const habit = useStore((s) => s.habits.find((h) => h.id === habitId))
  const entries = useStore((s) => s.entries)
  const adjustments = useStore((s) => s.adjustments)
  const today = useStore((s) => s.today)
  const setValue = useStore((s) => s.setValue)
  const toggleToday = useStore((s) => s.toggleToday)

  const map = entries[habitId] || {}
  const entry = map[today]
  const streaks = useMemo(() => (habit ? computeStreaks(habit, map, today) : { current: 0, best: 0 }), [habit, map, today])
  const week = useMemo(() => (habit ? weekProgress(habit, map, today) : { done: 0, required: 7, pct: 0 }), [habit, map, today])
  const habitAdjustments = useMemo(
    () => adjustments.filter((a) => a.habit_id === habitId).sort((a, b) => (a.data < b.data ? 1 : -1)),
    [adjustments, habitId],
  )

  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const [month, setMonth] = useState(Number(today.slice(5, 7)) - 1)
  const [draft, setDraft] = useState(null)

  if (!habit) {
    return (
      <motion.div className="flex h-full items-center justify-center p-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <p className="text-sm text-muted">Hábito não encontrado.</p>
      </motion.div>
    )
  }

  const currentValue = draft ?? entry?.valor ?? 0
  const isDone = entry ? entry.completo || entry.valor >= habit.meta_atual : false
  const maxSlider = Math.max(habit.meta_atual * 3, 10)

  function commit(value) {
    setDraft(value)
    setValue(habit.id, today, value)
  }

  function step(delta) {
    const next = Math.max(0, currentValue + delta)
    commit(next)
  }

  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, x: 60 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: 60 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      className="min-h-full px-4 pt-5 pb-8"
    >
      <div className="flex items-center justify-between">
        <button className="btn-ghost !px-3" onClick={onClose}>
          ← Voltar
        </button>
        <button className="btn-ghost !px-3" onClick={() => onEdit(habit)}>
          Editar
        </button>
      </div>

      <div className="mt-5 flex items-center gap-4">
        <div
          className="flex h-16 w-16 items-center justify-center rounded-2xl text-3xl"
          style={{ background: `${habit.cor}1a`, boxShadow: `0 0 20px -4px ${habit.cor}66` }}
        >
          {habit.icone}
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-black tracking-tight">{habit.nome}</h1>
          <p className="text-sm text-muted">
            Meta {habit.tipo === 'binario' ? 'feito' : `${habit.meta_atual}${habit.unidade ? ` ${habit.unidade}` : habit.tipo === 'duracao' ? ' min' : ''}`}
            {habit.frequencia !== 'diaria' && ` · ${habit.frequencia.length} dias/semana`}
          </p>
        </div>
      </div>

      <div className="card mt-5 flex items-center justify-around">
        <div className="flex flex-col items-center gap-1">
          <ProgressRing pct={week.pct} color={habit.cor} size={84} stroke={7}>
            <span className="text-sm font-extrabold tabular-nums">{week.pct}%</span>
          </ProgressRing>
          <span className="text-xs text-muted">Semana</span>
        </div>
        <div className="text-center">
          <p className="text-3xl font-black tabular-nums" style={{ color: habit.cor }}>🔥</p>
          <p className="text-2xl font-black tabular-nums">
            <CountUp value={streaks.current} />
          </p>
          <span className="text-xs text-muted">Streak atual</span>
        </div>
        <div className="text-center">
          <p className="text-2xl font-black tabular-nums text-zinc-500">
            <CountUp value={streaks.best} />
          </p>
          <span className="text-xs text-muted">Melhor</span>
        </div>
      </div>

      {habit.tipo !== 'binario' && (
        <div className="card mt-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Hoje</span>
            <span className={`text-sm font-extrabold tabular-nums ${isDone ? '' : 'text-muted'}`} style={isDone ? { color: habit.cor } : {}}>
              {currentValue} / {habit.meta_atual} {habit.unidade || (habit.tipo === 'duracao' ? 'min' : '')}
            </span>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <button className="btn-ghost !h-11 !w-11 !p-0 text-xl" onClick={() => step(-1)}>−</button>
            <input
              type="range"
              min={0}
              max={maxSlider}
              value={currentValue}
              onChange={(e) => commit(Number(e.target.value))}
              className="flex-1"
              style={{ accentColor: habit.cor }}
            />
            <button className="btn-ghost !h-11 !w-11 !p-0 text-xl" onClick={() => step(1)}>+</button>
          </div>
          <button
            className="btn mt-4 w-full"
            style={{
              background: isDone ? habit.cor : 'transparent',
              color: isDone ? '#0a0a0a' : habit.cor,
              border: `1.5px solid ${habit.cor}`,
              boxShadow: isDone ? `0 0 20px -4px ${habit.cor}` : 'none',
            }}
            onClick={() => toggleToday(habit.id)}
          >
            {isDone ? '✓ Feito hoje' : 'Marcar feito hoje'}
          </button>
        </div>
      )}

      <div className="card mt-4">
        <MonthlyGrid habit={habit} entries={map} today={today} year={year} month={month} />
        <div className="mt-3 flex items-center justify-center gap-2">
          <button className="btn-ghost !px-3 !py-1 text-xs" onClick={() => (month === 0 ? (setMonth(11), setYear(year - 1)) : setMonth(month - 1))}>
            ‹
          </button>
          <span className="text-xs font-bold text-muted">Mês anterior</span>
          <button className="btn-ghost !px-3 !py-1 text-xs" onClick={() => { setMonth(Number(today.slice(5, 7)) - 1); setYear(Number(today.slice(0, 4))) }}>
            Hoje
          </button>
        </div>
      </div>

      <div className="card mt-4">
        <h3 className="text-sm font-bold">Ajustes de meta</h3>
        {habitAdjustments.length === 0 ? (
          <p className="mt-2 text-xs text-muted">
            Ainda nada. A meta mexe-se sozinha conforme os teus resultados — sem aviso, sem confirmação.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {habitAdjustments.slice(0, 20).map((a) => (
              <li key={a.id} className="flex items-center justify-between rounded-xl bg-panel2 px-3 py-2 text-xs">
                <span className="text-muted">{fmtShort(a.data)}</span>
                <span className={a.motivo === 'subida' ? 'font-bold text-orange-400' : 'font-bold text-sky-400'}>
                  {a.motivo === 'subida' ? '↑' : '↓'} {a.meta_anterior} → {a.meta_nova}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </motion.div>
  )
}