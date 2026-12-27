import { useState } from 'react'
import { motion, Reorder } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import HabitModal from '../components/HabitModal.jsx'
import { fmtShort, freqKind } from '../logic/dates.js'
import { minimumVersionText } from '../logic/minimum.js'

export async function confirmDelete(clearConfirming, removeHabit, id) {
  clearConfirming()
  await removeHabit(id)
}

export default function Habits({ onAdd }) {
  const { t, tList } = useT()
  const habits = useStore((s) => s.habits)
  const toggleActive = useStore((s) => s.toggleActive)
  const removeHabit = useStore((s) => s.removeHabit)
  const reorderHabits = useStore((s) => s.reorderHabits)
  const [confirming, setConfirming] = useState(null)
  const [editing, setEditing] = useState(null)

  const active = habits.filter((h) => h.ativo)
  const inactive = habits.filter((h) => !h.ativo)

  const detailText = (h) => {
    let base
    if (h.tipo === 'binario') base = t('habits.binary')
    else if (h.tipo === 'onetime') base = t('habitRow.onetimeDue', fmtShort(h.data_prazo, tList('months')))
    else {
      const unit = h.tipo === 'duracao' ? ' min' : h.unidade ? ` ${h.unidade}` : ''
      base = `${h.meta_atual}${unit} · ${
        freqKind(h) === 'daily' ? t('habitRow.daily') : t('habitRow.perWeek', h.frequencia.length)
      }`
    }
    const minimumText = minimumVersionText(h)
    return minimumText ? `${base} · ${t('habitRow.minimumVersion', minimumText)}` : base
  }

  function renderActions(h) {
    if (confirming === h.id) {
      return (
        <div className="flex gap-1.5">
          <button className="tap btn !px-2 !py-1 text-xs font-bold text-fg" onClick={() => confirmDelete(() => setConfirming(null), removeHabit, h.id)}>
            {t('habits.delete')}
          </button>
          <button className="tap btn-ghost !px-2 !py-1 text-xs" onClick={() => setConfirming(null)}>
            {t('habits.no')}
          </button>
        </div>
      )
    }
    return (
      <>
        <button className="tap btn-ghost !px-2.5 !py-1.5 text-xs" onClick={() => setEditing(h)}>
          {t('habits.edit')}
        </button>
        <button
          className={`tap flex h-11 w-14 items-center rounded-full border border-edge p-1 ${h.ativo ? 'bg-accent' : 'bg-accent/15'}`}
          onClick={() => toggleActive(h.id)}
          aria-label={t('habits.activeAria')}
          aria-pressed={h.ativo}
        >
          <motion.span
            className="h-6 w-6 rounded-full bg-ink ring-1 ring-edge"
            animate={{ x: h.ativo ? 28 : 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          />
        </button>
        <button className="tap -m-1 flex h-11 w-11 items-center justify-center text-xs font-semibold text-muted" onClick={() => setConfirming(h.id)} aria-label={t('habits.delete')}>
          {t('habits.delete')}
        </button>
      </>
    )
  }

  return (
    <div className="px-4 pt-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-fg">{t('habits.title')}</h1>
        <p className="text-sm font-medium text-muted">{t('habits.subtitle')}</p>
      </div>

      <button className="btn-primary mt-5 w-full" onClick={onAdd}>
        {t('habits.add')}
      </button>

      {active.length > 0 && (
        <p className="mt-3 text-[11px] text-muted">{t('habits.reorderAria')}</p>
      )}

      <div className="mt-4">
        <Reorder.Group axis="y" values={active.map((h) => h.id)} onReorder={(ids) => reorderHabits(ids)} className="space-y-3">
          {active.map((h) => (
            <Reorder.Item
              key={h.id}
              value={h.id}
              className={`card select-none ${h.tipo === 'onetime' ? 'border-dashed' : ''}`}
              style={{ touchAction: 'none' }}
            >
              <div className="flex w-full items-center gap-3">
                <span className="flex h-10 w-5 shrink-0 cursor-grab select-none items-center justify-center text-sm text-muted active:cursor-grabbing" aria-hidden>
                  ⋮⋮
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-panel2 text-xl">
                  {h.icone}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{h.nome}</p>
                  <p className="text-xs text-muted">{detailText(h)}</p>
                </div>
                {renderActions(h)}
              </div>
            </Reorder.Item>
          ))}
        </Reorder.Group>
      </div>

      {inactive.length > 0 && (
        <>
          <h2 className="mt-6 text-xs font-bold uppercase tracking-widest text-muted">{t('habits.paused')}</h2>
          <div className="mt-2 space-y-3">
            {inactive.map((h) => (
              <div
                key={h.id}
                className="card flex items-center gap-3 opacity-[0.55]"
              >
                  <span className="w-4 select-none" aria-hidden />
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-panel2 text-xl">
                    {h.icone}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{h.nome}</p>
                    <p className="text-xs text-muted">{detailText(h)}</p>
                  </div>
                {renderActions(h)}
              </div>
            ))}
          </div>
        </>
      )}

      {habits.length === 0 && (
        <p className="card mt-4 text-center text-sm text-muted">{t('habits.empty')}</p>
      )}

      <HabitModal
        open={!!editing}
        onClose={() => setEditing(null)}
        initial={editing || undefined}
        onSubmit={async (form) => {
          const isOneTime = form.tipo === 'onetime'
          await useStore.getState().editHabit(editing.id, {
            nome: form.nome.trim(),
            versao_minima: (form.versao_minima || '').trim(),
            icone: form.icone,
            cor: form.cor,
            tipo: form.tipo,
            meta_atual: form.tipo === 'binario' || isOneTime ? 1 : Number(form.meta_atual) || 1,
            unidade: form.tipo === 'binario' || isOneTime ? '' : form.unidade.trim(),
            passo: form.tipo === 'binario' || isOneTime ? 1 : Number(form.passo) || 1,
            frequencia: isOneTime ? null : form.frequencia,
            dias_sucesso_seguidos: Number(form.dias_sucesso_seguidos) || 7,
            falhas_semana: Number(form.falhas_semana) || 2,
            data_prazo: isOneTime ? form.data_prazo : null,
          })
          setEditing(null)
        }}
      />
    </div>
  )
}
