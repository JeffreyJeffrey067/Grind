import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import { useSettings } from '../store/settings.js'
import HabitRow from '../components/HabitRow.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ProgressRing from '../components/ProgressRing.jsx'
import CountUp from '../components/CountUp.jsx'
import { fromKey, addDays, datePart, isScheduledDay, isOneTime, isOneTimeDue } from '../logic/dates.js'
import { computeStreaks, isStreakAtRisk } from '../logic/streaks.js'
import { getOverloadNudge } from '../logic/progressive.js'
import { weekProgress, dayProgress, dailyProgress } from '../logic/stats.js'
import { habitState, dailyContract } from '../logic/state.js'
import InstallGuide from '../components/InstallGuide.jsx'
import { isStandalone, detectPlatform, getInstallPromptDismissed, setInstallPromptDismissed } from '../logic/pwa.js'

function greetingFor(today, greetings) {
  const dayOfYear = Math.floor((fromKey(today) - new Date(fromKey(today).getFullYear(), 0, 0)) / 86400000)
  return greetings[dayOfYear % greetings.length]
}

export default function Dashboard({ onOpenHabit }) {
  const reduce = useReducedMotion()
  const { t, tList } = useT()
  const habits = useStore((s) => s.habits)
  const entries = useStore((s) => s.entries)
  const adjustments = useStore((s) => s.adjustments)
  const today = useStore((s) => s.today)
  const toggleToday = useStore((s) => s.toggleToday)
  const reminderTime = useSettings((s) => s.reminderTime)

  const [standalone] = useState(() => isStandalone())
  const [platform] = useState(() => detectPlatform())
  const [installDismissed, setInstallDismissed] = useState(() => getInstallPromptDismissed())
  const [showInstallGuide, setShowInstallGuide] = useState(false)
  const showInstall = !standalone && (platform === 'ios' || platform === 'android') && !installDismissed

  const active = habits.filter((h) => h.ativo)
  const greet = greetingFor(today, tList('dashboard.greeting'))

  const data = useMemo(
    () =>
      active.map((habit) => {
        const map = entries[habit.id] || {}
        const entry = map[today]
        return {
          habit,
          entry,
          state: habitState(habit, entry, adjustments, today),
          streaks: computeStreaks(habit, map, today),
          week: weekProgress(habit, map, today),
          day: dayProgress(habit, entry),
          scheduled: isScheduledDay(habit, today),
          onetimeDue: isOneTimeDue(habit, today),
          atRisk: isStreakAtRisk(habit, map, today),
          nudge: getOverloadNudge(habit, map, today),
        }
      }),
    [active, entries, adjustments, today],
  )

  const scheduled = useMemo(() => data.filter((d) => d.scheduled), [data])
  const contract = useMemo(() => dailyContract(scheduled.map((d) => ({ state: d.state }))), [scheduled])

  const onetimeDue = useMemo(() => data.filter((d) => d.onetimeDue), [data])
  const recurring = useMemo(() => data.filter((d) => !isOneTime(d.habit)), [data])
  const atRisk = useMemo(() => data.filter((d) => d.atRisk), [data])
  const nudgeHabits = useMemo(() => data.filter((d) => d.nudge), [data])

  const overall = useMemo(() => dailyProgress(active, entries, today), [active, entries, today])
  const bestStreak = useMemo(() => data.reduce((m, d) => Math.max(m, d.streaks.current), 0), [data])

  const fullDays = useMemo(() => {
    if (!data.length) return 0
    const start = data.reduce((m, d) => {
      const created = datePart(d.habit.data_criacao)
      return created && created > m ? created : m
    }, today)
    let count = 0
    let cursor = start
    while (cursor <= today) {
      const anyScheduled = data.some((d) => isScheduledDay(d.habit, cursor))
      if (anyScheduled) {
        const allDone = data.every((d) => {
          const e = entries[d.habit.id]?.[cursor]
          return !isScheduledDay(d.habit, cursor) || (e && (e.completo || (e.valor ?? 0) >= d.habit.meta_atual))
        })
        if (allDone) count += 1
      }
      cursor = addDays(cursor, 1)
    }
    return count
  }, [data, entries, today])

  const [bannerDismissed, setBannerDismissed] = useState(false)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(id)
  }, [])
  const showReminder = useMemo(() => {
    if (bannerDismissed || contract.remaining <= 0) return false
    const [h, m] = (reminderTime || '20:00').split(':').map(Number)
    return now.getHours() * 60 + now.getMinutes() >= h * 60 + m
  }, [bannerDismissed, contract.remaining, reminderTime, now])

  const briefing = useMemo(() => {
    if (contract.total === 0) return null
    if (contract.remaining === 0) return { text: t('dashboard.briefingClosed'), tone: 'text-emerald-400' }
    if (atRisk.length > 0) return { text: t('dashboard.briefingAtRisk'), tone: 'text-gold' }
    if (contract.below > 0) return { text: t('dashboard.briefingBelow'), tone: 'text-gold' }
    if (contract.remaining === 1) return { text: t('dashboard.briefingOneLeft'), tone: 'text-zinc-400' }
    return { text: t('dashboard.briefingPartial', contract.remaining), tone: 'text-zinc-400' }
  }, [contract, atRisk, t])

  return (
    <div className="px-5 pt-7 pb-8">
      <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="font-display text-[26px] font-extrabold leading-tight tracking-tight">{greet.line}</h1>
        <p className="mt-1 text-sm text-muted">{greet.sub}</p>
      </motion.div>

      {showInstall && (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-5 flex items-center gap-3 rounded-2xl border border-line bg-panel/40 px-4 py-3"
        >
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">{t('install.bannerTitle')}</p>
            <p className="text-xs text-muted">{t('install.bannerSub')}</p>
          </div>
          <button
            onClick={() => setShowInstallGuide(true)}
            className="shrink-0 text-xs font-bold text-brand-300 hover:text-brand-200"
          >
            {t('install.showMe')}
          </button>
          <button
            onClick={() => {
              setInstallDismissed(true)
              setInstallPromptDismissed(true)
            }}
            aria-label={t('install.notNow')}
            className="tap -m-1 shrink-0 rounded-full p-1.5 text-zinc-500 hover:text-zinc-200"
          >
            ✕
          </button>
        </motion.div>
      )}

      {/* TODAY */}
      {contract.total > 0 && (
        <motion.section
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="mt-6 rounded-3xl border border-line bg-panel/40 px-5 py-4"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-zinc-500">{t('dashboard.todayLabel')}</p>
              <p className="mt-2 flex items-baseline gap-1.5 font-display font-extrabold leading-none">
                <span className="text-4xl tabular-nums">{contract.met}</span>
                <span className="text-xl text-zinc-600">/ {contract.total}</span>
              </p>
              {briefing && <p className={`mt-1.5 text-xs font-bold ${briefing.tone}`}>{briefing.text}</p>}
            </div>
            <ProgressRing pct={overall} color={overall >= 100 ? '#34d399' : '#e4e4e7'} size={104} stroke={9}>
              <div className="text-center">
                <CountUp value={overall} className="font-display text-[26px] font-extrabold leading-none tabular-nums" />
                <p className="mt-0.5 text-[8px] font-bold uppercase tracking-[0.18em] text-zinc-500">%</p>
              </div>
            </ProgressRing>
          </div>
        </motion.section>
      )}

      {/* Due today (one-time commitments) */}
      {onetimeDue.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">{t('dashboard.onetimeToday')}</span>
          </div>
          <div className="space-y-2">
            <AnimatePresence mode="popLayout">
              {onetimeDue.map((d) => (
                <motion.div
                  key={d.habit.id}
                  layout
                  initial={reduce ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                >
                  <HabitRow
                    habit={d.habit}
                    entry={d.entry}
                    pct={d.day}
                    state={d.state}
                    onOpen={() => onOpenHabit(d.habit.id)}
                    onToggle={toggleToday}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Recurring habits */}
      <div className="mt-6 space-y-6">
        <div className="space-y-2">
          <AnimatePresence mode="popLayout">
            {recurring.map((d) => (
              <motion.div
                key={d.habit.id}
                layout
                initial={reduce ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              >
                <HabitRow
                  habit={d.habit}
                  entry={d.entry}
                  pct={d.day}
                  state={d.state}
                  atRisk={d.atRisk}
                  nudge={d.nudge}
                  onOpen={() => onOpenHabit(d.habit.id)}
                  onToggle={toggleToday}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {active.length === 0 && (
        <div className="mt-4">
          <EmptyState variant={0} onAction={() => onOpenHabit(null)} />
        </div>
      )}

      {/* Interventions */}
      {(atRisk.length > 0 || nudgeHabits.length > 0) && (
        <div className="mt-8 space-y-2">
          {atRisk.length > 0 && (
            <button className="card flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left" onClick={() => onOpenHabit(atRisk[0].habit.id)}>
              <span className="text-base">🔥</span>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-zinc-300">{t('dashboard.atRisk', atRisk.length)}</span>
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-gold">{t('dashboard.completeToday')}</span>
            </button>
          )}
          {nudgeHabits.length > 0 && (
            <button className="card flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left" onClick={() => onOpenHabit(nudgeHabits[0].habit.id)}>
              <span className="text-base">↑</span>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-zinc-300">{t('dashboard.readyUp', nudgeHabits.length)}</span>
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-brand-300">{t('dashboard.levelUp')}</span>
            </button>
          )}
        </div>
      )}

      {/* Evidence */}
      {active.length > 0 && (
        <div className="mt-8 flex items-center justify-center gap-10 text-center">
          <div>
            <p className="font-display text-2xl font-bold tabular-nums leading-none">
              <CountUp value={bestStreak} />
            </p>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted">{t('dashboard.streak')}</p>
          </div>
          <span className="h-8 w-px bg-line" aria-hidden />
          <div>
            <p className="font-display text-2xl font-bold tabular-nums leading-none">
              <CountUp value={fullDays} />
            </p>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted">{t('dashboard.fullDays')}</p>
          </div>
        </div>
      )}

      <AnimatePresence>
        {showReminder && (
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
            className="mt-6 flex items-start justify-between gap-3 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3"
          >
            <p className="text-sm font-semibold text-gold">⏰ {t('dashboard.reminderMsg')}</p>
            <button
              onClick={() => setBannerDismissed(true)}
              aria-label={t('reminder.close')}
              className="-m-2 shrink-0 rounded-full p-2 text-lg leading-none text-gold/70 hover:text-gold"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <InstallGuide open={showInstallGuide} onClose={() => setShowInstallGuide(false)} />
    </div>
  )
}
