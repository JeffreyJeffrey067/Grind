import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../store/auth.js'
import { useStore } from '../store/useStore.js'
import { useT, useLang } from '../i18n/index.js'
import { syncWithCloud } from '../services/sync.js'
import {
  PRIMARY_GOALS,
  FOCUS_OPTIONS,
  MANTRAS,
  resolvePrimaryGoal,
  buildInitialHabits,
  buildInitialPreferences,
  onboardingSummary,
} from '../logic/onboarding.js'
import Button from '../components/ui/Button.jsx'

const DRAFT_KEY = 'grind.onboarding.draft'

const STEPS = ['Language', 'Welcome', 'Goal', 'Focus', 'Mantra', 'Commit']

function loadDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null') || {}
  } catch {
    return {}
  }
}

function saveDraft(draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
  } catch {
    /* ignore */
  }
}

function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* ignore */
  }
}

export default function Onboarding() {
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const { t, lang } = useT()
  const setLang = useLang((s) => s.setLang)
  const { user, profile, updateProfile, updatePreferences } = useAuth()

  const initial = useMemo(loadDraft, [])
  const [step, setStep] = useState(0)
  const [goal, setGoal] = useState(initial.goal || '')
  const [customGoal, setCustomGoal] = useState(initial.customGoal || '')
  const [focusIds, setFocusIds] = useState(initial.focusIds || [])
  const [mantra, setMantra] = useState(initial.mantra || '')
  const [customMantra, setCustomMantra] = useState(initial.customMantra || '')
  const [committing, setCommitting] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    document.title = 'Setup — Grind'
  }, [])

  useEffect(() => {
    saveDraft({ goal, customGoal, focusIds, mantra, customMantra })
  }, [goal, customGoal, focusIds, mantra, customMantra])

  const summary = onboardingSummary({
    goal,
    customGoal,
    focusIds,
    mantra,
    customMantra,
  })

  function toggleFocus(id) {
    setFocusIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  async function commit() {
    if (committing) return
    setCommitting(true)
    setError(null)
    try {
      const goalData = resolvePrimaryGoal({ id: goal, customTitle: customGoal })
      const habits = buildInitialHabits(focusIds)
      const prefs = buildInitialPreferences({ preset: mantra || undefined, custom: customMantra }, lang)

      await updateProfile({
        display_name: profile?.display_name || user?.email?.split('@')[0] || 'Grinder',
        onboarding_completed: true,
      })
      await updatePreferences({ ...prefs, lang: prefs.lang || 'en' })

      const store = useStore.getState()
      if (goalData) {
        await store.addGoal({ ...goalData, descricao: '', data_prazo: '', meta_volume: null })
      }
      for (const h of habits) {
        await store.addHabit(h)
      }

      await syncWithCloud(user.id)
      clearDraft()
      navigate('/app', { replace: true })
    } catch (e) {
      console.error(e)
      setError(t('onboarding.error'))
      setCommitting(false)
    }
  }

  const canContinue = step !== 2 || (goal && (goal !== 'personal' || customGoal.trim()))

  function next() {
    if (!canContinue) return
    if (step === STEPS.length - 1) return commit()
    setStep((s) => s + 1)
  }

  return (
    <div className="relative flex min-h-dvh flex-col bg-ink">
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden
        style={{
          background: `radial-gradient(560px at 50% 0%, rgba(167,139,250,${0.05 + step * 0.008}), transparent 70%)`,
        }}
      />

      <header className="relative z-10 mx-auto flex h-16 w-full max-w-xl items-center justify-between px-6">
        <span className="font-display text-xs font-extrabold tracking-[0.3em] text-zinc-200">GRIND</span>
        <div
          className="flex items-center gap-1.5"
          role="progressbar"
          aria-label={t('onboarding.progress', step + 1, STEPS.length)}
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step + 1}
          aria-valuetext={t('onboarding.progress', step + 1, STEPS.length)}
        >
          {STEPS.map((s, i) => (
            <span
              key={s}
              className={`h-1 rounded-full transition-all duration-300 ${i <= step ? 'w-5 bg-brand-400' : 'w-2 bg-zinc-700'}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
          className={`text-xs font-semibold text-zinc-500 transition hover:text-zinc-200 disabled:pointer-events-none ${step === 0 ? 'invisible' : ''}`}
          aria-label={t('onboarding.backAria')}
        >
          ←
        </button>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-6 pb-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -28 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            {step === 0 && (
              <StepShell>
                <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-600">GRIND</p>
                <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-zinc-50 sm:text-5xl">
                  {t('onboarding.langTitle')}
                </h1>
                <p className="mt-3 text-sm text-zinc-500">{t('onboarding.langSub')}</p>
                <div className="mt-8 space-y-2.5">
                  {[
                    { id: 'pt', label: t('settings.portuguese') },
                    { id: 'en', label: t('settings.english') },
                  ].map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setLang(l.id)}
                      aria-pressed={lang === l.id}
                      className={`tap flex items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition ${
                        lang === l.id
                          ? 'border-brand-400/50 bg-brand-400/10'
                          : 'border-line bg-panel/60 hover:border-zinc-600'
                      }`}
                    >
                      <span className={`text-sm font-semibold ${lang === l.id ? 'text-brand-200' : 'text-zinc-300'}`}>
                        {l.label}
                      </span>
                      {lang === l.id && <span className="text-sm font-bold text-brand-300">✓</span>}
                    </button>
                  ))}
                </div>
              </StepShell>
            )}

            {step === 1 && (
              <StepShell>
                <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-600">
                  {profile?.display_name ? t('onboarding.welcomeName', profile.display_name) : t('onboarding.welcome')}
                </p>
                <h1 className="mt-4 font-display text-5xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-6xl">
                  {t('onboarding.welcomeTitle')}
                </h1>
                <p className="mt-5 max-w-sm text-base leading-relaxed text-zinc-500">
                  {t('onboarding.welcomeSub')}
                </p>
              </StepShell>
            )}

            {step === 2 && (
              <StepShell>
                <StepTitle n="1" title={t('onboarding.stepGoal')} />
                <div className="mt-8 grid grid-cols-2 gap-2.5">
                  {PRIMARY_GOALS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGoal(g.id)}
                      aria-pressed={goal === g.id}
                      className={`tap flex items-center gap-2.5 rounded-2xl border px-4 py-3.5 text-left transition ${
                        goal === g.id
                          ? 'border-brand-400/50 bg-brand-400/10'
                          : 'border-line bg-panel/60 hover:border-zinc-600'
                      }`}
                    >
                      <span className="text-xl">{g.emoji}</span>
                      <span className={`text-sm font-semibold ${goal === g.id ? 'text-brand-200' : 'text-zinc-300'}`}>
                        {t(`onboarding.goalOptions.${g.id}`)}
                      </span>
                    </button>
                  ))}
                </div>
                {goal === 'personal' && (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3">
                    <label htmlFor="custom-goal" className="sr-only">
                      {t('onboarding.goalLabel')}
                    </label>
                    <input
                      id="custom-goal"
                      value={customGoal}
                      onChange={(e) => setCustomGoal(e.target.value)}
                      placeholder={t('onboarding.goalPh')}
                      className="w-full rounded-2xl border border-line bg-panel2 px-4 py-3.5 text-base text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-brand-400/70"
                      autoFocus
                    />
                  </motion.div>
                )}
              </StepShell>
            )}

            {step === 3 && (
              <StepShell>
                <StepTitle n="2" title={t('onboarding.stepFocus')} />
                <p className="mt-3 text-sm text-zinc-500">{t('onboarding.focusSub')}</p>
                <div className="mt-7 grid grid-cols-2 gap-2.5">
                  {FOCUS_OPTIONS.map((f) => {
                    const on = focusIds.includes(f.id)
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => toggleFocus(f.id)}
                        aria-pressed={on}
                        className={`tap flex items-center gap-2.5 rounded-2xl border px-4 py-3.5 text-left transition ${
                          on ? 'border-brand-400/50 bg-brand-400/10' : 'border-line bg-panel/60 hover:border-zinc-600'
                        }`}
                      >
                        <span className="text-xl">{f.emoji}</span>
                        <span className={`text-sm font-semibold ${on ? 'text-brand-200' : 'text-zinc-300'}`}>{t(`onboarding.focusOptions.${f.id}`)}</span>
                      </button>
                    )
                  })}
                </div>
              </StepShell>
            )}

            {step === 4 && (
              <StepShell>
                <StepTitle n="3" title={t('onboarding.stepMantra')} />
                <div className="mt-8 flex flex-wrap gap-2.5">
                  {MANTRAS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMantra(m)}
                      aria-pressed={mantra === m}
                      className={`tap rounded-full border px-5 py-3 text-sm font-semibold transition ${
                        mantra === m
                          ? 'border-brand-400/60 bg-brand-400/15 text-brand-100'
                          : 'border-line bg-panel/60 text-zinc-400 hover:border-zinc-600'
                      }`}
                    >
                      {t('onboarding.mantraLabel', m)}
                    </button>
                  ))}
                </div>
                <div className="mt-5">
                  <label htmlFor="custom-mantra" className="mb-2 block text-xs font-semibold text-zinc-500">
                    {t('onboarding.mantraCustom')}
                  </label>
                  <input
                    id="custom-mantra"
                    value={customMantra}
                    onChange={(e) => {
                      setCustomMantra(e.target.value)
                      if (e.target.value.trim()) setMantra('')
                    }}
                    placeholder={t('onboarding.mantraPh')}
                    className="w-full rounded-2xl border border-line bg-panel2 px-4 py-3.5 text-base text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-brand-400/70"
                  />
                </div>
              </StepShell>
            )}

            {step === 5 && (
              <StepShell>
                <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-600">{t('onboarding.commitLabel')}</p>
                <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-zinc-50">
                  {t('onboarding.commitTitle')}
                </h1>
                <p className="mt-3 text-sm font-semibold text-zinc-500">{t('onboarding.commitSub')}</p>

                <div className="mt-8 space-y-3">
                  <SummaryRow label={t('onboarding.summaryGoal')}>
                    {summary.goal
                      ? goal === 'personal'
                        ? summary.goal.nome
                        : t(`onboarding.goalOptions.${goal}`)
                      : t('onboarding.notSet')}
                  </SummaryRow>
                  <SummaryRow label={t('onboarding.summaryFocus')}>
                    {summary.focus.length
                      ? summary.focus.map((f) => t(`onboarding.focusOptions.${f.id}`)).join(' · ')
                      : t('onboarding.none')}
                  </SummaryRow>
                  <SummaryRow label={t('onboarding.summaryStandard')}>
                    {summary.focus.length ? t('onboarding.standardsSet', summary.focus.length) : t('onboarding.none')}
                  </SummaryRow>
                  <SummaryRow label={t('onboarding.summaryMantra')}>
                    {summary.mantra ? `“${t('onboarding.mantraLabel', summary.mantra)}”` : t('onboarding.none')}
                  </SummaryRow>
                </div>

                <p className="mt-6 text-sm leading-relaxed text-zinc-500">
                  {summary.focus.length ? t('onboarding.commitNote', summary.focus.length) : t('onboarding.addLater')}
                </p>

                {error && (
                  <div role="alert" className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm font-medium text-rose-300">
                    {error}
                  </div>
                )}
              </StepShell>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="relative z-10 mx-auto w-full max-w-xl px-6 pb-10">
        <Button onClick={next} size="lg" className="w-full tracking-wide" disabled={committing || !canContinue}>
          {step === STEPS.length - 1 ? (committing ? t('onboarding.settingUp') : t('onboarding.start')) : t('onboarding.continue')}
        </Button>
        {step === STEPS.length - 1 && !committing && (
          <p className="mt-3 text-center text-xs text-zinc-600">{t('onboarding.editableLater')}</p>
        )}
      </footer>
    </div>
  )
}

function StepShell({ children }) {
  return <div>{children}</div>
}

function StepTitle({ n, title }) {
  const { t } = useT()
  return (
    <div>
      <p className="font-display text-xs font-bold text-brand-400">{t('onboarding.step', n)}</p>
      <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-zinc-50 sm:text-5xl">
        {title}
      </h1>
    </div>
  )
}

function SummaryRow({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 rounded-2xl border border-line bg-panel/60 px-4 py-3.5">
      <span className="shrink-0 text-[11px] font-bold uppercase tracking-widest text-zinc-500">{label}</span>
      <span className="text-right text-sm font-semibold text-zinc-100">{children}</span>
    </div>
  )
}
