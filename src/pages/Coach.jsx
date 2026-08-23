import { useMemo, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useStore } from '../store/useStore.js'
import { useT } from '../i18n/index.js'
import { buildAiContext } from '../logic/aiContext.js'
import { requestCoach, CoachError } from '../services/coach.js'

export default function Coach() {
  const reduce = useReducedMotion()
  const { t, lang } = useT()
  const habits = useStore((s) => s.habits)
  const entries = useStore((s) => s.entries)
  const goals = useStore((s) => s.goals)
  const milestones = useStore((s) => s.milestones)
  const today = useStore((s) => s.today)

  const context = useMemo(
    () => buildAiContext({ habits, entries, goals, milestones, today }),
    [habits, entries, goals, milestones, today],
  )

  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [question, setQuestion] = useState('')

  async function run(type, q) {
    setLoading(true)
    setResult(null)
    setError(null)
    try {
      const { text } = await requestCoach({ type, context, question: q, lang })
      setResult({ type, text })
    } catch (e) {
      setError(e instanceof CoachError ? e.code : 'network')
    } finally {
      setLoading(false)
    }
  }

  const errorText = (code) => {
    const map = {
      empty: t('coach.errorEmpty'),
      'empty-response': t('coach.errorEmptyResponse'),
      timeout: t('coach.errorTimeout'),
      network: t('coach.errorNetwork'),
      'rate-limit': t('coach.errorRateLimit'),
      'no-key': t('coach.errorNoKey'),
      'bad-request': t('coach.errorBadRequest'),
      invalid: t('coach.errorInvalid'),
      upstream: t('coach.errorUpstream'),
    }
    return map[code] || t('coach.errorNetwork')
  }

  return (
    <div className="px-4 pt-6 pb-8">
      <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-black tracking-tight">🧠 {t('coach.title')}</h1>
        <p className="text-sm font-medium text-muted">{t('coach.subtitle')}</p>
      </motion.div>

      <div className="card mt-5">
        <span className="text-sm font-bold">{t('coach.dailyTitle')}</span>
        <p className="mt-1 text-xs text-zinc-500">{t('coach.dailyDesc')}</p>
        <button className="btn-brand mt-3 w-full" onClick={() => run('daily')} disabled={loading}>
          {t('coach.dailyBtn')}
        </button>
      </div>

      <div className="card mt-4">
        <span className="text-sm font-bold">{t('coach.weeklyTitle')}</span>
        <p className="mt-1 text-xs text-zinc-500">{t('coach.weeklyDesc')}</p>
        <button className="btn-brand mt-3 w-full" onClick={() => run('weekly')} disabled={loading}>
          {t('coach.weeklyBtn')}
        </button>
      </div>

      <div className="card mt-4">
        <span className="text-sm font-bold">{t('coach.askTitle')}</span>
        <p className="mt-1 text-xs text-zinc-500">{t('coach.askDesc')}</p>
        <textarea
          className="mt-3 w-full resize-none rounded-xl border border-line bg-panel2 px-3 py-2.5 text-base text-zinc-200 outline-none focus:border-brand-400"
          placeholder={t('coach.askPh')}
          maxLength={500}
          rows={3}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button
          className="btn-brand mt-3 w-full"
          onClick={() => run('ask', question)}
          disabled={loading || !question.trim()}
        >
          {t('coach.askBtn')}
        </button>
      </div>

      <AnimatePresence mode="wait">
        {loading && (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="status"
            aria-live="polite"
            className="card mt-4 flex items-center gap-3"
          >
            <motion.span
              className="text-lg"
              animate={reduce ? {} : { rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            >
              ⏳
            </motion.span>
            <span className="text-xs font-semibold text-muted">{t('coach.loading')}</span>
          </motion.div>
        )}

        {!loading && error && (
          <motion.div
            key="error"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="alert"
            className="card mt-4 border-rose-500/30 text-sm font-semibold text-rose-300"
          >
            {errorText(error)}
          </motion.div>
        )}

        {!loading && result && (
          <motion.div
            key="result"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="card mt-4"
          >
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted">
              {result.type === 'weekly' ? t('coach.weeklyTitle') : result.type === 'ask' ? t('coach.askTitle') : t('coach.dailyTitle')}
            </p>
            <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-zinc-200">{result.text}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}