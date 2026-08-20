import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../store/auth.js'
import { useStore } from '../store/useStore.js'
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

const STEPS = ['Welcome', 'Goal', 'Focus', 'Mantra', 'Commit']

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
      const prefs = buildInitialPreferences({ preset: mantra || undefined, custom: customMantra })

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
      setError('Could not finish setup. Please try again.')
      setCommitting(false)
    }
  }

  function next() {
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
        <div className="flex items-center gap-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={STEPS.length - 1} aria-valuenow={step}>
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
          className={`text-xs font-semibold text-zinc-500 transition hover:text-zinc-200 ${step === 0 ? 'invisible' : ''}`}
          aria-label="Back"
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
                <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-600">
                  {profile?.display_name ? `Welcome, ${profile.display_name}` : 'Welcome'}
                </p>
                <h1 className="mt-4 font-display text-5xl font-extrabold leading-[1.02] tracking-tight text-zinc-50 sm:text-6xl">
                  Let&rsquo;s establish
                  <br />
                  your standard.
                </h1>
                <p className="mt-5 max-w-sm text-base leading-relaxed text-zinc-500">
                  A few choices. One standard. Then the work begins.
                </p>
              </StepShell>
            )}

            {step === 1 && (
              <StepShell>
                <StepTitle n="1" title="What are you trying to change?" />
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
                        {g.label}
                      </span>
                    </button>
                  ))}
                </div>
                {goal === 'personal' && (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3">
                    <label htmlFor="custom-goal" className="sr-only">
                      Your goal
                    </label>
                    <input
                      id="custom-goal"
                      value={customGoal}
                      onChange={(e) => setCustomGoal(e.target.value)}
                      placeholder="Name your goal…"
                      className="w-full rounded-2xl border border-line bg-panel2 px-4 py-3.5 text-base text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-brand-400/70"
                      autoFocus
                    />
                  </motion.div>
                )}
              </StepShell>
            )}

            {step === 2 && (
              <StepShell>
                <StepTitle n="2" title="What behaviours will get you there?" />
                <p className="mt-3 text-sm text-zinc-500">Pick a few. Each one becomes a daily standard.</p>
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
                        <span className={`text-sm font-semibold ${on ? 'text-brand-200' : 'text-zinc-300'}`}>{f.label}</span>
                      </button>
                    )
                  })}
                </div>
              </StepShell>
            )}

            {step === 3 && (
              <StepShell>
                <StepTitle n="3" title="What do you want to remember when resistance shows up?" />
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
                      {m}
                    </button>
                  ))}
                </div>
                <div className="mt-5">
                  <label htmlFor="custom-mantra" className="mb-2 block text-xs font-semibold text-zinc-500">
                    Or write your own
                  </label>
                  <input
                    id="custom-mantra"
                    value={customMantra}
                    onChange={(e) => {
                      setCustomMantra(e.target.value)
                      if (e.target.value.trim()) setMantra('')
                    }}
                    placeholder="Something only you would say…"
                    className="w-full rounded-2xl border border-line bg-panel2 px-4 py-3.5 text-base text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-brand-400/70"
                  />
                </div>
              </StepShell>
            )}

            {step === 4 && (
              <StepShell>
                <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-600">Your grind</p>
                <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-zinc-50">
                  Ready to commit?
                </h1>

                <div className="mt-8 space-y-3">
                  <SummaryRow label="Goal">
                    {summary.goal ? summary.goal.nome : 'Not set yet'}
                  </SummaryRow>
                  <SummaryRow label="Focus">
                    {summary.focus.length ? summary.focus.map((f) => f.label).join(' · ') : 'None'}
                  </SummaryRow>
                  <SummaryRow label="Standard">
                    {summary.focus.length
                      ? `${summary.focus.length} habit${summary.focus.length > 1 ? 's' : ''} · configured`
                      : 'None'}
                  </SummaryRow>
                  <SummaryRow label="Mantra">
                    {summary.mantra ? `“${summary.mantra}”` : 'None'}
                  </SummaryRow>
                </div>

                <p className="mt-6 text-sm leading-relaxed text-zinc-500">
                  {summary.focus.length
                    ? `${summary.focus.length} habit${summary.focus.length > 1 ? 's' : ''} will be set today. You can adjust anything later.`
                    : 'You can add habits anytime from the app.'}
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
        <Button onClick={next} size="lg" className="w-full tracking-wide" disabled={committing}>
          {step === STEPS.length - 1 ? (committing ? 'SETTING UP…' : 'START GRINDING') : 'CONTINUE'}
        </Button>
        {step === STEPS.length - 1 && !committing && (
          <p className="mt-3 text-center text-xs text-zinc-600">Everything can be edited later in Settings.</p>
        )}
      </footer>
    </div>
  )
}

function StepShell({ children }) {
  return <div>{children}</div>
}

function StepTitle({ n, title }) {
  return (
    <div>
      <p className="font-display text-xs font-bold text-brand-400">Step {n} / 4</p>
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