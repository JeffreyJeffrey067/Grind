import { validateQuestion, parseCoachResponse } from '../logic/coach.js'

const DEFAULT_ENDPOINT =
  typeof import.meta.env !== 'undefined' && import.meta.env.VITE_COACH_URL ? import.meta.env.VITE_COACH_URL : '/api/coach'

export class CoachError extends Error {
  constructor(code) {
    super(code)
    this.name = 'CoachError'
    this.code = code
  }
}

export function withTimeout(promise, ms) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const e = new Error('coach timeout')
      e.name = 'AbortError'
      reject(e)
    }, ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

export async function requestCoach({
  type,
  context,
  question,
  lang,
  timeoutMs = 15000,
  fetcher = fetch,
  endpoint = DEFAULT_ENDPOINT,
}) {
  const cleanQuestion = validateQuestion(question)
  if (type === 'ask' && !cleanQuestion) throw new CoachError('empty')

  let res
  try {
    res = await withTimeout(
      fetcher(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, context, question: cleanQuestion, lang: lang || 'en' }),
      }),
      timeoutMs,
    )
  } catch (e) {
    throw new CoachError(e && e.name === 'AbortError' ? 'timeout' : 'network')
  }

  if (!res.ok) {
    let code = 'bad-request'
    try {
      const body = await res.json()
      if (body && typeof body.error === 'string') code = body.error
    } catch {
      /* ignore */
    }
    if (res.status === 429) code = 'rate-limit'
    if (res.status >= 500 && code === 'bad-request') code = 'upstream'
    throw new CoachError(code)
  }

  let json
  try {
    json = await res.json()
  } catch {
    throw new CoachError('invalid')
  }
  const text = parseCoachResponse(json)
  if (!text) throw new CoachError('invalid')
  return { text }
}