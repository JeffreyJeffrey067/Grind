import { useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import HabitModal from '../components/HabitModal.jsx'

export default function Habits({ onAdd }) {
  const reduce = useReducedMotion()
  const habits = useStore((s) => s.habits)
  const toggleActive = useStore((s) => s.toggleActive)
  const removeHabit = useStore((s) => s.removeHabit)
  const [confirming, setConfirming] = useState(null)
  const [editing, setEditing] = useState(null)

  const active = habits.filter((h) => h.ativo)
  const inactive = habits.filter((h) => !h.ativo)

  function renderRow(h) {
    return (
      <motion.div
        layout
        key={h.id}
        initial={reduce ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, x: -40 }}
        className="card flex items-center gap-3"
        style={{ opacity: h.ativo ? 1 : 0.55 }}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-xl text-xl" style={{ background: `${h.cor}1a` }}>
          {h.icone}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{h.nome}</p>
          <p className="text-xs text-muted">
            {h.tipo === 'binario' ? 'Binário' : `${h.meta_atual}${h.unidade ? ` ${h.unidade}` : ''}`}
            {' · '}
            {h.frequencia === 'diaria' ? 'diário' : `${h.frequencia.length}d/semana`}
          </p>
        </div>
        {confirming === h.id ? (
          <div className="flex gap-1.5">
            <button className="btn !px-2 !py-1 text-xs font-bold text-rose-400" onClick={async () => { await removeHabit(h.id); setConfirming(null) }}>
              Apagar
            </button>
            <button className="btn-ghost !px-2 !py-1 text-xs" onClick={() => setConfirming(null)}>
              Não
            </button>
          </div>
        ) : (
          <>
            <button className="btn-ghost !px-2.5 !py-1.5 text-xs" onClick={() => setEditing(h)}>
              Editar
            </button>
            <button
              className={`flex h-7 w-12 items-center rounded-full p-0.5 transition ${h.ativo ? 'bg-emerald-500' : 'bg-zinc-700'}`}
              onClick={() => toggleActive(h.id)}
              aria-label="Ativo"
            >
              <motion.span
                layout
                className="h-6 w-6 rounded-full bg-white shadow"
                animate={{ x: h.ativo ? 20 : 0 }}
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 30 }}
              />
            </button>
            <button className="text-lg text-muted" onClick={() => setConfirming(h.id)} aria-label="Apagar">
              🗑
            </button>
          </>
        )}
      </motion.div>
    )
  }

  return (
    <div className="px-4 pt-6 pb-8">
      <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-black tracking-tight">Hábitos</h1>
        <p className="text-sm font-medium text-muted">Gerir o teu arsenal.</p>
      </motion.div>

      <button className="btn-primary mt-5 w-full" onClick={onAdd}>
        + Novo hábito
      </button>

      <div className="mt-4 space-y-3">
        <AnimatePresence>{active.map(renderRow)}</AnimatePresence>
      </div>

      {inactive.length > 0 && (
        <>
          <h2 className="mt-6 text-xs font-bold uppercase tracking-widest text-muted">Pausados</h2>
          <div className="mt-2 space-y-3">
            <AnimatePresence>{inactive.map(renderRow)}</AnimatePresence>
          </div>
        </>
      )}

      {habits.length === 0 && (
        <p className="card mt-4 text-center text-sm text-muted">Nada por aqui. Cria o teu primeiro hábito.</p>
      )}

      <HabitModal
        open={!!editing}
        onClose={() => setEditing(null)}
        initial={editing || undefined}
        onSubmit={async (form) => {
          await useStore.getState().editHabit(editing.id, {
            nome: form.nome.trim(),
            icone: form.icone,
            cor: form.cor,
            tipo: form.tipo,
            meta_atual: form.tipo === 'binario' ? 1 : Number(form.meta_atual) || 1,
            unidade: form.tipo === 'binario' ? '' : form.unidade.trim(),
            passo: form.tipo === 'binario' ? 1 : Number(form.passo) || 1,
            frequencia: form.frequencia,
            dias_sucesso_seguidos: Number(form.dias_sucesso_seguidos) || 7,
            falhas_semana: Number(form.falhas_semana) || 2,
          })
          setEditing(null)
        }}
      />
    </div>
  )
}