import { useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useT } from '../i18n/index.js'
import { useLang } from '../i18n/index.js'
import { useSettings } from '../store/settings.js'
import { useStore } from '../store/useStore.js'
import { useAuth } from '../store/auth.js'
import { isSupported, getPermission, requestPermission, runCheck, showNotification } from '../services/notifications.js'
import { subscribeToPush, unsubscribeFromPush, syncPushPreferences } from '../services/push.js'
import { syncWithCloud, getLastSyncAt } from '../services/sync.js'
import { MANTRAS } from '../logic/onboarding.js'
import InstallGuide from '../components/InstallGuide.jsx'

export default function Settings() {
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const { t } = useT()
  const lang = useLang((s) => s.lang)
  const setLang = useLang((s) => s.setLang)
  const { user, profile, preferences, updateProfile, updatePreferences, signOut, localMode, updatePassword } = useAuth()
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

  const [status, setStatus] = useState(null)
  const [pendingImport, setPendingImport] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notifMsg, setNotifMsg] = useState(null)

  const [displayName, setDisplayName] = useState(profile?.display_name || '')
  const [mantraInput, setMantraInput] = useState(preferences?.mantra || '')
  const [profileMsg, setProfileMsg] = useState(null)
  const [syncState, setSyncState] = useState({ syncing: false, last: null, ok: null })
  const [showInstallGuide, setShowInstallGuide] = useState(false)

  // --- change password ---
  const [pwNew, setPwNew] = useState('')
  const [pwConfirm, setPwConfirm] = useState('')
  const [pwMsg, setPwMsg] = useState(null)
  const [pwBusy, setPwBusy] = useState(false)
  const [pwWarning, setPwWarning] = useState(null)

  function checkPwSpaces(val) {
    setPwNew(val)
    if (val.length > 0 && val.length !== val.trim().length) {
      setPwWarning('Password has leading or trailing spaces. This may prevent login later.')
    } else {
      setPwWarning(null)
    }
  }

  async function onChangePassword() {
    setPwMsg(null)
    if (pwNew.length < 6) {
      setPwMsg('pw-too-short')
      return
    }
    if (pwNew !== pwConfirm) {
      setPwMsg('pw-mismatch')
      return
    }
    setPwBusy(true)
    const { ok } = await updatePassword(pwNew)
    setPwBusy(false)
    if (ok) {
      setPwMsg('pw-ok')
      setPwNew('')
      setPwConfirm('')
      setPwWarning(null)
    } else {
      setPwMsg('pw-fail')
    }
  }

  async function onSaveProfile() {
    setProfileMsg(null)
    const prof = await updateProfile({ display_name: displayName.trim() || 'Grinder' })
    const prefs = await updatePreferences({ mantra: mantraInput.trim() || null })
    setProfileMsg(prof.ok && prefs.ok ? 'saved' : 'error')
  }

  async function onSyncNow() {
    setSyncState((s) => ({ ...s, syncing: true, ok: null }))
    const res = await syncWithCloud(user?.id)
    const last = await getLastSyncAt()
    setSyncState({ syncing: false, last, ok: res.ok })
  }

  async function onLogout() {
    try {
      await signOut()
    } catch (error) {
      console.error(error)
    } finally {
      navigate('/login', { replace: true })
    }
  }

  // Mirror reminder preferences to the cloud so the scheduled push sender can
  // compute what is due per user timezone. Local toggles remain the source for
  // in-app reminders.
  function syncCloudPrefs() {
    const s = useSettings.getState()
    syncPushPreferences({
      notifications_enabled: s.notificationsEnabled,
      daily_reminder: s.dailyReminder,
      streak_warnings: s.streakWarnings,
      overload_reminders: s.overloadReminders,
      reminder_time: s.reminderTime,
    })
  }

  async function onMaster(next) {
    setNotifMsg(null)
    if (!next) {
      setNotificationsEnabled(false)
      syncCloudPrefs()
      unsubscribeFromPush()
      return
    }
    if (!isSupported()) {
      setNotifMsg(t('settings.notifUnsupported'))
      return
    }
    let perm = getPermission()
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
      // Server push: reminders delivered even with the app fully closed
      // (the only path that works on iOS). Best effort — in-app reminders
      // keep working without it.
      const res = await subscribeToPush()
      if (res.ok) setNotifMsg(t('settings.pushEnabled'))
      else if (res.reason === 'ios-install') setNotifMsg(t('settings.iosInstallHint'))
      syncCloudPrefs()
    } else {
      setNotifMsg(t('settings.notifPermissionDenied'))
    }
  }

  // Fires the exact same notification path as real reminders, so a success
  // here proves permission + SW notification delivery on this device. If this
  // shows but scheduled reminders never do, the problem is scheduling/push,
  // not display.
  async function onTestNotification() {
    setNotifMsg(null)
    if (!isSupported()) {
      setNotifMsg(t('settings.notifUnsupported'))
      return
    }
    if (getPermission() !== 'granted') {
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
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const d = new Date()
      const pad = (n) => String(n).padStart(2, '0')
      a.download = `grind-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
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
      <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-black tracking-tight">{t('settings.title')}</h1>
        <p className="text-sm font-medium text-muted">{t('settings.subtitle')}</p>
      </motion.div>

      <div className="card mt-5">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.account')}</span>

        <label htmlFor="settings-name" className="mt-4 block text-xs font-semibold text-zinc-400">
          {t('settings.displayName')}
        </label>
        <input
          id="settings-name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base text-zinc-200 outline-none focus:border-brand-400"
          style={{ colorScheme: 'dark' }}
        />

        <label htmlFor="settings-mantra" className="mt-4 block text-xs font-semibold text-zinc-400">
          {t('settings.dailyMantra')}
        </label>
        <input
          id="settings-mantra"
          value={mantraInput}
          onChange={(e) => setMantraInput(e.target.value)}
          placeholder={t('settings.mantraPh')}
          className="mt-1.5 w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base text-zinc-200 outline-none focus:border-brand-400"
          style={{ colorScheme: 'dark' }}
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {MANTRAS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMantraInput(m)}
              className={`tap rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                mantraInput === m ? 'border-brand-400/50 bg-brand-400/15 text-brand-200' : 'border-line text-zinc-500'
              }`}
            >
              {t('onboarding.mantraLabel', m)}
            </button>
          ))}
        </div>

        <button className="btn-brand mt-4 w-full" onClick={onSaveProfile} disabled={busy}>
          {t('settings.save')}
        </button>
        {profileMsg && (
          <p className={`mt-2 text-center text-xs font-bold ${profileMsg === 'saved' ? 'text-emerald-400' : 'text-rose-400'}`}>
            {profileMsg === 'saved' ? t('settings.saved') : t('settings.saveError')}
          </p>
        )}

        {user && (
          <div className="mt-4 rounded-xl bg-panel2 px-3 py-2.5 text-xs text-zinc-500">
            <span className="block truncate font-semibold text-zinc-300">{user.email}</span>
            {localMode && <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-wide text-gold">{t('settings.localMode')}</span>}
          </div>
        )}

        {user && !localMode && (
          <div className="mt-4 border-t border-line pt-4">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">Change password</span>
            <div className="mt-3 space-y-3">
              <input
                type="password"
                autoComplete="new-password"
                value={pwNew}
                onChange={(e) => checkPwSpaces(e.target.value)}
                placeholder="New password"
                className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base text-zinc-200 outline-none focus:border-brand-400"
                style={{ colorScheme: 'dark' }}
              />
              {pwWarning && (
                <p className="text-[11px] font-semibold text-amber-400">{pwWarning}</p>
              )}
              <input
                type="password"
                autoComplete="new-password"
                value={pwConfirm}
                onChange={(e) => setPwConfirm(e.target.value)}
                placeholder="Confirm new password"
                className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base text-zinc-200 outline-none focus:border-brand-400"
                style={{ colorScheme: 'dark' }}
              />
              <button className="btn-outline-brand w-full text-xs" onClick={onChangePassword} disabled={pwBusy}>
                {pwBusy ? '…' : 'UPDATE PASSWORD'}
              </button>
              {pwMsg === 'pw-ok' && (
                <p className="text-center text-xs font-bold text-emerald-400">Password updated</p>
              )}
              {pwMsg === 'pw-too-short' && (
                <p className="text-center text-xs font-bold text-rose-400">Password must be at least 6 characters.</p>
              )}
              {pwMsg === 'pw-mismatch' && (
                <p className="text-center text-xs font-bold text-rose-400">Passwords do not match.</p>
              )}
              {pwMsg === 'pw-fail' && (
                <p className="text-center text-xs font-bold text-rose-400">Failed to update password. Try again.</p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="card mt-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.sync')}</span>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">
              {syncState.ok === false
                ? t('settings.syncFailed')
                : syncState.syncing
                  ? t('settings.syncing')
                  : syncState.last
                    ? t('settings.lastSynced')
                    : t('settings.notSynced')}
            </p>
            {syncState.last && !syncState.syncing && (
              <p className="mt-0.5 text-[11px] text-zinc-600">
                {new Date(syncState.last).toLocaleString()}
              </p>
            )}
            {syncState.ok === false && (
              <p className="mt-0.5 text-[11px] font-semibold text-rose-400">{t('settings.checkConnection')}</p>
            )}
          </div>
          <button className="btn-ghost shrink-0" onClick={onSyncNow} disabled={syncState.syncing}>
            {syncState.syncing ? '…' : t('settings.syncNow')}
          </button>
        </div>
      </div>

      <div className="card mt-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('install.settingsTitle')}</span>
        <p className="mt-1 text-xs text-zinc-500">{t('install.settingsSub')}</p>
        <button className="btn-ghost mt-3 w-full" onClick={() => setShowInstallGuide(true)}>
          {t('install.showMe')}
        </button>
      </div>

      <div className="card mt-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.session')}</span>
        <button className="btn-outline-brand mt-3 w-full text-rose-300" onClick={onLogout}>
          {t('settings.logOut')}
        </button>
      </div>

      <div className="card mt-5">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.lang')}</span>
        <div className="mt-2 flex rounded-full border border-line bg-panel2 p-0.5">
          {[
            { id: 'en', label: t('settings.english') },
            { id: 'pt', label: t('settings.portuguese') },
          ].map((l) => (
            <button
              type="button"
              key={l.id}
              onClick={() => setLang(l.id)}
              aria-pressed={lang === l.id}
              className={`tap flex-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                lang === l.id ? 'bg-brand-400/20 text-brand-200' : 'text-zinc-500'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {import.meta.env.VITE_SUPPORT_URL && (
        <div className="mt-5 overflow-hidden rounded-2xl border border-amber-400/15 bg-amber-400/[0.03] p-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-xl">☕</span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-extrabold tracking-tight text-zinc-100">{t('settings.support')}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{t('settings.supportDesc')}</p>
              <a
                href={import.meta.env.VITE_SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="tap mt-3 inline-flex h-10 items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 text-xs font-bold text-amber-200 transition hover:border-amber-400/50 hover:bg-amber-400/20"
              >
                {t('settings.supportBtn')}
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="card mt-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.notifTitle')}</span>
        <p className="mt-1 text-xs text-zinc-500">{t('settings.notifHint')}</p>

        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm font-semibold">{t('settings.master')}</span>
          <Toggle label={t('settings.master')} on={notificationsEnabled} onChange={onMaster} />
        </div>

        <button className="btn-outline-brand mt-3 w-full text-xs" onClick={onTestNotification}>
          {t('settings.testNotif')}
        </button>

        {notificationsEnabled && (
          <motion.div
            initial={reduce ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 space-y-2">
              <ToggleRow
                label={t('settings.dailyReminder')}
                on={dailyReminder}
                onChange={(v) => {
                  setDailyReminder(v)
                  syncCloudPrefs()
                }}
              />
              {dailyReminder && (
                <input
                  type="time"
                  aria-label={t('settings.dailyReminder')}
                  value={reminderTime}
                  onChange={(e) => {
                    setReminderTime(e.target.value)
                    syncCloudPrefs()
                  }}
                  className="w-full rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base text-zinc-200 outline-none focus:border-brand-400"
                  style={{ colorScheme: 'dark' }}
                />
              )}
              <ToggleRow
                label={t('settings.streakWarnings')}
                on={streakWarnings}
                onChange={(v) => {
                  setStreakWarnings(v)
                  syncCloudPrefs()
                }}
              />
              <ToggleRow
                label={t('settings.overloadReminders')}
                on={overloadReminders}
                onChange={(v) => {
                  setOverloadReminders(v)
                  syncCloudPrefs()
                }}
              />
            </div>
          </motion.div>
        )}

        {notifMsg && <p className="mt-3 text-xs font-semibold text-gold">{notifMsg}</p>}
      </div>

      <div className="card mt-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.export')}</span>
        <p className="mt-1 text-xs text-zinc-500">{t('settings.exportDesc')}</p>
        <button className="btn-brand mt-3 w-full" onClick={onExport} disabled={busy}>
          {t('settings.exportBtn')}
        </button>
      </div>

      <div className="card mt-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t('settings.import')}</span>
        <p className="mt-1 text-xs text-zinc-500">{t('settings.importDesc')}</p>
        <label className="btn-outline-brand mt-3 w-full cursor-pointer">
          {t('settings.importBtn')}
          <input type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
        </label>
      </div>

      {status && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className={`mt-4 text-center text-sm font-bold ${
            status === 'error' ? 'text-rose-400' : 'text-brand-300'
          }`}
        >
          {status === 'exported' && t('settings.exported')}
          {status === 'imported' && t('settings.imported')}
          {status === 'error' && t('settings.importError')}
        </motion.p>
      )}

      <AnimatePresence>
        {pendingImport && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
              transition={{ type: 'spring', stiffness: 300, damping: 26 }}
              className="w-full max-w-sm rounded-3xl border border-line bg-panel p-5"
            >
              <h3 className="text-lg font-extrabold">{t('settings.confirmTitle')}</h3>
              <p className="mt-2 text-sm text-muted">{t('settings.confirmText')}</p>
              <div className="mt-5 flex gap-2.5">
                <button className="btn-ghost flex-1" onClick={() => setPendingImport(null)}>
                  {t('settings.cancel')}
                </button>
                <button className="btn-brand flex-1" onClick={confirmImport} disabled={busy}>
                  {t('settings.confirm')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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
      className={`tap relative flex h-11 w-14 shrink-0 items-center rounded-full p-1 transition-colors ${on ? '' : 'bg-zinc-700'}`}
      style={on ? { background: '#34d399', boxShadow: '0 0 14px -2px rgba(52,211,153,0.9)' } : {}}
    >
      <motion.span
        layout
        className="h-6 w-6 rounded-full bg-white shadow"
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