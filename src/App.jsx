import { useEffect, useState } from 'react'
import { motion, AnimatePresence, MotionConfig, useReducedMotion } from 'framer-motion'
import { useStore } from './store/useStore.js'
import { useT } from './i18n/index.js'
import Dashboard from './pages/Dashboard.jsx'
import Stats from './pages/Stats.jsx'
import Habits from './pages/Habits.jsx'
import Settings from './pages/Settings.jsx'
import HabitDetail from './pages/HabitDetail.jsx'
import HabitModal from './components/HabitModal.jsx'
import ToastContainer from './components/ToastContainer.jsx'
import DeloadModal from './components/DeloadModal.jsx'
import CelebrationModal from './components/CelebrationModal.jsx'
import { IconToday, IconProgress, IconHabits, IconSettings } from './components/icons.jsx'
import { startNotificationScheduler, registerPeriodicSync } from './services/notifications.js'

const TABS = [
  { id: 'hoje', key: 'tabHoje', Icon: IconToday },
  { id: 'stats', key: 'tabStats', Icon: IconProgress },
  { id: 'habits', key: 'tabHabits', Icon: IconHabits },
  { id: 'settings', key: 'tabSettings', Icon: IconSettings },
]

export default function App() {
  const reduce = useReducedMotion()
  const { t } = useT()
  const init = useStore((s) => s.init)
  const loading = useStore((s) => s.loading)
  const addHabit = useStore((s) => s.addHabit)
  const editHabit = useStore((s) => s.editHabit)
  const pendingDeload = useStore((s) => s.pendingDeload)
  const acceptDeload = useStore((s) => s.acceptDeload)
  const declineDeload = useStore((s) => s.declineDeload)
  const celebration = useStore((s) => s.celebration)
  const dismissCelebration = useStore((s) => s.dismissCelebration)

  const [tab, setTab] = useState('hoje')
  const [detailId, setDetailId] = useState(null)
  const [modal, setModal] = useState({ open: false, initial: null })

  useEffect(() => {
    init()
    startNotificationScheduler()
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
      // Keep reminders working when the installed PWA is closed (Chromium).
      registerPeriodicSync()
    }
  }, [init])

  if (loading) {
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center gap-3 bg-ink" role="status" aria-live="polite">
        <div className="relative z-10 flex flex-col items-center gap-3">
          <motion.span
            className="text-5xl"
            animate={reduce ? {} : { scale: [1, 1.15, 1] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          >
            💪
          </motion.span>
          <p className="font-display text-sm font-extrabold tracking-[0.3em] text-brand-400">{t('app.name')}</p>
        </div>
      </div>
    )
  }

  const openDetail = (id) => setDetailId(id)
  const showNav = !detailId

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-ink">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-ink/90 backdrop-blur md:flex lg:w-64">
          <div className="flex h-16 items-center px-6">
            <span className="font-display text-[15px] font-extrabold tracking-[0.28em] text-zinc-100">{t('app.name')}</span>
          </div>
          <nav className="flex flex-1 flex-col gap-1 px-3 py-2">
            {TABS.map((tabs) => {
              const active = tab === tabs.id
              return (
                <button
                  type="button"
                  key={tabs.id}
                  onClick={() => setTab(tabs.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    active ? 'text-zinc-50' : 'text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sidebar-active"
                      className="absolute inset-0 rounded-xl bg-zinc-100/[0.06] ring-1 ring-white/5"
                      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 32 }}
                    />
                  )}
                  <tabs.Icon className="relative h-5 w-5 shrink-0" />
                  <span className="relative">{t(`app.${tabs.key}`)}</span>
                </button>
              )
            })}
          </nav>
          <div className="border-t border-line px-6 py-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">{t('app.tagline')}</p>
          </div>
        </aside>

        {/* Main */}
        <main className="md:pl-60 lg:pl-64">
          <div className="mx-auto min-h-dvh w-full max-w-md pb-24 md:max-w-2xl md:pb-16">
            <AnimatePresence>
              {detailId ? (
                <motion.div
                  key="detail"
                  className="fixed inset-0 z-30 overflow-y-auto bg-ink no-scrollbar pt-[env(safe-area-inset-top)]"
                  initial={{ opacity: 1 }}
                  animate={{ opacity: 1 }}
                >
                  <HabitDetail
                    habitId={detailId}
                    onClose={() => setDetailId(null)}
                    onEdit={(h) => setModal({ open: true, initial: h })}
                  />
                </motion.div>
              ) : (
                <motion.div key={tab} className="min-h-dvh" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={tab}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -16 }}
                      transition={{ duration: 0.2 }}
                    >
                      {tab === 'hoje' && (
                        <Dashboard
                          onOpenHabit={(id) => (id == null ? setModal({ open: true, initial: null }) : openDetail(id))}
                        />
                      )}
                      {tab === 'stats' && <Stats />}
                      {tab === 'habits' && <Habits onAdd={() => setModal({ open: true, initial: null })} />}
                      {tab === 'settings' && <Settings />}
                    </motion.div>
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </main>

        {/* Mobile bottom nav */}
        {showNav && (
          <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-line bg-panel/90 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur md:hidden">
            <div className="grid grid-cols-4">
              {TABS.map((tabs) => (
                <button
                  type="button"
                  key={tabs.id}
                  onClick={() => setTab(tabs.id)}
                  aria-current={tab === tabs.id ? 'page' : undefined}
                  className={`relative flex min-h-11 flex-col items-center gap-0.5 rounded-xl py-1.5 text-xs font-semibold transition ${
                    tab === tabs.id ? 'text-brand-300' : 'text-zinc-600'
                  }`}
                >
                  {tab === tabs.id && (
                    <motion.span
                      layoutId="tab-pill"
                      className="absolute inset-0 rounded-xl bg-brand-400/15"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    />
                  )}
                  <tabs.Icon className="relative h-5 w-5" />
                  <span className="relative">{t(`app.${tabs.key}`)}</span>
                </button>
              ))}
            </div>
          </nav>
        )}
      </div>

      <HabitModal
        open={modal.open}
        onClose={() => setModal({ open: false, initial: null })}
        initial={modal.initial || undefined}
        onSubmit={async (form) => {
          const isOneTime = form.tipo === 'onetime'
          const data = {
            nome: form.nome.trim(),
            icone: form.icone,
            cor: modal.initial ? modal.initial.cor : '#a78bfa',
            tipo: form.tipo,
            meta_atual: form.tipo === 'binario' || isOneTime ? 1 : Number(form.meta_atual) || 1,
            unidade: form.tipo === 'binario' || isOneTime ? '' : form.unidade.trim(),
            passo: form.tipo === 'binario' || isOneTime ? 1 : Number(form.passo) || 1,
            frequencia: isOneTime ? null : form.frequencia,
            dias_sucesso_seguidos: Number(form.dias_sucesso_seguidos) || 7,
            falhas_semana: Number(form.falhas_semana) || 2,
            data_prazo: isOneTime ? form.data_prazo : null,
          }
          if (modal.initial) {
            await editHabit(modal.initial.id, data)
          } else {
            await addHabit(data)
          }
          setModal({ open: false, initial: null })
        }}
      />

      <DeloadModal pending={pendingDeload} onAccept={acceptDeload} onDecline={declineDeload} />

      <CelebrationModal celebration={celebration} onClose={dismissCelebration} />

      <ToastContainer />
    </MotionConfig>
  )
}
