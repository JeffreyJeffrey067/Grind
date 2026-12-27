import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MotionConfig } from 'framer-motion'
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
import DayComplete from './components/DayComplete.jsx'
import { IconToday, IconProgress, IconHabits, IconSettings } from './components/icons.jsx'
import { startNotificationScheduler, registerPeriodicSync } from './services/notifications.js'
import { isNativeApp } from './logic/native.js'
import { isDayComplete, claimDayCelebration } from './logic/celebration.js'
import { successHaptic } from './services/haptics.js'
import { playDayCompleteSound } from './services/sound.js'
import { createNativeTabBarController } from './services/nativeTabBar.js'
import { detectNativeTabBarSupport } from './services/nativeCapability.js'
import { useNativeTabBarStatus } from './store/nativeTabBarStatus.js'
import { useNativeTabBarHold, useNativeTabBarHolds } from './services/nativeTabBarOverlay.js'
import { useKeyboardOpen } from './services/keyboardGuard.js'

const TABS = [
  { id: 'hoje', key: 'tabHoje', Icon: IconToday, sfSymbol: 'bolt', selectedSfSymbol: 'bolt.fill' },
  { id: 'stats', key: 'tabStats', Icon: IconProgress, sfSymbol: 'chart.line.uptrend.xyaxis' },
  { id: 'habits', key: 'tabHabits', Icon: IconHabits, sfSymbol: 'square.grid.2x2', selectedSfSymbol: 'square.grid.2x2.fill' },
  { id: 'settings', key: 'tabSettings', Icon: IconSettings, sfSymbol: 'slider.horizontal.3' },
]

