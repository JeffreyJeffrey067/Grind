import { useState } from 'react'
import { motion } from 'framer-motion'
import { useT } from '../i18n/index.js'
import { useLang } from '../i18n/index.js'
import { useSettings } from '../store/settings.js'
import { useStore } from '../store/useStore.js'
import { isSupported, getPermission, requestPermission, runCheck, showNotification, syncNativeReminders } from '../services/notifications.js'
import InstallGuide from '../components/InstallGuide.jsx'
import { saveBackup } from '../services/backup.js'
import { useNativeTabBarHold } from '../services/nativeTabBarOverlay.js'
import { useNativeTabBarStatus } from '../store/nativeTabBarStatus.js'

export default function Settings() {
  const { t } = useT()
  const lang = useLang((s) => s.lang)
  const setLang = useLang((s) => s.setLang)
  const reminderTime = useSettings((s) => s.reminderTime)
  const setReminderTime = useSettings((s) => s.setReminderTime)
  const notificationsEnabled = useSettings((s) => s.notificationsEnabled)
  const setNotificationsEnabled = useSettings((s) => s.setNotificationsEnabled)
  const dailyReminder = useSettings((s) => s.dailyReminder)
  const setDailyReminder = useSettings((s) => s.setDailyReminder)
  const streakWarnings = useSettings((s) => s.streakWarnings)
  const setStreakWarnings = useSettings((s) => s.setStreakWarnings)
  const overloadReminders = useSettings((s) => s.overloadReminders)
  const setOverloadReminders = useSettings((s) => s.setOverloadReminders)
  const soundEnabled = useSettings((s) => s.soundEnabled)
  const setSoundEnabled = useSettings((s) => s.setSoundEnabled)

  const [status, setStatus] = useState(null)
  const [pendingImport, setPendingImport] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notifMsg, setNotifMsg] = useState(null)
  const [showInstallGuide, setShowInstallGuide] = useState(false)
  const nativeBarStatus = useNativeTabBarStatus((s) => s.status)
  const nativeBarError = useNativeTabBarStatus((s) => s.error)
  useNativeTabBarHold(!!pendingImport, 'import-confirm')

  async function onMaster(next) {
    setNotifMsg(null)
    if (!next) {
      setNotificationsEnabled(false)
      syncNativeReminders()
      return
    }
    if (!isSupported()) {
      setNotifMsg(t('settings.notifUnsupported'))
      return
    }
    let perm = await getPermission()
    if (perm === 'default') {
      try {
        perm = await requestPermission()
      } catch {
        perm = 'denied'
      }
    }
    if (perm === 'granted') {
      setNotificationsEnabled(true)
      runCheck()
    } else {
      setNotifMsg(t('settings.notifPermissionDenied'))
    }
  }

  async function onTestNotification() {
    setNotifMsg(null)
    if (!isSupported()) {
      setNotifMsg(t('settings.notifUnsupported'))
      return
    }
    if ((await getPermission()) !== 'granted') {
      setNotifMsg(t('settings.notifPermissionDenied'))
      return
    }
    const ok = await showNotification(t('notifications.dailyTitle'), {
      body: t('settings.testNotifBody'),
      tag: 'grind-test',
    })
    setNotifMsg(ok ? t('settings.testNotifOk') : t('settings.testNotifFail'))
  }

  async function onExport() {
    try {
      setBusy(true)
      const data = await useStore.getState().exportBackup()
      await saveBackup(data)
      setStatus('exported')
    } catch (e) {
      console.error(e)
    } finally {
      setBusy(false)
    }
  }

  async function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const payload = JSON.parse(text)
      if (!payload || !Array.isArray(payload.habits) || !Array.isArray(payload.entries) || !Array.isArray(payload.adjustments)) {
        setStatus('error')
        return
      }
      setPendingImport(payload)
    } catch {
      setStatus('error')
    }
  }

  async function confirmImport() {
    if (!pendingImport) return
    try {
      setBusy(true)
      await useStore.getState().importBackup(pendingImport)
      setStatus('imported')
    } catch (e) {
      console.error(e)
      setStatus('error')
    } finally {
      setBusy(false)
      setPendingImport(null)
    }
  }

  return (
    <div className="px-4 pt-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-fg">{t('settings.title')}</h1>
        <p className="text-sm font-medium text-muted">{t('settings.subtitle')}</p>
      </div>

      {nativeBarStatus === 'error' && (
        <div className="card mt-5" role="alert">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.nativeBarTitle')}</span>
          <p className="mt-1 text-xs text-muted">{t('settings.nativeBarError')}</p>
          {nativeBarError && (
            <p className="mt-2 break-words rounded-xl bg-panel2 px-3 py-2 font-mono text-[11px] text-fg">{nativeBarError}</p>
          )}
        </div>
      )}

      <div className="card mt-5">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.lang')}</span>
        <div className="mt-2 flex rounded-full border border-edge bg-panel2 p-0.5">
          {[
            { id: 'en', label: t('settings.english') },
            { id: 'pt', label: t('settings.portuguese') },
          ].map((l) => (
            <button
              type="button"
              key={l.id}
              onClick={() => setLang(l.id)}
              aria-pressed={lang === l.id}
              className={`tap flex-1 rounded-full px-3 py-1.5 text-xs font-bold ${
                lang === l.id ? 'bg-accent/15 text-fg' : 'text-muted'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card mt-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.notifTitle')}</span>
        <p className="mt-1 text-xs text-muted">{t('settings.notifHint')}</p>

        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm font-semibold">{t('settings.master')}</span>
          <Toggle label={t('settings.master')} on={notificationsEnabled} onChange={onMaster} />
        </div>

        <button className="btn-outline-accent mt-3 w-full text-xs" onClick={onTestNotification}>
          {t('settings.testNotif')}
        </button>

        {notificationsEnabled && (
          <div>
            <div className="mt-3 space-y-2">
              <ToggleRow
                label={t('settings.dailyReminder')}
                on={dailyReminder}
                onChange={(v) => {
                  setDailyReminder(v)
                  syncNativeReminders()
                }}
              />
              {dailyReminder && (
                <input
                  type="time"
                  aria-label={t('settings.dailyReminder')}
                  value={reminderTime}
                  onChange={(e) => {
                    setReminderTime(e.target.value)
                    syncNativeReminders()
                  }}
                  className="w-full rounded-xl border border-edge bg-panel2 px-3 py-2.5 text-base text-fg outline-none focus:border-accent"
                />
              )}
              <ToggleRow label={t('settings.streakWarnings')} on={streakWarnings} onChange={setStreakWarnings} />
              <ToggleRow label={t('settings.overloadReminders')} on={overloadReminders} onChange={setOverloadReminders} />
            </div>
          </div>
        )}

        {notifMsg && <p className="mt-3 text-xs font-semibold text-fg">{notifMsg}</p>}
      </div>

      <div className="card mt-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.soundTitle')}</span>
        <p className="mt-1 text-xs text-muted">{t('settings.soundHint')}</p>
        <div className="mt-3">
          <ToggleRow label={t('settings.soundLabel')} on={soundEnabled} onChange={setSoundEnabled} />
        </div>
      </div>

      <div className="card mt-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.export')}</span>
        <p className="mt-1 text-xs text-muted">{t('settings.exportDesc')}</p>
        <button className="btn-accent mt-3 w-full" onClick={onExport} disabled={busy}>
          {t('settings.exportBtn')}
        </button>
      </div>

      <div className="card mt-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.import')}</span>
        <p className="mt-1 text-xs text-muted">{t('settings.importDesc')}</p>
        <label className="btn-outline-accent mt-3 w-full cursor-pointer">
          {t('settings.importBtn')}
          <input type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
        </label>
      </div>

      {status && (
        <p className="mt-4 text-center text-sm font-bold text-fg">
          {status === 'exported' && t('settings.exported')}
          {status === 'imported' && t('settings.imported')}
          {status === 'error' && t('settings.importError')}
        </p>
      )}

      <div className="card mt-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('install.settingsTitle')}</span>
        <p className="mt-1 text-xs text-muted">{t('install.settingsSub')}</p>
        <button className="btn-ghost mt-3 w-full" onClick={() => setShowInstallGuide(true)}>
          {t('install.showMe')}
        </button>
      </div>

      {pendingImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/70 px-8">
          <div className="w-full max-w-sm rounded-3xl border border-edge bg-panel p-5">
              <h3 className="text-lg font-extrabold">{t('settings.confirmTitle')}</h3>
              <p className="mt-2 text-sm text-muted">{t('settings.confirmText')}</p>
              <div className="mt-5 flex gap-2.5">
                <button className="btn-ghost flex-1" onClick={() => setPendingImport(null)}>
                  {t('settings.cancel')}
                </button>
                <button className="btn-accent flex-1" onClick={confirmImport} disabled={busy}>
                  {t('settings.confirm')}
                </button>
              </div>
          </div>
        </div>
      )}

      <InstallGuide open={showInstallGuide} onClose={() => setShowInstallGuide(false)} />
    </div>
  )
}

function Toggle({ label, on, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`tap relative flex h-11 w-14 shrink-0 items-center rounded-full border border-edge p-1 ${on ? 'bg-accent' : 'bg-accent/15'}`}
    >
      <motion.span
        className="h-6 w-6 rounded-full bg-ink ring-1 ring-edge"
        animate={{ x: on ? 28 : 0 }}
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      />
    </button>
  )
}

function ToggleRow({ label, on, onChange }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-panel2 px-3 py-2">
      <span className="text-xs font-semibold">{label}</span>
      <Toggle label={label} on={on} onChange={onChange} />
    </div>
  )
}
