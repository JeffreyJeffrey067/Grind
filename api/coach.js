import Groq from 'groq-sdk'
import { COACH_SYSTEM_PROMPT, buildCoachPrompt, validateQuestion, COACH_TYPES, COACH_MAX_QUESTION } from '../src/logic/coach.js'

const PRIMARY_MODEL = 'llama-3.3-70b-versatile'
const FALLBACK_MODEL = 'openai/gpt-oss-20b'
const UPSTREAM_TIMEOUT_MS = 15000
// 512 tokens ≈ ~350 words — plenty for daily (40-80 words) and weekly (80-150 words)
// with overhead, while preventing the verbose bloat of old 1024-token responses.
const MAX_OUTPUT_TOKENS = 512

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk) => {
      data += chunk
      if (data.length > 1_000_000) {
        reject(new Error('body too large'))
        req.destroy()
      }
    })
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

function respond(res, status, payload) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(payload))
}

async function callGroq(model, apiKey, messages, signal) {
  const groq = new Groq({ apiKey, timeout: UPSTREAM_TIMEOUT_MS })

  const completion = await groq.chat.completions.create(
    {
      messages,
      model,
      temperature: 0.6,
      max_completion_tokens: MAX_OUTPUT_TOKENS,
    },
    { signal },
  )

  const text = completion?.choices?.[0]?.message?.content
  if (!text || !text.trim()) {
    console.error(`[coach] Model ${model} returned empty content. Finish reason: ${completion?.choices?.[0]?.finish_reason || 'none'}`)
    return { retry: true, code: 'empty-response' }
  }

  const truncated =
    completion.choices[0].finish_reason === 'length' ||
    completion.choices[0].finish_reason === 'max_tokens'

  return { retry: false, ok: true, text: text.trim(), truncated }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Vary', 'Origin')

  if (req.method === 'OPTIONS') {
    respond(res, 204, {})
    return
  }
  if (req.method !== 'POST') {
    respond(res, 405, { ok: false, error: 'bad-request' })
    return
  }

  let body
  try {
    body = JSON.parse((await readBody(req)) || '{}')
  } catch {
    respond(res, 400, { ok: false, error: 'bad-request' })
    return
  }

  const { type, context, question, lang } = body
  if (!COACH_TYPES.includes(type) || !context || typeof context !== 'object') {
    respond(res, 400, { ok: false, error: 'bad-request' })
    return
  }
  const cleanQuestion = validateQuestion(question)
  if (type === 'ask' && !cleanQuestion) {
    respond(res, 400, { ok: false, error: 'bad-request' })
    return
  }
  if (cleanQuestion.length > COACH_MAX_QUESTION) {
    respond(res, 400, { ok: false, error: 'bad-request' })
    return
  }

  const key = process.env.GROQ_API_KEY
  if (!key) {
    respond(res, 503, { ok: false, error: 'no-key' })
    return
  }

  const userPrompt = buildCoachPrompt({
    type,
    context,
    question: cleanQuestion,
    lang: lang === 'pt' ? 'pt' : 'en',
  })

  const messages = [
    { role: 'system', content: COACH_SYSTEM_PROMPT },
    { role: 'user', content: userPrompt },
  ]

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS)

  try {
    const models = [PRIMARY_MODEL, FALLBACK_MODEL]
    let lastCode = 'upstream'

    for (const model of models) {
      try {
        const result = await callGroq(model, key, messages, ctrl.signal)
        if (result.ok) {
          respond(res, 200, { ok: true, text: result.text })
          clearTimeout(timer)
          return
        }
        if (!result.retry) {
          respond(res, 502, { ok: false, error: result.code })
          clearTimeout(timer)
          return
        }
        console.warn(`[coach] Model ${model} failed with code=${result.code}, trying fallback...`)
        lastCode = result.code
      } catch (e) {
        if (e && e.name === 'AbortError') {
          respond(res, 504, { ok: false, error: 'timeout' })
          clearTimeout(timer)
          return
        }
        // Groq SDK throws APIError / APIConnectionError with status
        const status = e?.status || e?.statusCode
        if (status === 401 || status === 403) {
          console.error(`[coach] Auth error (status=${status}) for model ${model}`)
          respond(res, 502, { ok: false, error: 'upstream' })
          clearTimeout(timer)
          return
        }
        if (status === 429) {
          console.warn(`[coach] Rate limited on model ${model}`)
          if (model === PRIMARY_MODEL) { lastCode = 'rate-limit'; continue }
          respond(res, 429, { ok: false, error: 'rate-limit' })
          clearTimeout(timer)
          return
        }
        // Other errors — retry with fallback if this was the primary model
        console.error(`[coach] Groq error for model ${model} (status=${status}):`, e?.message || e)
        if (model === PRIMARY_MODEL) {
          lastCode = 'upstream'
          continue
        }
        respond(res, 502, { ok: false, error: 'upstream' })
        clearTimeout(timer)
        return
      }
    }

    console.error(`[coach] All models failed. Last code: ${lastCode}`)
    respond(res, 502, { ok: false, error: lastCode })
  } catch (e) {
    if (e && e.name === 'AbortError') {
      respond(res, 504, { ok: false, error: 'timeout' })
      return
    }
    console.error('[coach] Unexpected error:', e?.message || e)
    respond(res, 502, { ok: false, error: 'upstream' })
  } finally {
    clearTimeout(timer)
  }
}