export default function App() {
  const { t, lang } = useT()
  const init = useStore((s) => s.init)
  const loading = useStore((s) => s.loading)
  const addHabit = useStore((s) => s.addHabit)
  const editHabit = useStore((s) => s.editHabit)
  const pendingDeload = useStore((s) => s.pendingDeload)
  const acceptDeload = useStore((s) => s.acceptDeload)
  const declineDeload = useStore((s) => s.declineDeload)
  const habits = useStore((s) => s.habits)
  const entries = useStore((s) => s.entries)
  const adjustments = useStore((s) => s.adjustments)
  const today = useStore((s) => s.today)

  const [tab, setTab] = useState('hoje')
  const [detailId, setDetailId] = useState(null)
  const [modal, setModal] = useState({ open: false, initial: null })
  const [showDayComplete, setShowDayComplete] = useState(false)
  const wasDayComplete = useRef(null)
  const closeDayComplete = useCallback(() => setShowDayComplete(false), [])

  const keyboardOpen = useKeyboardOpen()
  useNativeTabBarHold(keyboardOpen, 'keyboard')
  const overlayHolds = useNativeTabBarHolds()
  const setNativeStatus = useNativeTabBarStatus((s) => s.setStatus)
  const [nativeSupported, setNativeSupported] = useState(false)
  const [nativeTabBar, setNativeTabBar] = useState(false)
  const [nativeSpace, setNativeSpace] = useState('0px')
  const nativeControllerRef = useRef(null)
  const nativeHidden = !!detailId || overlayHolds
  const nativeTabs = useMemo(
    () =>
      TABS.map((tabDef) => ({
        id: tabDef.id,
        title: t(`app.${tabDef.key}`),
        icon: { ios: { sfSymbol: tabDef.sfSymbol } },
        ...(tabDef.selectedSfSymbol ? { selectedIcon: { ios: { sfSymbol: tabDef.selectedSfSymbol } } } : {}),
      })),
    // `t` changes with `lang`; rebuilding on every render would be wasteful.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang],
  )
  const nativeDesiredRef = useRef(null)
  nativeDesiredRef.current = { tabs: nativeTabs, selectedId: tab, hidden: nativeHidden }

  useEffect(() => {
    init()
    startNotificationScheduler()
    if (!isNativeApp() && import.meta.env.PROD && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
      // Keep reminders working when the installed PWA is closed (Chromium).
      registerPeriodicSync()
    }
  }, [init])

  useEffect(() => {
    if (loading) return
    const complete = isDayComplete(habits, entries, adjustments, today)
    const previous = wasDayComplete.current
    wasDayComplete.current = complete
    if (previous === null) return
    if (!previous && complete && claimDayCelebration(today)) {
      successHaptic()
      playDayCompleteSound()
      setShowDayComplete(true)
    }
  }, [loading, habits, entries, adjustments, today])

  useEffect(() => {
    if (loading) return undefined
    let cancelled = false
    setNativeStatus('checking', null)
    detectNativeTabBarSupport()
      .then((result) => {
        if (cancelled) return
        if (result.error) {
          setNativeSupported(false)
          setNativeStatus('error', result.error)
          return
        }
        if (!result.supported) {
          setNativeSupported(false)
          setNativeStatus('unsupported', null)
          return
        }
        setNativeStatus('opening', null)
        setNativeSupported(true)
      })
      .catch((error) => {
        if (cancelled) return
        setNativeSupported(false)
        setNativeStatus('error', `Device.getInfo: ${error instanceof Error ? error.message : String(error)}`)
      })
    return () => {
      cancelled = true
    }
  }, [loading, setNativeStatus])

  useEffect(() => {
    if (loading || !nativeSupported) return undefined
    const controller = createNativeTabBarController({
      onTabSelect: (id) => {
        if (TABS.some((tabDef) => tabDef.id === id)) setTab(id)
      },
      onReady: (opened) => {
        setNativeTabBar(opened)
        if (!opened) {
          setNativeSpace('0px')
          if (useNativeTabBarStatus.getState().status !== 'error') {
            setNativeStatus('error', 'native tab bar did not open')
          }
        }
      },
      onHealthy: () => setNativeStatus('active', null),
      onSpace: (space) => setNativeSpace(space),
      onError: (error) => {
        console.warn('[native-tabbar]', error)
        setNativeStatus('error', error instanceof Error ? error.message : String(error))
      },
    })
    nativeControllerRef.current = controller
    controller.start(nativeDesiredRef.current)
    return () => {
      controller.dispose()
      if (nativeControllerRef.current === controller) nativeControllerRef.current = null
      setNativeTabBar(false)
      setNativeSpace('0px')
    }
  }, [loading, nativeSupported, setNativeStatus])

  useEffect(() => {
    if (loading || !nativeSupported) return
    nativeControllerRef.current?.update(nativeDesiredRef.current)
  }, [loading, nativeSupported, tab, lang, nativeHidden])

  useEffect(() => {
    if (!nativeTabBar) return undefined
    const root = document.documentElement
    root.classList.add('native-tabbar')
    root.style.setProperty('--grind-native-tabbar-space', nativeSpace)
    return () => {
      root.classList.remove('native-tabbar')
      root.style.removeProperty('--grind-native-tabbar-space')
    }
  }, [nativeTabBar, nativeSpace])

  if (loading) {
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center gap-3 bg-ink" role="status" aria-live="polite">
        <div className="relative z-10 flex flex-col items-center gap-3">
          <p className="font-display text-sm font-extrabold tracking-[0.3em] text-fg">{t('app.name')}</p>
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
            <span className="font-display text-[15px] font-extrabold tracking-[0.28em] text-fg">{t('app.name')}</span>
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
                  className={`relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                    active ? 'text-fg' : 'text-muted hover:text-fg'
                  }`}
                >
                  {active && <span className="absolute inset-0 rounded-xl bg-accent/10" />}
                  <tabs.Icon className="relative h-5 w-5 shrink-0" />
                  <span className="relative">{t(`app.${tabs.key}`)}</span>
                </button>
              )
            })}
          </nav>
          <div className="border-t border-line px-6 py-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted">{t('app.tagline')}</p>
          </div>
        </aside>

        {/* Main */}
        <main className="md:pl-60 lg:pl-64">
          <div className="app-content mx-auto min-h-dvh w-full max-w-md pb-24 md:max-w-2xl md:pb-16">
            {detailId ? (
              <div className="fixed inset-0 z-30 overflow-y-auto bg-ink no-scrollbar pt-[env(safe-area-inset-top)]">
                <HabitDetail
                  habitId={detailId}
                  onClose={() => setDetailId(null)}
                  onEdit={(h) => setModal({ open: true, initial: h })}
                />
              </div>
            ) : (
              <div key={tab} className="screen-enter">
                {tab === 'hoje' && (
                  <Dashboard
                    onOpenHabit={(id) => (id == null ? setModal({ open: true, initial: null }) : openDetail(id))}
                  />
                )}
                {tab === 'stats' && <Stats />}
                {tab === 'habits' && <Habits onAdd={() => setModal({ open: true, initial: null })} />}
                {tab === 'settings' && <Settings />}
              </div>
            )}
          </div>
        </main>

        {/* Mobile bottom nav */}
        {showNav && !nativeTabBar && (
          <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t border-line bg-panel/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur md:hidden">
            <div className="grid grid-cols-4">
              {TABS.map((tabs) => (
                <button
                  type="button"
                  key={tabs.id}
                  onClick={() => setTab(tabs.id)}
                  aria-current={tab === tabs.id ? 'page' : undefined}
                  className={`relative flex min-h-11 flex-col items-center gap-0.5 rounded-xl py-1.5 text-xs font-semibold ${
                    tab === tabs.id ? 'text-fg' : 'text-muted'
                  }`}
                >
                  {tab === tabs.id && <span className="absolute inset-0 rounded-xl bg-accent/10" />}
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
            versao_minima: (form.versao_minima || '').trim(),
            icone: form.icone,
            cor: modal.initial ? modal.initial.cor : '#EDEDED',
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

      {showDayComplete && <DayComplete onClose={closeDayComplete} />}

      <ToastContainer />
    </MotionConfig>
  )
}
